import crypto from "node:crypto";
import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { logger } from "../lib/logger";
import {
  accessTokenExpiresInSeconds,
  generateRefreshToken,
  hashRefreshToken,
  refreshTokenExpiryDate,
  signAccessToken,
} from "../lib/jwt";
import type { User } from "../generated/prisma/client";

export interface RequestContext {
  userAgent?: string | undefined;
  ipAddress?: string | undefined;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  refreshTokenExpiresAt: string;
}

function issueAccessToken(user: User): string {
  return signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    verificationStatus: user.verificationStatus,
    universityId: user.universityId,
  });
}

async function persistRefreshToken(
  userId: string,
  familyId: string,
  ctx: RequestContext,
): Promise<{ token: string; expiresAt: Date; id: string }> {
  const { token, tokenHash } = generateRefreshToken();
  const expiresAt = refreshTokenExpiryDate();

  const row = await prisma.refreshToken.create({
    data: {
      userId,
      familyId,
      tokenHash,
      expiresAt,
      userAgent: ctx.userAgent ?? null,
      ipAddress: ctx.ipAddress ?? null,
    },
    select: { id: true },
  });

  return { token, expiresAt, id: row.id };
}

/** Start a brand-new session (login / signup). */
export async function createSession(user: User, ctx: RequestContext): Promise<SessionTokens> {
  const familyId = crypto.randomUUID();
  const refresh = await persistRefreshToken(user.id, familyId, ctx);

  return {
    accessToken: issueAccessToken(user),
    refreshToken: refresh.token,
    tokenType: "Bearer",
    expiresIn: accessTokenExpiresInSeconds(),
    refreshTokenExpiresAt: refresh.expiresAt.toISOString(),
  };
}

/**
 * Rotate a refresh token. Presenting an already-revoked token means the token leaked
 * and was replayed, so the whole family is burned and the user must re-authenticate.
 */
export async function rotateSession(
  presentedToken: string,
  ctx: RequestContext,
): Promise<SessionTokens> {
  const tokenHash = hashRefreshToken(presentedToken);

  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!existing) throw ApiError.unauthorized("Invalid refresh token");

  if (existing.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    logger.warn("Refresh token reuse detected; session family revoked", {
      userId: existing.userId,
      familyId: existing.familyId,
    });
    throw ApiError.unauthorized("Refresh token has already been used");
  }

  if (existing.expiresAt.getTime() <= Date.now()) {
    throw ApiError.unauthorized("Refresh token expired");
  }

  if (!existing.user.isActive) {
    throw ApiError.forbidden("Account is deactivated");
  }

  const next = await persistRefreshToken(existing.userId, existing.familyId, ctx);

  await prisma.refreshToken.update({
    where: { id: existing.id },
    data: { revokedAt: new Date(), replacedByTokenId: next.id },
  });

  return {
    accessToken: issueAccessToken(existing.user),
    refreshToken: next.token,
    tokenType: "Bearer",
    expiresIn: accessTokenExpiresInSeconds(),
    refreshTokenExpiresAt: next.expiresAt.toISOString(),
  };
}

/**
 * Real server-side logout: the presented token's whole rotation family is revoked,
 * so a stolen older token from the same session is dead too.
 */
export async function revokeSession(presentedToken: string): Promise<void> {
  const tokenHash = hashRefreshToken(presentedToken);
  const existing = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  // Logout is idempotent: an unknown or already-dead token is still a successful logout.
  if (!existing) return;

  await prisma.refreshToken.updateMany({
    where: { familyId: existing.familyId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllSessionsForUser(userId: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
