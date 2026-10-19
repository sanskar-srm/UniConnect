import { env } from "../config/env";
import { ApiError } from "../lib/errors";
import { logger } from "../lib/logger";

/**
 * Google Drive, where an uploaded notes PDF is stored.
 *
 * The server acts as **one** Google account - the one that owns the uploads folder - using an
 * OAuth refresh token (`npm run drive:auth` mints it). Nothing depends on a student's own
 * Drive, and every file lands in `GOOGLE_DRIVE_FOLDER_ID`, so the owner can see, move or
 * delete the lot in one place.
 *
 * The bytes never pass through this API. The app asks for a **resumable upload session**, which
 * is a one-file, short-lived URL at Google, and uploads straight to it; the server then checks
 * what actually arrived (`describe`) before it writes anything down. That keeps a 25 MB PDF off
 * the API's memory and off Railway's request timeout, the same way profile photos go straight
 * to Cloudinary.
 */

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";
const FILES_URL = "https://www.googleapis.com/drive/v3/files";

/** The only type a notes upload may be. */
export const UPLOAD_MIME_TYPE = "application/pdf";

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  /** Opens the PDF in Drive's viewer. */
  webViewLink: string | null;
  /** Downloads the file itself. */
  webContentLink: string | null;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

function requireConfigured(): void {
  if (!env.driveUploadsEnabled) {
    throw ApiError.notImplemented("Uploading is not configured on this server");
  }
}

/** Access tokens last an hour; this keeps one until a minute before it expires. */
async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.value;

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_DRIVE_CLIENT_ID,
      client_secret: env.GOOGLE_DRIVE_CLIENT_SECRET,
      refresh_token: env.GOOGLE_DRIVE_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(15_000),
  });

  const payload = (await response.json().catch(() => null)) as
    | { access_token?: string; expires_in?: number; error?: string; error_description?: string }
    | null;

  if (!response.ok || !payload?.access_token) {
    logger.error("Google Drive refused the refresh token", {
      status: response.status,
      error: payload?.error,
      description: payload?.error_description,
    });
    // The member cannot fix this; say so plainly rather than blaming their file.
    throw ApiError.internal("Google Drive is not accepting this server's credentials");
  }

  const ttlMs = Math.max(60, (payload.expires_in ?? 3600) - 60) * 1000;
  cachedToken = { value: payload.access_token, expiresAt: Date.now() + ttlMs };
  return cachedToken.value;
}

async function driveFetch(url: string, init: RequestInit): Promise<Response> {
  const token = await accessToken();
  return fetch(url, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20_000),
  });
}

/**
 * Starts a resumable upload and returns the session URL for the app to send the bytes to.
 * The file is created inside the uploads folder with the name and size it declares; what
 * actually lands is checked afterwards by `describe()`.
 */
export async function createUploadSession(input: {
  fileName: string;
  /** Omitted when the phone cannot tell us (a content:// pick with no size); checked after. */
  sizeBytes?: number;
}): Promise<{ uploadUrl: string }> {
  requireConfigured();

  if (input.sizeBytes !== undefined && input.sizeBytes > env.LIBRARY_UPLOAD_MAX_BYTES) {
    throw ApiError.badRequest(
      `That PDF is too large. The limit is ${Math.floor(env.LIBRARY_UPLOAD_MAX_BYTES / (1024 * 1024))} MB.`,
    );
  }

  const response = await driveFetch(`${UPLOAD_URL}?uploadType=resumable&supportsAllDrives=true`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Upload-Content-Type": UPLOAD_MIME_TYPE,
      // Drive accepts a session without a declared length; what actually lands is measured
      // by `describe()` either way, so an unknown size is never a way past the limit.
      ...(input.sizeBytes !== undefined ? { "X-Upload-Content-Length": String(input.sizeBytes) } : {}),
    },
    body: JSON.stringify({
      name: input.fileName,
      mimeType: UPLOAD_MIME_TYPE,
      parents: [env.GOOGLE_DRIVE_FOLDER_ID],
    }),
  });

  const uploadUrl = response.headers.get("location");
  if (!response.ok || !uploadUrl) {
    logger.error("Google Drive would not start an upload session", {
      status: response.status,
      body: (await response.text().catch(() => "")).slice(0, 400),
    });
    throw ApiError.internal("Could not start the upload with Google Drive");
  }

  return { uploadUrl };
}

/** What Drive says about a file - used to check an upload really arrived, and as what. */
export async function describe(fileId: string): Promise<DriveFile | null> {
  requireConfigured();

  const query = new URLSearchParams({
    fields: "id,name,mimeType,size,parents,trashed,webViewLink,webContentLink",
    supportsAllDrives: "true",
  });
  const response = await driveFetch(`${FILES_URL}/${encodeURIComponent(fileId)}?${query}`, { method: "GET" });
  if (response.status === 404) return null;

  const file = (await response.json().catch(() => null)) as
    | {
        id?: string;
        name?: string;
        mimeType?: string;
        size?: string;
        parents?: string[];
        trashed?: boolean;
        webViewLink?: string;
        webContentLink?: string;
      }
    | null;

  if (!response.ok || !file?.id) {
    logger.warn("Google Drive would not describe a file", { status: response.status, fileId });
    return null;
  }

  // Only files this server put in its own folder count: a member must not be able to attach
  // somebody else's Drive file id to a note.
  if (file.trashed || !(file.parents ?? []).includes(env.GOOGLE_DRIVE_FOLDER_ID)) return null;

  return {
    id: file.id,
    name: file.name ?? "upload.pdf",
    mimeType: file.mimeType ?? "",
    size: Number(file.size ?? 0),
    webViewLink: file.webViewLink ?? null,
    webContentLink: file.webContentLink ?? null,
  };
}

/** Anyone with the link may read it - that is what makes the document openable in the app. */
export async function shareWithLink(fileId: string): Promise<void> {
  requireConfigured();

  const response = await driveFetch(
    `${FILES_URL}/${encodeURIComponent(fileId)}/permissions?supportsAllDrives=true`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "reader", type: "anyone" }),
    },
  );

  if (!response.ok) {
    logger.error("Google Drive would not share an uploaded file", {
      status: response.status,
      fileId,
      body: (await response.text().catch(() => "")).slice(0, 300),
    });
    throw ApiError.internal("The file uploaded but could not be shared");
  }
}

/** Used when an upload is accepted by Drive but refused here, so nothing is left orphaned. */
export async function remove(fileId: string): Promise<void> {
  if (!env.driveUploadsEnabled) return;
  try {
    await driveFetch(`${FILES_URL}/${encodeURIComponent(fileId)}?supportsAllDrives=true`, { method: "DELETE" });
  } catch (error) {
    logger.warn("Could not delete an abandoned Drive upload", { fileId, error: (error as Error).message });
  }
}

/** Drive's own links, rebuilt from the id so a document always has both. */
export function linksFor(fileId: string): { viewUrl: string; downloadUrl: string } {
  return {
    viewUrl: `https://drive.google.com/file/d/${fileId}/view`,
    downloadUrl: `https://drive.google.com/uc?id=${fileId}&export=download`,
  };
}
