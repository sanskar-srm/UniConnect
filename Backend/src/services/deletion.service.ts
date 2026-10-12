import { env } from "../config/env";
import { DELETION_PROCESSING_DAYS } from "../config/legal";
import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { logger } from "../lib/logger";
import { generateOtpCode, hashOtpCode, otpExpiryDate, verifyOtpCode } from "../lib/otp";
import { DeletionRequestStatus, OtpPurpose } from "../generated/prisma/enums";
import type { DeletionRequest, User } from "../generated/prisma/client";
import { sendEmail, sendOtpEmail } from "./email";
import { deletionRequestedEmail } from "./email/template";
import { removeAllPushTokens } from "./push.service";
import { revokeAllSessionsForUser } from "./session.service";

/**
 * Account deletion requests. A user creates one (after proving inbox control again with an
 * emailed code - the app has no passwords) and may cancel it while it is PENDING. Processing is
 * an admin decision (routes/admin.routes.ts): APPROVED -> COMPLETED, or REJECTED with a note.
 * Nothing here hard-deletes user content; completing a request deactivates the account, ends
 * its sessions and removes its push tokens, and the data deletion itself is carried out by the
 * operator following the documented retention rules (LEGAL_AUDIT.md).
 */

/** Statuses that block a new request: one is already in progress. */
const OPEN_STATUSES = [DeletionRequestStatus.PENDING, DeletionRequestStatus.APPROVED];

type RequestWithProcessor = DeletionRequest & { processedBy?: User | null };

function deadline(request: DeletionRequest): string {
  return new Date(request.requestedAt.getTime() + DELETION_PROCESSING_DAYS * 86_400_000).toISOString();
}

/** What the requester sees. Admin notes are only shown on a rejection (they explain why). */
export function serializeOwnDeletionRequest(request: DeletionRequest) {
  return {
    id: request.id,
    status: request.status,
    reason: request.reason,
    requestedAt: request.requestedAt.toISOString(),
    processBy: deadline(request),
    cancelledAt: request.cancelledAt?.toISOString() ?? null,
    processedAt: request.processedAt?.toISOString() ?? null,
    rejectionNote: request.status === DeletionRequestStatus.REJECTED ? request.notes : null,
  };
}

/** What the admin dashboard sees. */
export function serializeAdminDeletionRequest(request: RequestWithProcessor) {
  return {
    id: request.id,
    userId: request.userId,
    email: request.email,
    reason: request.reason,
    status: request.status,
    requestedAt: request.requestedAt.toISOString(),
    processBy: deadline(request),
    cancelledAt: request.cancelledAt?.toISOString() ?? null,
    processedAt: request.processedAt?.toISOString() ?? null,
    processedBy: request.processedBy ? { id: request.processedBy.id, email: request.processedBy.email } : null,
    notes: request.notes,
    updatedAt: request.updatedAt.toISOString(),
  };
}

export async function getOwnDeletionRequest(userId: string) {
  const latest = await prisma.deletionRequest.findFirst({
    where: { userId },
    orderBy: { requestedAt: "desc" },
  });
  return latest ? serializeOwnDeletionRequest(latest) : null;
}

async function assertNoOpenRequest(userId: string): Promise<void> {
  const open = await prisma.deletionRequest.findFirst({
    where: { userId, status: { in: OPEN_STATUSES } },
    select: { id: true },
  });
  if (open) {
    throw ApiError.conflict("You already have an account deletion request in progress", {
      reason: "request_open",
    });
  }
}

/** Step 1: email a re-authentication code to the account's own address. */
export async function sendDeletionCode(user: User) {
  await assertNoOpenRequest(user.id);

  const last = await prisma.otpCode.findFirst({
    where: { email: user.email, purpose: OtpPurpose.REAUTH },
    orderBy: { createdAt: "desc" },
  });
  if (last && !last.consumedAt) {
    const elapsed = (Date.now() - last.createdAt.getTime()) / 1000;
    if (elapsed < env.OTP_RESEND_COOLDOWN_SECONDS) {
      const wait = Math.ceil(env.OTP_RESEND_COOLDOWN_SECONDS - elapsed);
      throw ApiError.tooManyRequests("Please wait " + wait + "s before requesting another code");
    }
  }

  const code = generateOtpCode();
  const expiresAt = otpExpiryDate();
  await prisma.$transaction([
    // Only the newest re-authentication code counts. Sign-in codes are left alone.
    prisma.otpCode.updateMany({
      where: { email: user.email, purpose: OtpPurpose.REAUTH, consumedAt: null },
      data: { consumedAt: new Date() },
    }),
    prisma.otpCode.create({
      data: { email: user.email, codeHash: await hashOtpCode(code), purpose: OtpPurpose.REAUTH, expiresAt },
    }),
  ]);

  await sendOtpEmail({ to: user.email, code, purpose: "REAUTH", expiresInMinutes: env.OTP_TTL_MINUTES });

  return {
    email: user.email,
    expiresAt: expiresAt.toISOString(),
    resendAfterSeconds: env.OTP_RESEND_COOLDOWN_SECONDS,
    ...(env.exposeOtpInResponse ? { devCode: code } : {}),
  };
}

/** Same rules as sign-in codes: newest only, expiry, limited attempts, single use. */
async function redeemDeletionCode(email: string, code: string): Promise<void> {
  const otp = await prisma.otpCode.findFirst({
    where: { email, purpose: OtpPurpose.REAUTH, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) throw ApiError.badRequest("No active confirmation code. Request a new one.");

  if (otp.expiresAt.getTime() <= Date.now()) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
    throw ApiError.badRequest("Confirmation code expired. Request a new one.");
  }
  if (otp.attempts >= env.OTP_MAX_ATTEMPTS) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
    throw ApiError.tooManyRequests("Too many incorrect attempts. Request a new code.");
  }
  if (!(await verifyOtpCode(code, otp.codeHash))) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    const remaining = env.OTP_MAX_ATTEMPTS - (otp.attempts + 1);
    throw ApiError.badRequest(
      remaining > 0 ? "Incorrect code. " + remaining + " attempt(s) left." : "Incorrect code. Request a new one.",
    );
  }
  await prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";
}

/** Step 2: the code plus an optional reason creates the PENDING request. */
export async function createDeletionRequest(user: User, input: { code: string; reason?: string | undefined }) {
  // Checked before the code is spent, so a duplicate does not burn it.
  await assertNoOpenRequest(user.id);
  await redeemDeletionCode(user.email, input.code);

  let request: DeletionRequest;
  try {
    request = await prisma.deletionRequest.create({
      data: {
        userId: user.id,
        email: user.email,
        reason: input.reason?.trim() || null,
        status: DeletionRequestStatus.PENDING,
        pendingKey: user.id,
      },
    });
  } catch (error) {
    // Two submissions racing: the unique pendingKey lets exactly one through.
    if (isUniqueViolation(error)) {
      throw ApiError.conflict("You already have an account deletion request in progress", {
        reason: "request_open",
      });
    }
    throw error;
  }

  const email = deletionRequestedEmail({
    requestId: request.id,
    requestedAt: request.requestedAt,
    processingDays: DELETION_PROCESSING_DAYS,
  });
  void sendEmail({ to: user.email, subject: email.subject, html: email.html, kind: "deletion-request" }).catch(
    (error: unknown) => logger.warn("Deletion acknowledgement email failed", { error: (error as Error).message }),
  );

  return serializeOwnDeletionRequest(request);
}

/** The requester changed their mind. Only a PENDING request can be cancelled. */
export async function cancelDeletionRequest(userId: string) {
  const pending = await prisma.deletionRequest.findFirst({
    where: { userId, status: DeletionRequestStatus.PENDING },
  });
  if (!pending) {
    throw ApiError.notFound("There is no pending deletion request to cancel");
  }
  const { count } = await prisma.deletionRequest.updateMany({
    where: { id: pending.id, status: DeletionRequestStatus.PENDING },
    data: { status: DeletionRequestStatus.CANCELLED, pendingKey: null, cancelledAt: new Date() },
  });
  if (count === 0) {
    throw ApiError.conflict("This request is already being processed and can no longer be cancelled");
  }
  const updated = await prisma.deletionRequest.findUniqueOrThrow({ where: { id: pending.id } });
  return serializeOwnDeletionRequest(updated);
}

// --------------------------------------------------------------------------------- admin

export async function listDeletionRequests(input: {
  status?: DeletionRequestStatus | undefined;
  limit: number;
  cursor?: string | undefined;
}) {
  const rows = await prisma.deletionRequest.findMany({
    where: input.status ? { status: input.status } : {},
    orderBy: [{ requestedAt: "asc" }, { id: "asc" }],
    take: input.limit + 1,
    ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
    include: { processedBy: true },
  });
  const page = rows.slice(0, input.limit);
  return {
    data: page.map(serializeAdminDeletionRequest),
    nextCursor: rows.length > input.limit ? page[page.length - 1]!.id : null,
  };
}

export async function getDeletionRequestForAdmin(id: string) {
  const row = await prisma.deletionRequest.findUnique({ where: { id }, include: { processedBy: true } });
  if (!row) throw ApiError.notFound("Deletion request not found");
  return serializeAdminDeletionRequest(row);
}

export type DeletionAction = "approve" | "reject" | "complete";

const TRANSITIONS: Record<DeletionAction, { from: DeletionRequestStatus[]; to: DeletionRequestStatus }> = {
  approve: { from: [DeletionRequestStatus.PENDING], to: DeletionRequestStatus.APPROVED },
  reject: {
    from: [DeletionRequestStatus.PENDING, DeletionRequestStatus.APPROVED],
    to: DeletionRequestStatus.REJECTED,
  },
  complete: { from: [DeletionRequestStatus.APPROVED], to: DeletionRequestStatus.COMPLETED },
};

/**
 * Move a request along. Conditional on the current status, so two admins acting at once cannot
 * both succeed. Completing it deactivates the account (sign-in and every API call refused),
 * revokes its sessions and removes its push tokens; the operator then erases or anonymises the
 * data per the retention schedule.
 */
export async function processDeletionRequest(
  id: string,
  action: DeletionAction,
  admin: User,
  notes?: string | undefined,
) {
  const rule = TRANSITIONS[action];
  if (action === "reject" && !notes?.trim()) {
    throw ApiError.badRequest("A rejection needs a note explaining why (it is shown to the user)");
  }

  const current = await prisma.deletionRequest.findUnique({ where: { id } });
  if (!current) throw ApiError.notFound("Deletion request not found");

  const { count } = await prisma.deletionRequest.updateMany({
    where: { id, status: { in: rule.from } },
    data: {
      status: rule.to,
      pendingKey: null,
      processedById: admin.id,
      processedAt: new Date(),
      ...(notes?.trim() ? { notes: notes.trim() } : {}),
    },
  });
  if (count === 0) {
    throw ApiError.conflict(`Cannot ${action} a request that is ${current.status}`, {
      status: current.status,
    });
  }

  if (action === "complete" && current.userId) {
    await prisma.user.update({ where: { id: current.userId }, data: { isActive: false } });
    await revokeAllSessionsForUser(current.userId);
    await removeAllPushTokens(current.userId);
  }

  return getDeletionRequestForAdmin(id);
}
