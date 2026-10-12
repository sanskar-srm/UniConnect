import { LEGAL_VERSIONS } from "../config/legal";
import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { ConsentSource } from "../generated/prisma/enums";
import type { RequestContext } from "./session.service";

export interface ConsentInput {
  termsVersion: string;
  privacyVersion: string;
  ageConfirmed: boolean;
}

/**
 * Record that the user accepted the Terms and Privacy Policy. The app must send the versions it
 * displayed; anything other than the versions in force is refused (409), so a stale build can
 * never record consent to text the user did not see. Accepting the same versions again is a
 * no-op, so the sign-in checkbox does not add a row on every login.
 */
export async function recordConsent(
  userId: string,
  input: ConsentInput,
  source: ConsentSource,
  ctx: RequestContext,
): Promise<void> {
  if (!input.ageConfirmed) {
    throw ApiError.badRequest("You must confirm you meet the minimum age to use UniConnect");
  }
  if (input.termsVersion !== LEGAL_VERSIONS.terms || input.privacyVersion !== LEGAL_VERSIONS.privacy) {
    throw ApiError.conflict("The Terms or Privacy Policy have been updated. Review the new version and accept again.", {
      reason: "stale_version",
      current: { termsVersion: LEGAL_VERSIONS.terms, privacyVersion: LEGAL_VERSIONS.privacy },
    });
  }

  const latest = await prisma.userConsent.findFirst({
    where: { userId },
    orderBy: { acceptedAt: "desc" },
  });
  if (
    latest &&
    latest.termsVersion === input.termsVersion &&
    latest.privacyVersion === input.privacyVersion &&
    latest.ageConfirmed
  ) {
    return;
  }

  await prisma.userConsent.create({
    data: {
      userId,
      termsVersion: input.termsVersion,
      privacyVersion: input.privacyVersion,
      ageConfirmed: true,
      source,
      ipAddress: ctx.ipAddress ?? null,
      userAgent: ctx.userAgent?.slice(0, 255) ?? null,
    },
  });
}

/** The account's consent history, newest first (for the data-access view and admins). */
export async function listConsents(userId: string) {
  const rows = await prisma.userConsent.findMany({
    where: { userId },
    orderBy: { acceptedAt: "desc" },
    take: 20,
  });
  return rows.map((row) => ({
    termsVersion: row.termsVersion,
    privacyVersion: row.privacyVersion,
    ageConfirmed: row.ageConfirmed,
    source: row.source,
    acceptedAt: row.acceptedAt.toISOString(),
  }));
}
