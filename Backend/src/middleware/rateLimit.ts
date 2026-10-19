import type { Request, Response } from "express";
import rateLimit, { ipKeyGenerator, type Options } from "express-rate-limit";
import { env } from "../config/env";
import { ApiError } from "../lib/errors";
import { hashRefreshToken, verifyAccessToken } from "../lib/jwt";

function rejectWith(message: string) {
  return (_req: Request, _res: Response, next: (error: unknown) => void) => {
    next(ApiError.tooManyRequests(message));
  };
}

const base: Partial<Options> = {
  standardHeaders: "draft-8",
  legacyHeaders: false,
};

/** OTP request/verify are the two most abusable routes in an OTP system, so they get their
 *  own buckets keyed by email AND caller IP - one abusive IP cannot lock out an address, and
 *  one address cannot be brute-forced from many IPs. */
function requestEmail(req: Request): string {
  const body = req.body as { email?: unknown } | undefined;
  return typeof body?.email === "string" ? body.email.trim().toLowerCase() : "unknown";
}

function emailAndIpKey(req: Request): string {
  return `${requestEmail(req)}|${ipKeyGenerator(req.ip ?? "")}`;
}

export const otpRequestLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: emailAndIpKey,
  handler: rejectWith("Too many verification codes requested. Try again in a few minutes."),
});

/** One inbox, from any number of IPs: stops a rotating-IP attacker flooding an address (and
 *  burning the daily email quota). Generous enough for someone who mistypes a few times. */
export const otpEmailLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => `email:${requestEmail(req)}`,
  handler: rejectWith("Too many verification codes for this email. Try again in an hour."),
});

/** One IP, across any number of addresses: stops one caller spraying codes at many inboxes.
 *  Sized for a campus Wi-Fi NAT, where a whole lecture hall may sign up from one IP. */
export const otpIpLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: env.OTP_IP_LIMIT,
  handler: rejectWith("Too many verification codes requested from this network. Try again shortly."),
});

export const otpVerifyLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: emailAndIpKey,
  handler: rejectWith("Too many verification attempts. Try again in a few minutes."),
});

export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 30,
  handler: rejectWith("Too many authentication requests. Try again shortly."),
});

/** Keyed per session (the refresh token's hash), not per IP: every signed-in user refreshes about
 *  once per access-token TTL, so a campus Wi-Fi NAT would otherwise exhaust one shared bucket -
 *  and the app signs the user out when a refresh is refused. Anonymous floods from one IP are
 *  still capped by globalLimiter. */
export const refreshLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => {
    const body = req.body as { refreshToken?: unknown } | undefined;
    return typeof body?.refreshToken === "string"
      ? `refresh:${hashRefreshToken(body.refreshToken)}`
      : `ip:${ipKeyGenerator(req.ip ?? "")}`;
  },
  handler: rejectWith("Too many authentication requests. Try again shortly."),
});

/** Per user, like the limiters below: keyed by IP, a whole campus NAT shared 20 writes a minute. */
export const writeLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: userKey,
  handler: rejectWith("You are posting too quickly. Slow down."),
});

/**
 * The account a request's bearer token names, checked by signature only (no database round
 * trip), so a limiter can turn away a flood before requireAuth reads the user row. Null when
 * there is no valid token - those requests are keyed by IP instead.
 */
function bearerSubject(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header?.toLowerCase().startsWith("bearer ")) return null;
  try {
    return verifyAccessToken(header.slice(7).trim()).sub;
  } catch {
    return null;
  }
}

/** Keyed per account rather than per IP: a campus Wi-Fi NAT (or a proxy without trust proxy)
 *  puts many students on one IP. Works before and after requireAuth. */
function userKey(req: Request): string {
  const id = req.currentUser?.id ?? bearerSubject(req);
  return id ? `user:${id}` : `ip:${ipKeyGenerator(req.ip ?? "")}`;
}

/** Signed-in callers get their own bucket; anonymous ones share their IP's. */
export const globalLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 300,
  keyGenerator: userKey,
  handler: rejectWith("Too many requests."),
});

export const messageLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 60,
  keyGenerator: userKey,
  handler: rejectWith("You are sending messages too quickly. Slow down."),
});

export const messageRequestLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: userKey,
  handler: rejectWith("Too many message requests. Try again later."),
});

export const searchLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 90,
  keyGenerator: userKey,
  handler: rejectWith("Searching too quickly. Slow down."),
});

export const photoUploadLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 20,
  keyGenerator: userKey,
  handler: rejectWith("Too many photo uploads. Try again later."),
});

export const profileWriteLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 30,
  keyGenerator: userKey,
  handler: rejectWith("You are saving your profile too quickly. Slow down."),
});

/** Asking to join, withdrawing, and the author accepting / declining. */
export const joinRequestLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 60,
  keyGenerator: userKey,
  handler: rejectWith("Too many join requests. Try again later."),
});

/** Connect, accept, reject, cancel and remove. Per user, so a campus NAT is not one bucket. */
export const connectionLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 120,
  keyGenerator: userKey,
  handler: rejectWith("Too many connection changes. Try again later."),
});

/** Likes, upranks, poll votes and quiz answers: quick taps, so a generous per-user bucket. */
export const reactionLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 120,
  keyGenerator: userKey,
  handler: rejectWith("You are reacting too quickly. Slow down."),
});

/** Push token registration / removal. The app registers once per sign-in (and again only if the
 *  token rotates), so a real user never gets near this - it is a safety net against a client
 *  bug. Mounted before requireAuth (privacy.routes.ts), so a flood costs no database reads. */
export const pushTokenLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 20,
  keyGenerator: userKey,
  handler: rejectWith("Too many device token requests. Try again later."),
});

/** Notification preference saves: single master toggle, so very few calls expected. */
export const preferencesLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: userKey,
  handler: rejectWith("Too many notification setting changes. Try again later."),
});

/** "Send a test notification" from Settings. */
export const pushTestLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 10,
  keyGenerator: userKey,
  handler: rejectWith("Too many test notifications. Try again later."),
});

/** Sending the re-authentication code and submitting / cancelling an account deletion request. */
export const deletionRequestLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 15,
  keyGenerator: userKey,
  handler: rejectWith("Too many attempts. Try again later."),
});

/** Consent saves from the consent screen. */
export const consentLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: userKey,
  handler: rejectWith("Too many requests. Try again later."),
});
