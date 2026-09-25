import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { serializeMessageRequest } from "../lib/serializers";
import { publish } from "../realtime/hub";
import { ConversationType, MessageRequestStatus } from "../generated/prisma/enums";
import type { MessageRequest } from "../generated/prisma/client";
import { pairKeyFor } from "./chat.service";
import { isVerified } from "./verification.service";

/** After a decline, the same sender must wait this long before asking the same person again. */
export const REQUEST_RETRY_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

const withUsers = { sender: true, receiver: true } as const;

export type SerializedMessageRequest = ReturnType<typeof serializeMessageRequest>;

export type CreateRequestOutcome =
  | { outcome: "conversation_exists"; conversationId: string }
  | { outcome: "request_sent"; request: SerializedMessageRequest }
  | { outcome: "request_pending"; request: SerializedMessageRequest }
  | { outcome: "incoming_request"; request: SerializedMessageRequest };

export function declineCooldownEndsAt(request: MessageRequest, viewerId: string): Date | null {
  if (request.status !== MessageRequestStatus.REJECTED || request.senderId !== viewerId) return null;
  if (!request.respondedAt) return null;

  const endsAt = new Date(request.respondedAt.getTime() + REQUEST_RETRY_COOLDOWN_MS);
  return endsAt.getTime() > Date.now() ? endsAt : null;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

async function loadRequest(id: string) {
  return prisma.messageRequest.findUniqueOrThrow({ where: { id }, include: withUsers });
}

/**
 * Asking to start a conversation. Never creates a duplicate: every branch resolves to the
 * one existing conversation or the one request row for this pair.
 *
 *   direct conversation exists       -> conversation_exists (open it)
 *   caller already has one pending   -> request_pending
 *   the other person asked first     -> incoming_request (answer that instead)
 *   nothing yet / old one declined   -> request_sent
 *
 * The pair's single request row is protected by a unique index, so two simultaneous taps
 * (or both people asking at once) cannot produce two requests; the loser of that race
 * re-reads and falls into one of the branches above.
 */
export async function createMessageRequest(input: {
  senderId: string;
  senderVerificationStatus: Parameters<typeof isVerified>[0];
  receiverId: string;
  message: string;
}): Promise<CreateRequestOutcome> {
  const { senderId, receiverId } = input;

  if (senderId === receiverId) throw ApiError.badRequest("You cannot message yourself");
  if (!isVerified(input.senderVerificationStatus)) {
    throw ApiError.forbidden("Verify a university email address to send messages");
  }

  const receiver = await prisma.user.findUnique({ where: { id: receiverId } });
  if (!receiver || !receiver.isActive) throw ApiError.notFound("User not found");
  if (!isVerified(receiver.verificationStatus)) {
    throw ApiError.forbidden("This person has not verified a university email yet");
  }

  const pairKey = pairKeyFor(senderId, receiverId);
  const message = input.message.trim();

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const conversation = await prisma.conversation.findUnique({
      where: { directKey: pairKey },
      select: { id: true },
    });
    if (conversation) return { outcome: "conversation_exists", conversationId: conversation.id };

    const existing = await prisma.messageRequest.findUnique({ where: { pairKey } });

    if (!existing) {
      try {
        const created = await prisma.messageRequest.create({
          data: { senderId, receiverId, pairKey, initialMessage: message },
          include: withUsers,
        });
        const request = serializeMessageRequest(created);
        publish([receiverId], { type: "request.created", request });
        return { outcome: "request_sent", request };
      } catch (error) {
        if (isUniqueViolation(error)) continue; // lost the race - re-evaluate
        throw error;
      }
    }

    if (existing.status === MessageRequestStatus.PENDING) {
      const request = serializeMessageRequest(await loadRequest(existing.id));
      return existing.senderId === senderId
        ? { outcome: "request_pending", request }
        : { outcome: "incoming_request", request };
    }

    // REJECTED, or an ACCEPTED row whose conversation no longer exists: the pair starts over.
    const cooldownEndsAt = declineCooldownEndsAt(existing, senderId);
    if (cooldownEndsAt) {
      throw ApiError.conflict("Your earlier request was declined. You can ask again later.", {
        retryAfter: cooldownEndsAt.toISOString(),
      });
    }

    // Compare-and-set on updatedAt so a concurrent reset cannot be silently overwritten.
    const reset = await prisma.messageRequest.updateMany({
      where: { id: existing.id, status: existing.status, updatedAt: existing.updatedAt },
      data: {
        senderId,
        receiverId,
        initialMessage: message,
        status: MessageRequestStatus.PENDING,
        conversationId: null,
        respondedAt: null,
        createdAt: new Date(),
      },
    });
    if (reset.count === 0) continue;

    const request = serializeMessageRequest(await loadRequest(existing.id));
    publish([receiverId], { type: "request.created", request });
    return { outcome: "request_sent", request };
  }

  throw ApiError.conflict("That request changed while it was being sent. Try again.");
}

export async function listMessageRequests(userId: string, box: "incoming" | "outgoing") {
  const requests = await prisma.messageRequest.findMany({
    where: {
      status: MessageRequestStatus.PENDING,
      ...(box === "incoming" ? { receiverId: userId } : { senderId: userId }),
    },
    include: withUsers,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
  });

  return requests.map(serializeMessageRequest);
}

/** Loads a request the caller may answer. Anyone but the recipient gets a 404. */
async function requireIncoming(requestId: string, userId: string) {
  const request = await prisma.messageRequest.findUnique({ where: { id: requestId } });
  if (!request || request.receiverId !== userId) throw ApiError.notFound("Message request not found");
  return request;
}

/**
 * Accepting turns the request into a direct conversation. The opening message becomes the
 * conversation's first message, keeping its original timestamp. All of it happens in one
 * transaction, and the PENDING -> ACCEPTED claim is a conditional update, so a double tap
 * or two devices accepting at once create exactly one conversation.
 */
export async function acceptMessageRequest(requestId: string, userId: string) {
  const request = await requireIncoming(requestId, userId);
  if (request.status !== MessageRequestStatus.PENDING) {
    throw ApiError.conflict(`This request was already ${request.status.toLowerCase()}`);
  }

  const conversationId = await prisma.$transaction(
    async (tx) => {
      const now = new Date();

      const claimed = await tx.messageRequest.updateMany({
        where: { id: requestId, receiverId: userId, status: MessageRequestStatus.PENDING },
        data: { status: MessageRequestStatus.ACCEPTED, respondedAt: now },
      });
      if (claimed.count === 0) throw ApiError.conflict("This request was already answered");

      let conversation = await tx.conversation.findUnique({
        where: { directKey: request.pairKey },
        select: { id: true },
      });

      if (!conversation) {
        conversation = await tx.conversation.create({
          data: {
            type: ConversationType.DIRECT,
            directKey: request.pairKey,
            createdById: request.senderId,
            createdAt: request.createdAt,
            lastActivityAt: request.createdAt,
            members: {
              create: [
                { userId: request.senderId, lastReadAt: request.createdAt },
                // Accepting means the recipient has read the opening message.
                { userId: request.receiverId, lastReadAt: now },
              ],
            },
          },
          select: { id: true },
        });

        await tx.message.create({
          data: {
            conversationId: conversation.id,
            senderId: request.senderId,
            content: request.initialMessage,
            createdAt: request.createdAt,
          },
        });
      }

      await tx.messageRequest.update({
        where: { id: requestId },
        data: { conversationId: conversation.id },
      });

      return conversation.id;
    },
    { maxWait: 10_000, timeout: 20_000 },
  );

  const participants = [request.senderId, request.receiverId];
  publish(participants, {
    type: "request.updated",
    requestId,
    status: MessageRequestStatus.ACCEPTED,
    conversationId,
  });
  publish(participants, { type: "conversation.updated", conversationId });

  return { conversationId };
}

export async function rejectMessageRequest(requestId: string, userId: string) {
  const request = await requireIncoming(requestId, userId);

  const rejected = await prisma.messageRequest.updateMany({
    where: { id: requestId, receiverId: userId, status: MessageRequestStatus.PENDING },
    data: { status: MessageRequestStatus.REJECTED, respondedAt: new Date() },
  });
  if (rejected.count === 0) throw ApiError.conflict("This request was already answered");

  publish([request.senderId, request.receiverId], {
    type: "request.updated",
    requestId,
    status: MessageRequestStatus.REJECTED,
    conversationId: null,
  });
}
