import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { UserRole, VerificationStatus } from "../generated/prisma/enums";
import type { University } from "../generated/prisma/client";

export interface VerificationOutcome {
  university: University;
  role: UserRole;
  verificationStatus: VerificationStatus;
  matchedDomain: string | null;
}

export function emailDomain(email: string): string {
  const at = email.lastIndexOf("@");
  if (at === -1) throw ApiError.badRequest("Invalid email address");
  return email.slice(at + 1).toLowerCase();
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function placeholderUniversity(): Promise<University> {
  const university = await prisma.university.findFirst({ where: { isPlaceholder: true } });
  if (!university) {
    throw ApiError.internal(
      "No placeholder university row exists. Run `npm run db:seed` before authenticating users.",
    );
  }
  return university;
}

/**
 * The single source of truth for "is this person a verified member of a university?".
 * Both the email-OTP path and the Google path funnel through here, so signing in with a
 * personal Gmail account can never shortcut into a verified state.
 */
export async function resolveVerification(email: string): Promise<VerificationOutcome> {
  const domain = emailDomain(email);

  const university = await prisma.university.findFirst({
    where: {
      isActive: true,
      isPlaceholder: false,
      OR: [{ emailDomains: { has: domain } }, { facultyEmailDomains: { has: domain } }],
    },
  });

  if (!university) {
    return {
      university: await placeholderUniversity(),
      role: UserRole.STUDENT,
      verificationStatus: VerificationStatus.PENDING_MANUAL_VERIFICATION,
      matchedDomain: null,
    };
  }

  const isFaculty = university.facultyEmailDomains.includes(domain);

  return {
    university,
    role: isFaculty ? UserRole.FACULTY : UserRole.STUDENT,
    verificationStatus: isFaculty
      ? VerificationStatus.VERIFIED_FACULTY
      : VerificationStatus.VERIFIED_STUDENT,
    matchedDomain: domain,
  };
}

export function isVerified(status: VerificationStatus): boolean {
  return (
    status === VerificationStatus.VERIFIED_STUDENT || status === VerificationStatus.VERIFIED_FACULTY
  );
}
