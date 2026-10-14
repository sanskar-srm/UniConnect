import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { verifyAccessToken } from "../lib/jwt";
import { isVerified } from "../services/verification.service";

function readBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;

  const [scheme, token] = header.split(" ");
  if (!scheme || scheme.toLowerCase() !== "bearer" || !token) return null;
  return token.trim();
}

/**
 * Express - not Postgres RLS - is the authorization boundary in this architecture, so the
 * user row is re-read on every request: a deactivated or re-verified account takes effect
 * immediately instead of waiting out the access token's TTL.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  // Already resolved for this request by an earlier router (e.g. /users/me runs the profile and
  // privacy routers in turn): one user read per request is enough.
  if (req.currentUser) {
    next();
    return;
  }
  try {
    const token = readBearerToken(req);
    if (!token) throw ApiError.unauthorized("Missing Bearer token");

    const payload = verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: { university: true, department: true },
    });

    if (!user) throw ApiError.unauthorized("Account no longer exists");
    if (!user.isActive) throw ApiError.forbidden("Account is deactivated");

    req.currentUser = user;
    next();
  } catch (error) {
    next(error);
  }
}

/** Writes require a settled university identity; reading the feed does not. */
export function requireVerified(req: Request, _res: Response, next: NextFunction) {
  const user = req.currentUser;

  if (!user) {
    next(ApiError.unauthorized());
    return;
  }

  if (!isVerified(user.verificationStatus)) {
    next(
      ApiError.forbidden(
        `Your account is ${user.verificationStatus}. Verify a university email address to post.`,
      ),
    );
    return;
  }

  next();
}

export function currentUser(req: Request) {
  const user = req.currentUser;
  if (!user) throw ApiError.unauthorized();
  return user;
}

export function requestContext(req: Request) {
  return {
    userAgent: req.get("user-agent") ?? undefined,
    ipAddress: req.ip ?? undefined,
  };
}
