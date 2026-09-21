import crypto from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";
import { ApiError } from "./errors";
import type { UserRole, VerificationStatus } from "../generated/prisma/enums";

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  verificationStatus: VerificationStatus;
  universityId: string;
  typ: "access";
}

export function signAccessToken(payload: Omit<AccessTokenPayload, "typ">): string {
  const options: SignOptions = {
    expiresIn: `${env.ACCESS_TOKEN_TTL_MINUTES}m`,
    issuer: env.JWT_ISSUER,
  };
  return jwt.sign({ ...payload, typ: "access" }, env.JWT_ACCESS_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: env.JWT_ISSUER });
    if (typeof decoded === "string" || decoded.typ !== "access") {
      throw ApiError.unauthorized("Invalid access token");
    }
    return decoded as AccessTokenPayload;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof jwt.TokenExpiredError) {
      throw ApiError.unauthorized("Access token expired");
    }
    throw ApiError.unauthorized("Invalid access token");
  }
}

/**
 * Refresh tokens are opaque high-entropy strings rather than JWTs: they must be
 * revocable server-side, so the database row is the source of truth, not the token body.
 */
export function generateRefreshToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(48).toString("base64url");
  return { token, tokenHash: hashRefreshToken(token) };
}

export function hashRefreshToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function accessTokenExpiresInSeconds(): number {
  return env.ACCESS_TOKEN_TTL_MINUTES * 60;
}

export function refreshTokenExpiryDate(from = new Date()): Date {
  return new Date(from.getTime() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}
