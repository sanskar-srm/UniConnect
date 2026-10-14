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
} as const;

export type Env = typeof env;
