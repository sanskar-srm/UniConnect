import { OAuth2Client, type TokenPayload } from "google-auth-library";
import { env } from "../config/env";
import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { logger } from "../lib/logger";
import { generateOtpCode, hashOtpCode, otpExpiryDate, verifyOtpCode } from "../lib/otp";
import { serializeUser } from "../lib/serializers";
import { sendOtpEmail } from "./email";
import { recordConsent, type ConsentInput } from "./consent.service";
import { createSession, type RequestContext, type SessionTokens } from "./session.service";
import { normalizeEmail, requireSupportedDomain } from "./verification.service";
import { AuthProvider, ConsentSource, OtpPurpose, VerificationStatus } from "../generated/prisma/enums";
import type { User } from "../generated/prisma/client";

const userInclude = {
  university: true,
  department: true,
  branch: true,
  // The newest consent decides whether the app must ask again (serializeUser -> consent).
  consents: { orderBy: { acceptedAt: "desc" }, take: 1 },
} as const;

/**
 * The name an account carries between its first code and registration. Names are collected
 * by the Student / Faculty registration form, and search excludes unregistered accounts,
 * so this is never shown to anyone else.
 */
export const UNREGISTERED_NAME = "New member";

export interface RequestOtpInput {
  email: string;
  fullName?: string | undefined;
  departmentId?: string | undefined;
}

export interface RequestOtpResult {
  email: string;
  purpose: OtpPurpose;
  expiresAt: string;
  resendAfterSeconds: number;
  isNewAccount: boolean;
  devCode?: string;
}

export interface AuthSessionResult {
  user: ReturnType<typeof serializeUser>;
  tokens: SessionTokens;
}

async function assertDepartmentBelongsToUniversity(
  departmentId: string | undefined,
  universityId: string,
): Promise<string | null> {
  if (!departmentId) return null;

  const department = await prisma.department.findUnique({ where: { id: departmentId } });
  if (!department || department.universityId !== universityId) {
    throw ApiError.badRequest("Department does not belong to the resolved university");
  }
  return department.id;
}

/**
 * Step 1 of the email flow. Only university domains get a code at all - the domain decides
 * the account's university and role, server-side. A brand-new email creates the user row
 * up front (status PENDING_OTP) so FK constraints and department validation fail loudly
 * here rather than halfway through verification. The name and the rest of the profile come
 * from the registration form after the code is verified.
 */
export async function requestOtp(input: RequestOtpInput): Promise<RequestOtpResult> {
  const email = normalizeEmail(input.email);
  const outcome = await requireSupportedDomain(email);

  const existing = await prisma.user.findUnique({ where: { email } });
  // An account that never redeemed a code is still signing up, not logging in.
  const purpose =
    existing && existing.verificationStatus !== VerificationStatus.PENDING_OTP
      ? OtpPurpose.LOGIN
      : OtpPurpose.SIGNUP;

  if (existing && !existing.isActive) {
    throw ApiError.forbidden("Account is deactivated");
  }

  const lastOtp = await prisma.otpCode.findFirst({
    where: { email },
    orderBy: { createdAt: "desc" },
  });

  if (lastOtp && !lastOtp.consumedAt) {
    const elapsedSeconds = (Date.now() - lastOtp.createdAt.getTime()) / 1000;
    if (elapsedSeconds < env.OTP_RESEND_COOLDOWN_SECONDS) {
      const wait = Math.ceil(env.OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds);
      throw ApiError.tooManyRequests("Please wait " + wait + "s before requesting another code");
    }
  }

  let user = existing;

  if (!user) {
    const departmentId = await assertDepartmentBelongsToUniversity(
      input.departmentId,
      outcome.university.id,
    );

    user = await prisma.user.create({
      data: {
        email,
        fullName: input.fullName?.trim() || UNREGISTERED_NAME,
        role: outcome.role,
        verificationStatus: VerificationStatus.PENDING_OTP,
        universityId: outcome.university.id,
        departmentId,
        authProviders: [AuthProvider.EMAIL],
      },
    });
  }

  const code = generateOtpCode();
  const codeHash = await hashOtpCode(code);
  const expiresAt = otpExpiryDate();

  // Only the newest code may ever be redeemed.
  await prisma.$transaction([
    prisma.otpCode.updateMany({
      where: { email, consumedAt: null },
      data: { consumedAt: new Date() },
    }),
    prisma.otpCode.create({ data: { email, codeHash, purpose, expiresAt } }),
  ]);

  await sendOtpEmail({ to: email, code, purpose, expiresInMinutes: env.OTP_TTL_MINUTES });

  return {
    email,
    purpose,
    expiresAt: expiresAt.toISOString(),
    resendAfterSeconds: env.OTP_RESEND_COOLDOWN_SECONDS,
    isNewAccount: !existing,
    ...(env.exposeOtpInResponse ? { devCode: code } : {}),
  };
}

/** Step 2 of the email flow: redeem the code, settle verification status, open a session. */
export async function verifyOtp(
  rawEmail: string,
  code: string,
  ctx: RequestContext,
  consent?: ConsentInput,
): Promise<AuthSessionResult> {
  const email = normalizeEmail(rawEmail);

  // Re-authentication codes (account deletion) are never a way to sign in.
  const otp = await prisma.otpCode.findFirst({
    where: { email, consumedAt: null, purpose: { not: OtpPurpose.REAUTH } },
    orderBy: { createdAt: "desc" },
  });

  if (!otp) throw ApiError.badRequest("No active verification code. Request a new one.");

  if (otp.expiresAt.getTime() <= Date.now()) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
    throw ApiError.badRequest("Verification code expired. Request a new one.");
  }

  if (otp.attempts >= env.OTP_MAX_ATTEMPTS) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
    throw ApiError.tooManyRequests("Too many incorrect attempts. Request a new code.");
  }

  const matches = await verifyOtpCode(code, otp.codeHash);

  if (!matches) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    const remaining = env.OTP_MAX_ATTEMPTS - (otp.attempts + 1);
    throw ApiError.badRequest(
      remaining > 0
        ? "Incorrect code. " + remaining + " attempt(s) left."
        : "Incorrect code. Request a new one.",
    );
  }

  await prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw ApiError.notFound("Account no longer exists");

  const updated = await settleVerification(user, AuthProvider.EMAIL);
  await recordSignInConsent(updated.id, consent, ctx);
  const tokens = await createSession(updated, ctx);

  const withRelations = await prisma.user.findUniqueOrThrow({
    where: { id: updated.id },
    include: userInclude,
  });

  return { user: serializeUser(withRelations), tokens };
}

/**
 * Applies the domain policy to a user who has just proven control of their inbox.
 * Users parked in PENDING_MANUAL_VERIFICATION are re-evaluated too, so adding a university
 * domain later upgrades them on their next login without manual intervention.
 */
async function settleVerification(user: User, provider: AuthProvider): Promise<User> {
  const needsVerificationPass =
    user.verificationStatus === VerificationStatus.PENDING_OTP ||
    user.verificationStatus === VerificationStatus.PENDING_MANUAL_VERIFICATION;

  const providers = user.authProviders.includes(provider)
    ? user.authProviders
    : [...user.authProviders, provider];

  if (!needsVerificationPass) {
    return prisma.user.update({
      where: { id: user.id },
      data: { authProviders: providers, lastLoginAt: new Date() },
    });
  }

  const outcome = await requireSupportedDomain(user.email);

  return prisma.user.update({
    where: { id: user.id },
    data: {
      role: outcome.role,
      verificationStatus: outcome.verificationStatus,
      universityId: outcome.university.id,
      authProviders: providers,
      lastLoginAt: new Date(),
    },
  });
}

/**
 * Consent ticked on the sign-in screen. The code has already been redeemed by now, so a stale
 * version (an old build) or a missing age confirmation must not fail the sign-in: nothing is
 * recorded, and the app's consent screen asks again because `consent.required` stays true.
 */
async function recordSignInConsent(
  userId: string,
  consent: ConsentInput | undefined,
  ctx: RequestContext,
): Promise<void> {
  if (!consent) return;
  try {
    await recordConsent(userId, consent, ConsentSource.SIGNUP, ctx);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    logger.info("Sign-in consent not recorded", { userId, reason: error.message });
  }
}

let googleClient: OAuth2Client | null = null;

function getGoogleClient(): OAuth2Client {
  if (!googleClient) googleClient = new OAuth2Client();
  return googleClient;
}

async function verifyGoogleIdToken(idToken: string): Promise<TokenPayload> {
  try {
    const ticket = await getGoogleClient().verifyIdToken({
      idToken,
      audience: env.googleClientIds,
    });
    const payload = ticket.getPayload();
    if (!payload) throw ApiError.unauthorized("Google token carried no payload");
    return payload;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    logger.warn("Google ID token verification failed", { error: (error as Error).message });
    throw ApiError.unauthorized("Google sign-in could not be verified");
  }
}

/**
 * Google is a LOGIN METHOD ONLY. A verified Google account proves inbox ownership exactly
 * like an OTP does - it does not grant university membership. The same domain policy runs.
 */
export async function loginWithGoogle(
  idToken: string,
  ctx: RequestContext,
  consent?: ConsentInput,
): Promise<AuthSessionResult> {
  if (!env.GOOGLE_AUTH_ENABLED) {
    throw ApiError.notImplemented(
      "Google sign-in is disabled. Set GOOGLE_AUTH_ENABLED=true and GOOGLE_CLIENT_IDS in the server .env.",
    );
  }
  if (env.googleClientIds.length === 0) {
    throw ApiError.notImplemented("GOOGLE_CLIENT_IDS is empty; cannot validate Google tokens.");
  }

  const payload = await verifyGoogleIdToken(idToken);

  if (!payload.email) throw ApiError.badRequest("Google account has no email address");
  if (!payload.email_verified) {
    throw ApiError.forbidden("Google account email is not verified");
  }

  const email = normalizeEmail(payload.email);
  const googleSub = payload.sub;
  const outcome = await requireSupportedDomain(email);

  let user =
    (await prisma.user.findUnique({ where: { googleSub } })) ??
    (await prisma.user.findUnique({ where: { email } }));

  if (user && !user.isActive) throw ApiError.forbidden("Account is deactivated");

  if (!user) {
    user = await prisma.user.create({
      data: {
        email,
        fullName: payload.name?.trim() || UNREGISTERED_NAME,
        avatarUrl: payload.picture ?? null,
        role: outcome.role,
        verificationStatus: VerificationStatus.PENDING_OTP,
        universityId: outcome.university.id,
        googleSub,
        authProviders: [AuthProvider.GOOGLE],
      },
    });
  } else if (!user.googleSub) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { googleSub, avatarUrl: user.avatarUrl ?? payload.picture ?? null },
    });
  }

  const updated = await settleVerification(user, AuthProvider.GOOGLE);
  await recordSignInConsent(updated.id, consent, ctx);
  const tokens = await createSession(updated, ctx);

  const withRelations = await prisma.user.findUniqueOrThrow({
    where: { id: updated.id },
    include: userInclude,
  });

  return { user: serializeUser(withRelations), tokens };
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: userInclude });
  if (!user) throw ApiError.notFound("Account no longer exists");
  return serializeUser(user);
}
