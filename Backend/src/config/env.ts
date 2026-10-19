import "dotenv/config";
import { z } from "zod";

const csv = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  API_PREFIX: z.string().default("/api/v1"),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),

  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 chars"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET must be at least 32 chars"),
  JWT_ISSUER: z.string().default("uniconnect-api"),
  ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),

  OTP_LENGTH: z.coerce.number().int().min(4).max(8).default(6),
  OTP_TTL_MINUTES: z.coerce.number().int().positive().default(10),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().nonnegative().default(60),
  /** Codes one IP may request per 15 minutes, across all addresses. A campus NAT is one IP. */
  OTP_IP_LIMIT: z.coerce.number().int().positive().default(40),
  /** bcrypt cost for OTP hashes. Each sign-in hashes and compares once on the main thread, so this
   *  sets the sign-up burst capacity. Stored hashes carry their own cost, so changing it is safe. */
  OTP_BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(12).default(10),
  OTP_EXPOSE_IN_RESPONSE: z
    .string()
    .default("true")
    .transform((v) => v === "true"),

  EMAIL_PROVIDER: z.enum(["console", "resend", "brevo", "gmail"]).default("console"),
  EMAIL_FROM: z.string().default("UniConnect <onboarding@resend.dev>"),
  RESEND_API_KEY: z.string().optional(),
  /** Brevo transactional API. BREVO_SENDER_EMAIL must be a verified sender in Brevo. */
  BREVO_API_KEY: z.string().trim().default(""),
  BREVO_SENDER_EMAIL: z.string().trim().default(""),
  BREVO_SENDER_NAME: z.string().trim().default("UniConnect"),
  /** Gmail API (OAuth2) sender. GMAIL_SENDER is the Gmail address the refresh token belongs to. */
  GMAIL_CLIENT_ID: z.string().trim().default(""),
  GMAIL_CLIENT_SECRET: z.string().trim().default(""),
  GMAIL_REFRESH_TOKEN: z.string().trim().default(""),
  GMAIL_SENDER: z.string().trim().default(""),
  GMAIL_FROM_NAME: z.string().trim().default("UniConnect"),

  GOOGLE_AUTH_ENABLED: z
    .string()
    .default("false")
    .transform((v) => v === "true"),
  GOOGLE_CLIENT_IDS: z.string().default(""),

  // Profile photos. All three credentials together enable uploads; none of them means photo
  // upload is switched off. There are deliberately no defaults - these come from the
  // Cloudinary dashboard and must never be guessed.
  CLOUDINARY_CLOUD_NAME: z.string().trim().default(""),
  CLOUDINARY_API_KEY: z.string().trim().default(""),
  CLOUDINARY_API_SECRET: z.string().trim().default(""),
  /** Optional folder prefix for profile photos, e.g. "uniconnect/avatars". Empty = none. */
  CLOUDINARY_AVATAR_FOLDER: z
    .string()
    .trim()
    .default("")
    .transform((v) => v.replace(/^\/+|\/+$/g, "")),
  /** Folder for UniLife photo posts. Same Cloudinary account; each user gets a subfolder. */
  CLOUDINARY_POST_FOLDER: z
    .string()
    .trim()
    .default("unilife/posts")
    .transform((v) => v.replace(/^\/+|\/+$/g, "")),
  /** Only ever changed to point tests at a local stand-in for Cloudinary. */
  CLOUDINARY_API_BASE_URL: z.string().url().default("https://api.cloudinary.com/v1_1"),
  PROFILE_PHOTO_MAX_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),

  /**
   * How often the post-expiry sweeper runs (services/expiry.service.ts). 0 switches it off on
   * this instance - every instance may run it safely (claims are row-locked), so this is only
   * for a deliberately passive instance.
   */
  EXPIRY_SWEEP_INTERVAL_MS: z.coerce.number().int().min(0).default(60_000),

  /**
   * Push notifications through Expo's push service (services/push.service.ts). "false" stops all
   * sends (tokens are still stored). EXPO_ACCESS_TOKEN is only needed once "Enhanced security for
   * push notifications" is switched on in the EAS dashboard - it is a secret, never commit it.
   */
  PUSH_NOTIFICATIONS_ENABLED: z
    .string()
    .default("true")
    .transform((v) => v === "true"),
  EXPO_ACCESS_TOKEN: z.string().trim().default(""),
  /** Only ever changed to point tests at a local stand-in for Expo's push API. */
  EXPO_PUSH_API_URL: z.string().url().default("https://exp.host/--/api/v2/push/send"),

  /**
   * The UniLearn library (notes and past papers) is read out of a separate, pre-existing
   * MongoDB database ("Exclutch"). It is a **read-only** source: nothing in this API writes
   * to it, and `mongo.ts` is the only module that may talk to it. Leave the URI empty and
   * the library endpoints answer 503, which the app renders as an honest empty state.
   */
  /**
   * Where members' OWN uploads live: a separate MongoDB cluster of this project's, written to
   * freely. Nothing about uploads touches the Exclutch database, which stays read-only.
   */
  LIBRARY_MONGODB_URI: z.string().trim().default(""),
  LIBRARY_MONGODB_DB: z.string().trim().default("UniConnect"),
  LIBRARY_UPLOADS_COLLECTION: z.string().trim().default("library_uploads"),
  /** A notes PDF bigger than this is refused before anything reaches Google Drive. */
  LIBRARY_UPLOAD_MAX_BYTES: z.coerce.number().int().positive().default(25 * 1024 * 1024),

  /**
   * Google Drive, where an uploaded PDF is actually stored. The server uploads as ONE Google
   * account (the folder's owner), so the files stay in that folder and nothing depends on a
   * student's own Drive. Mint the refresh token with `npm run drive:auth`.
   */
  GOOGLE_DRIVE_CLIENT_ID: z.string().trim().default(""),
  GOOGLE_DRIVE_CLIENT_SECRET: z.string().trim().default(""),
  GOOGLE_DRIVE_REFRESH_TOKEN: z.string().trim().default(""),
  GOOGLE_DRIVE_FOLDER_ID: z.string().trim().default(""),

  EXCLUTCH_MONGODB_URI: z.string().trim().default(""),
  EXCLUTCH_MONGODB_DB: z.string().trim().default("Exclutch"),
  EXCLUTCH_NOTES_COLLECTION: z.string().trim().default("notes"),

  /**
   * Where this API answers from on the public internet, e.g.
   * "https://uniconnect-production-7bc7.up.railway.app". It is what a shared link points at:
   * `<PUBLIC_BASE_URL>/l/<source>/<id>` opens the document in the app, or offers the app to
   * somebody who does not have it yet. Unset, sharing falls back to a `uniconnect://` link,
   * which only works for people who already have the app and is not clickable everywhere.
   *
   * No trailing slash - one is stripped if given.
   */
  PUBLIC_BASE_URL: z
    .string()
    .trim()
    .default("")
    .transform((value) => value.replace(/\/+$/, "")),
  /** The app's custom scheme, from app.json. A shared link hands off to `<scheme>://...`. */
  APP_SCHEME: z.string().trim().default("uniconnect"),
  /** Store listings, for a share link opened by somebody without the app. */
  ANDROID_PACKAGE: z.string().trim().default("com.sanskar0810.uniconnect"),
  IOS_BUNDLE_ID: z.string().trim().default("com.sanskar0810.uniconnect"),
  /**
   * Set these two and a shared https link opens the app DIRECTLY, with no browser in between,
   * because this server then serves the two files Android and iOS check:
   *
   *   ANDROID_CERT_FINGERPRINTS - SHA-256 of the app signing certificate, colon-separated.
   *                               Several (upload key, Play signing key) comma-separated.
   *                               `eas credentials -p android` prints it.
   *   IOS_APP_ID                - "<APPLE_TEAM_ID>.<BUNDLE_ID>".
   *
   * Left empty, the link still works: it lands on a page that hands off to the app's own
   * scheme, one tap further. See `share.routes.ts`.
   */
  ANDROID_CERT_FINGERPRINTS: z.string().trim().default(""),
  IOS_APP_ID: z.string().trim().default(""),

  CORS_ORIGINS: z.string().default("*"),
  /**
   * Behind a reverse proxy (Railway's edge) every request arrives from the proxy's address, so
   * without this all users share one IP for the IP-keyed limiters. Unset = on when Railway's own
   * RAILWAY_ENVIRONMENT variable is present, off locally; "true" / "false" always wins.
   */
  TRUST_PROXY: z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === "" ? Boolean(process.env.RAILWAY_ENVIRONMENT) : v === "true")),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
  // eslint-disable-next-line no-console
  console.error(`Invalid environment configuration:\n${issues}\n\nCopy .env.example to .env and fill it in.`);
  process.exit(1);
}

const raw = parsed.data;

// Each real email provider fails at startup if its credentials are missing, rather than on the
// first OTP request, far from the cause.
const requiredEmailKeys = {
  console: [],
  resend: ["RESEND_API_KEY"],
  brevo: ["BREVO_API_KEY", "BREVO_SENDER_EMAIL"],
  gmail: ["GMAIL_CLIENT_ID", "GMAIL_CLIENT_SECRET", "GMAIL_REFRESH_TOKEN", "GMAIL_SENDER"],
} as const satisfies Record<typeof raw.EMAIL_PROVIDER, readonly (keyof typeof raw)[]>;

const missingEmailKeys = requiredEmailKeys[raw.EMAIL_PROVIDER].filter((key) => !raw[key]);
if (missingEmailKeys.length > 0) {
  // eslint-disable-next-line no-console
  console.error(
    `Invalid environment configuration:\n  - EMAIL_PROVIDER=${raw.EMAIL_PROVIDER} requires ${missingEmailKeys.join(", ")}.`,
  );
  process.exit(1);
}

const cloudinaryKeys = [raw.CLOUDINARY_CLOUD_NAME, raw.CLOUDINARY_API_KEY, raw.CLOUDINARY_API_SECRET];
const cloudinarySet = cloudinaryKeys.filter(Boolean).length;
if (cloudinarySet !== 0 && cloudinarySet !== 3) {
  // A half-configured Cloudinary would fail on the first photo upload, far from the cause.
  // eslint-disable-next-line no-console
  console.error(
    "Invalid environment configuration:\n  - CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and " +
      "CLOUDINARY_API_SECRET must be set together (or all left empty to disable photo upload).",
  );
  process.exit(1);
}

export const env = {
  ...raw,
  isProduction: raw.NODE_ENV === "production",
  isDevelopment: raw.NODE_ENV === "development",
  googleClientIds: csv(raw.GOOGLE_CLIENT_IDS),
  corsOrigins: raw.CORS_ORIGINS === "*" ? "*" : csv(raw.CORS_ORIGINS),
  /** OTP codes are only ever echoed back to the client outside production. */
  exposeOtpInResponse: raw.OTP_EXPOSE_IN_RESPONSE && raw.NODE_ENV !== "production",
  /** Profile photo upload is available only when Cloudinary is fully configured. */
  photoUploadsEnabled: cloudinarySet === 3,
  /** The UniLearn library needs its Mongo source; without a URI there is nothing to read. */
  libraryEnabled: raw.EXCLUTCH_MONGODB_URI.length > 0,
  /** Members' uploads are listed and written only when their own cluster is configured. */
  libraryUploadsEnabled: raw.LIBRARY_MONGODB_URI.length > 0,
  /** Shareable https links need a public origin to point at. */
  shareLinksEnabled: raw.PUBLIC_BASE_URL.length > 0,
  androidCertFingerprints: csv(raw.ANDROID_CERT_FINGERPRINTS),
  /**
   * Uploading needs Drive as well as Mongo. Half-configured is treated as off rather than
   * failing on the first upload, far from the cause.
   */
  driveUploadsEnabled:
    raw.LIBRARY_MONGODB_URI.length > 0 &&
    raw.GOOGLE_DRIVE_CLIENT_ID.length > 0 &&
    raw.GOOGLE_DRIVE_CLIENT_SECRET.length > 0 &&
    raw.GOOGLE_DRIVE_REFRESH_TOKEN.length > 0 &&
    raw.GOOGLE_DRIVE_FOLDER_ID.length > 0,
} as const;

export type Env = typeof env;
