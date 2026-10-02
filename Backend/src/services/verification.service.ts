import { prisma } from "../db/prisma";
import { isAdminEmail } from "../config/admin";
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

  // The hardcoded admin (config/admin.ts) is the one address allowed in from outside a
  // university domain. It joins the (single) live university as a verified member.
  if (isAdminEmail(email)) {
    const university = await prisma.university.findFirst({
      where: { isActive: true, isPlaceholder: false },
      orderBy: { createdAt: "asc" },
    });
    if (university) {
      return {
        university,
        role: UserRole.STUDENT,
        verificationStatus: VerificationStatus.VERIFIED_STUDENT,
        matchedDomain: domain,
      };
    }
  }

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

/**
 * Sign-up and sign-in are open only to addresses on a recognised university domain: the
 * domain is what decides membership and role, so an address that matches none has no
 * account to offer. The error lists the accepted domains straight from the database.
 */
export async function requireSupportedDomain(email: string): Promise<VerificationOutcome> {
  const outcome = await resolveVerification(email);
  if (outcome.matchedDomain) return outcome;

  const universities = await prisma.university.findMany({
    where: { isActive: true, isPlaceholder: false },
    select: { emailDomains: true, facultyEmailDomains: true },
  });
  const studentDomains = [...new Set(universities.flatMap((university) => university.emailDomains))];
  const facultyDomains = [...new Set(universities.flatMap((university) => university.facultyEmailDomains))];

  const accepted = [
    ...studentDomains.map((domain) => `@${domain} (students)`),
    ...facultyDomains.map((domain) => `@${domain} (faculty)`),
  ];

  throw ApiError.badRequest(
    accepted.length > 0
      ? `UniConnect is only open to university email addresses. Use an address ending in ${accepted.join(" or ")}.`
      : "UniConnect is only open to university email addresses.",
    { reason: "UNSUPPORTED_EMAIL_DOMAIN", studentDomains, facultyDomains },
  );
}

export function isVerified(status: VerificationStatus): boolean {
  return (
    status === VerificationStatus.VERIFIED_STUDENT || status === VerificationStatus.VERIFIED_FACULTY
  );
}
