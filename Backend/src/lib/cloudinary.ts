import crypto from "node:crypto";
import { env } from "../config/env";
import { ApiError } from "./errors";
import { logger } from "./logger";

/**
 * Profile photos live in Cloudinary; Postgres only keeps the resulting URL and public_id.
 *
 * Flow (the API secret never leaves this server):
 *   1. app asks for an upload ticket  -> createAvatarUploadTicket(): signed params with a
 *      server-chosen public_id bound to the user
 *   2. app uploads the file straight to Cloudinary with those params
 *   3. app sends the public_id back   -> confirmAvatarUpload(): the Admin API is asked
 *      whether that asset really exists, is an image, and is within limits, and its
 *      secure_url is what gets stored - never a URL supplied by the client
 *   4. the previous photo is deleted  -> destroyImage()
 */

export const ALLOWED_PHOTO_FORMATS = ["jpg", "jpeg", "png", "webp", "heic", "heif"] as const;

/** Cloudinary rejects signed requests whose timestamp is more than an hour old. */
const TICKET_TTL_SECONDS = 60 * 60;

function requireConfigured() {
  if (!env.photoUploadsEnabled) {
    throw ApiError.notImplemented(
      "Profile photo upload is not configured on this server yet. Set the CLOUDINARY_* variables in the server .env.",
    );
  }
}

/**
 * Cloudinary's request signature: every signed parameter except file, cloud_name,
 * resource_type and api_key, sorted by name, joined as name=value with "&", with the API
 * secret appended, SHA-1 hex encoded. See docs: authentication_signatures.
 */
export function signParams(params: Record<string, string | number>, secret: string): string {
  const toSign = Object.keys(params)
    .filter((key) => !["file", "cloud_name", "resource_type", "api_key"].includes(key))
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return crypto.createHash("sha1").update(toSign + secret).digest("hex");
}

function apiUrl(path: string): string {
  return `${env.CLOUDINARY_API_BASE_URL.replace(/\/+$/, "")}/${env.CLOUDINARY_CLOUD_NAME}/${path}`;
}

/** Every photo a user uploads lives under a prefix naming them, so ownership is checkable. */
function avatarPrefix(userId: string): string {
  return env.CLOUDINARY_AVATAR_FOLDER ? `${env.CLOUDINARY_AVATAR_FOLDER}/${userId}/` : `${userId}/`;
}

export function isOwnAvatarPublicId(publicId: string, userId: string): boolean {
  const prefix = avatarPrefix(userId);
  return publicId.startsWith(prefix) && /^[a-f0-9]{24}$/.test(publicId.slice(prefix.length));
}

export interface AvatarUploadTicket {
  uploadUrl: string;
  /** Sent as form fields alongside the file, exactly as given. */
  fields: Record<string, string>;
  publicId: string;
  maxBytes: number;
  allowedFormats: string[];
  expiresAt: string;
}

export function createAvatarUploadTicket(userId: string): AvatarUploadTicket {
  requireConfigured();

  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `${avatarPrefix(userId)}${crypto.randomBytes(12).toString("hex")}`;
  const signed = {
    public_id: publicId,
    timestamp,
    allowed_formats: ALLOWED_PHOTO_FORMATS.join(","),
    // A fresh random id is issued per upload, so nothing is ever silently replaced.
    overwrite: "false",
  };

  return {
    uploadUrl: apiUrl("image/upload"),
    fields: {
      ...Object.fromEntries(Object.entries(signed).map(([key, value]) => [key, String(value)])),
      api_key: env.CLOUDINARY_API_KEY,
      signature: signParams(signed, env.CLOUDINARY_API_SECRET),
    },
    publicId,
    maxBytes: env.PROFILE_PHOTO_MAX_BYTES,
    allowedFormats: [...ALLOWED_PHOTO_FORMATS],
    expiresAt: new Date((timestamp + TICKET_TTL_SECONDS) * 1000).toISOString(),
  };
}

interface CloudinaryResource {
  public_id: string;
  resource_type: string;
  format: string;
  bytes: number;
  width?: number;
  height?: number;
  secure_url: string;
}

/**
 * Asks Cloudinary itself whether an upload happened. A client can claim any public_id;
 * only the Admin API (authenticated with the secret) can say it exists and what it is.
 */
async function lookupImage(publicId: string, label: string): Promise<CloudinaryResource> {
  const auth = Buffer.from(`${env.CLOUDINARY_API_KEY}:${env.CLOUDINARY_API_SECRET}`).toString("base64");
  let response: Response;
  try {
    response = await fetch(apiUrl(`resources/image/upload/${publicId.split("/").map(encodeURIComponent).join("/")}`), {
      headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    logger.error("Cloudinary lookup failed", { error: (error as Error).message });
    throw new ApiError(502, "INTERNAL_ERROR", "Could not reach the photo service. Try again.");
  }

  if (response.status === 404) {
    throw ApiError.badRequest(`The ${label} upload was not found. Upload it again.`);
  }
  if (!response.ok) {
    logger.error("Cloudinary lookup rejected", { status: response.status });
    throw new ApiError(502, "INTERNAL_ERROR", `Could not confirm the ${label} upload. Try again.`);
  }

  const resource = (await response.json()) as CloudinaryResource;
  if (!resource.secure_url?.startsWith("https://")) {
    throw new ApiError(502, "INTERNAL_ERROR", "The photo service returned an unusable address");
  }
  return resource;
}

function tooLarge(publicId: string, label: string): ApiError {
  // Too big to keep - do not leave it orphaned in the account.
  void destroyImage(publicId);
  return ApiError.badRequest(
    `The ${label} is larger than ${Math.round(env.PROFILE_PHOTO_MAX_BYTES / 1024 / 1024)} MB`,
  );
}

export async function confirmAvatarUpload(publicId: string, userId: string): Promise<{ url: string; publicId: string }> {
  requireConfigured();

  if (!isOwnAvatarPublicId(publicId, userId)) {
    throw ApiError.badRequest("That photo was not uploaded for this account");
  }

  const resource = await lookupImage(publicId, "photo");
  const format = resource.format?.toLowerCase();

  if (resource.resource_type !== "image" || !ALLOWED_PHOTO_FORMATS.includes(format as never)) {
    throw ApiError.badRequest("The uploaded file is not a supported image");
  }
  if (resource.bytes > env.PROFILE_PHOTO_MAX_BYTES) throw tooLarge(publicId, "photo");

  return { url: resource.secure_url, publicId: resource.public_id };
}

// ------------------------------------------------------------------ UniLife photo posts
//
// Same account, same signed-upload flow as profile photos, in their own folder. The ticket
// also carries an incoming transformation that Cloudinary applies before storing: crop to
// exactly the chosen aspect (centred) and cap the width at 1080 px. The picker has already
// let the user frame the crop; this guarantees the shape even where the picker cannot crop
// (iOS offers square only, web offers nothing). The server then checks the stored
// dimensions through the Admin API rather than trusting either.

export const POST_IMAGE_FORMATS = ["jpg", "jpeg", "png", "webp"] as const;

export type PostImageAspect = "1:1" | "4:5";

/** width / height of each allowed shape, and how far a stored image may be off (1%). */
export const ASPECT_RATIOS: Record<PostImageAspect, number> = { "1:1": 1, "4:5": 0.8 };
const ASPECT_TOLERANCE = 0.01;
export const POST_IMAGE_MAX_WIDTH = 1080;

function postImagePrefix(userId: string): string {
  return env.CLOUDINARY_POST_FOLDER ? `${env.CLOUDINARY_POST_FOLDER}/${userId}/` : `posts/${userId}/`;
}

export function isOwnPostImagePublicId(publicId: string, userId: string): boolean {
  const prefix = postImagePrefix(userId);
  return publicId.startsWith(prefix) && /^[a-f0-9]{24}$/.test(publicId.slice(prefix.length));
}

export function postImageTransformation(aspect: PostImageAspect): string {
  return `ar_${aspect},c_fill,g_center/c_limit,w_${POST_IMAGE_MAX_WIDTH}`;
}

export function createPostImageUploadTicket(userId: string, aspect: PostImageAspect): AvatarUploadTicket {
  requireConfigured();

  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `${postImagePrefix(userId)}${crypto.randomBytes(12).toString("hex")}`;
  const signed = {
    public_id: publicId,
    timestamp,
    allowed_formats: POST_IMAGE_FORMATS.join(","),
    overwrite: "false",
    transformation: postImageTransformation(aspect),
  };

  return {
    uploadUrl: apiUrl("image/upload"),
    fields: {
      ...Object.fromEntries(Object.entries(signed).map(([key, value]) => [key, String(value)])),
      api_key: env.CLOUDINARY_API_KEY,
      signature: signParams(signed, env.CLOUDINARY_API_SECRET),
    },
    publicId,
    maxBytes: env.PROFILE_PHOTO_MAX_BYTES,
    allowedFormats: [...POST_IMAGE_FORMATS],
    expiresAt: new Date((timestamp + TICKET_TTL_SECONDS) * 1000).toISOString(),
  };
}

export function matchesAspect(width: number, height: number, aspect: PostImageAspect): boolean {
  return width > 0 && height > 0 && Math.abs(width / height - ASPECT_RATIOS[aspect]) <= ASPECT_TOLERANCE;
}

export interface ConfirmedPostImage {
  url: string;
  publicId: string;
  width: number;
  height: number;
  format: string;
}

/** A confirmed photo post image. Anything unacceptable is deleted from the account. */
export async function confirmPostImageUpload(
  publicId: string,
  userId: string,
  aspect: PostImageAspect,
): Promise<ConfirmedPostImage> {
  requireConfigured();

  if (!isOwnPostImagePublicId(publicId, userId)) {
    throw ApiError.badRequest("That image was not uploaded by this account");
  }

  const resource = await lookupImage(publicId, "image");
  const format = resource.format?.toLowerCase();

  if (resource.resource_type !== "image" || !POST_IMAGE_FORMATS.includes(format as never)) {
    void destroyImage(publicId);
    throw ApiError.badRequest("Choose a JPG, PNG or WebP image");
  }
  if (resource.bytes > env.PROFILE_PHOTO_MAX_BYTES) throw tooLarge(publicId, "image");

  const width = resource.width ?? 0;
  const height = resource.height ?? 0;
  if (!matchesAspect(width, height, aspect)) {
    void destroyImage(publicId);
    throw ApiError.badRequest(`The image must be ${aspect}. Crop it again.`);
  }

  return { url: resource.secure_url, publicId: resource.public_id, width, height, format: format! };
}

/**
 * Startup check: the Admin API ping only answers 200 when the cloud name, key and secret are
 * all right, so it catches a bad credential before the first upload does.
 */
export async function pingCloudinary(): Promise<{ latencyMs: number; cloudName: string }> {
  if (!env.photoUploadsEnabled) {
    throw new Error("Cloudinary is not configured (CLOUDINARY_* variables are empty)");
  }
  const auth = Buffer.from(`${env.CLOUDINARY_API_KEY}:${env.CLOUDINARY_API_SECRET}`).toString("base64");
  const started = Date.now();
  const response = await fetch(apiUrl("ping"), {
    headers: { Authorization: `Basic ${auth}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Cloudinary ping rejected with HTTP ${response.status} ${detail.slice(0, 200)}`.trim());
  }
  return { latencyMs: Date.now() - started, cloudName: env.CLOUDINARY_CLOUD_NAME };
}

/** Best effort: a failed delete leaves an orphaned asset, never a broken profile. */
export async function destroyImage(publicId: string): Promise<void> {
  if (!env.photoUploadsEnabled) return;

  const timestamp = Math.floor(Date.now() / 1000);
  const params = { public_id: publicId, timestamp };
  const body = new URLSearchParams({
    public_id: publicId,
    timestamp: String(timestamp),
    api_key: env.CLOUDINARY_API_KEY,
    signature: signParams(params, env.CLOUDINARY_API_SECRET),
  });

  try {
    const response = await fetch(apiUrl("image/destroy"), {
      method: "POST",
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      logger.warn("Cloudinary destroy rejected", { publicId, status: response.status });
    }
  } catch (error) {
    logger.warn("Cloudinary destroy failed", { publicId, error: (error as Error).message });
  }
}
