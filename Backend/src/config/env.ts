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

  EMAIL_PROVIDER: z.enum(["console", "resend"]).default("console"),
  EMAIL_FROM: z.string().default("UniConnect <onboarding@resend.dev>"),
  RESEND_API_KEY: z.string().optional(),

  GOOGLE_AUTH_ENABLED: z
    .string()
    .default("false")
    .transform((v) => v === "true"),
  GOOGLE_CLIENT_IDS: z.string().default(""),

  CORS_ORIGINS: z.string().default("*"),
  TRUST_PROXY: z
    .string()
    .default("false")
    .transform((v) => v === "true"),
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

export const env = {
  ...raw,
  isProduction: raw.NODE_ENV === "production",
  isDevelopment: raw.NODE_ENV === "development",
  googleClientIds: csv(raw.GOOGLE_CLIENT_IDS),
  corsOrigins: raw.CORS_ORIGINS === "*" ? "*" : csv(raw.CORS_ORIGINS),
  /** OTP codes are only ever echoed back to the client outside production. */
  exposeOtpInResponse: raw.OTP_EXPOSE_IN_RESPONSE && raw.NODE_ENV !== "production",
} as const;

export type Env = typeof env;
