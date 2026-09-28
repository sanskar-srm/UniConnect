import type { Request, Response } from "express";
import rateLimit, { ipKeyGenerator, type Options } from "express-rate-limit";
import { ApiError } from "../lib/errors";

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
function emailAndIpKey(req: Request): string {
  const body = req.body as { email?: unknown } | undefined;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "unknown";
  return `${email}|${ipKeyGenerator(req.ip ?? "")}`;
}

export const otpRequestLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: emailAndIpKey,
  handler: rejectWith("Too many verification codes requested. Try again in a few minutes."),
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

export const writeLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 20,
  handler: rejectWith("You are posting too quickly. Slow down."),
});

export const globalLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 300,
  handler: rejectWith("Too many requests."),
});

/** Keyed per account rather than per IP: a campus Wi-Fi NAT puts many students on one IP.
 *  These limiters run after requireAuth, so currentUser is always set. */
function userKey(req: Request): string {
  return req.currentUser?.id ?? ipKeyGenerator(req.ip ?? "");
}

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

/** Likes, upranks, poll votes and quiz answers: quick taps, so a generous per-user bucket. */
export const reactionLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 120,
  keyGenerator: userKey,
  handler: rejectWith("You are reacting too quickly. Slow down."),
});
