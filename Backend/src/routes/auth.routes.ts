import { Router } from "express";
import { env } from "../config/env";
import { LEGAL_VERSIONS, MINIMUM_AGE_YEARS } from "../config/legal";
import { currentUser, requestContext, requireAuth } from "../middleware/auth";
import {
  authLimiter,
  otpEmailLimiter,
  otpIpLimiter,
  otpRequestLimiter,
  otpVerifyLimiter,
  refreshLimiter,
} from "../middleware/rateLimit";
import { validate, validatedBody } from "../middleware/validate";
import {
  googleLoginSchema,
  refreshSchema,
  requestOtpSchema,
  verifyOtpSchema,
  type GoogleLoginBody,
  type RefreshBody,
  type RequestOtpBody,
  type VerifyOtpBody,
} from "../schemas/auth.schema";
import {
  getCurrentUser,
  loginWithGoogle,
  requestOtp,
  verifyOtp,
} from "../services/auth.service";
import { removeAllPushTokens } from "../services/push.service";
import { revokeAllSessionsForUser, revokeSession, rotateSession } from "../services/session.service";

export const authRouter: Router = Router();

/**
 * One endpoint covers both signup and login: an unknown email creates a PENDING_OTP account
 * (fullName required), a known email just gets a login code.
 */
authRouter.post(
  "/otp/request",
  otpIpLimiter,
  otpRequestLimiter,
  otpEmailLimiter,
  validate({ body: requestOtpSchema }),
  async (req, res) => {
    const body = validatedBody<RequestOtpBody>(req);
    const result = await requestOtp(body);
    res.status(200).json({ data: result });
  },
);

authRouter.post(
  "/otp/verify",
  otpVerifyLimiter,
  validate({ body: verifyOtpSchema }),
  async (req, res) => {
    const body = validatedBody<VerifyOtpBody>(req);
    const result = await verifyOtp(body.email, body.code, requestContext(req), body.consent);
    res.status(200).json({ data: result });
  },
);

authRouter.post(
  "/google",
  authLimiter,
  validate({ body: googleLoginSchema }),
  async (req, res) => {
    const body = validatedBody<GoogleLoginBody>(req);
    const result = await loginWithGoogle(body.idToken, requestContext(req), body.consent);
    res.status(200).json({ data: result });
  },
);

authRouter.post("/refresh", refreshLimiter, validate({ body: refreshSchema }), async (req, res) => {
  const body = validatedBody<RefreshBody>(req);
  const tokens = await rotateSession(body.refreshToken, requestContext(req));
  res.status(200).json({ data: { tokens } });
});

authRouter.post("/logout", validate({ body: refreshSchema }), async (req, res) => {
  const body = validatedBody<RefreshBody>(req);
  await revokeSession(body.refreshToken);
  res.status(200).json({ data: { success: true } });
});

authRouter.post("/logout-all", requireAuth, async (req, res) => {
  await revokeAllSessionsForUser(currentUser(req).id);
  // Signed out everywhere: no device should keep getting this account's notifications.
  await removeAllPushTokens(currentUser(req).id);
  res.status(200).json({ data: { success: true } });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await getCurrentUser(currentUser(req).id);
  res.status(200).json({ data: { user } });
});

/** Lets the mobile app hide or show the Google button without shipping a rebuild. */
authRouter.get("/config", (_req, res) => {
  res.status(200).json({
    data: {
      googleAuthEnabled: env.GOOGLE_AUTH_ENABLED && env.googleClientIds.length > 0,
      otpLength: env.OTP_LENGTH,
      otpTtlMinutes: env.OTP_TTL_MINUTES,
      otpResendCooldownSeconds: env.OTP_RESEND_COOLDOWN_SECONDS,
      otpExposedInResponse: env.exposeOtpInResponse,
      photoUploadsEnabled: env.photoUploadsEnabled,
      photoMaxBytes: env.PROFILE_PHOTO_MAX_BYTES,
      legal: {
        termsVersion: LEGAL_VERSIONS.terms,
        privacyVersion: LEGAL_VERSIONS.privacy,
        minimumAge: MINIMUM_AGE_YEARS,
      },
    },
  });
});
