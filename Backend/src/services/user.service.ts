import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { serializeMessageRequest, serializeUserCard, serializeUserProfile } from "../lib/serializers";
import { MessageRequestStatus, VerificationStatus } from "../generated/prisma/enums";
import { MESSAGEABLE_STATUSES, pairKeyFor } from "./chat.service";
import { declineCooldownEndsAt } from "./messageRequest.service";
import { isVerified } from "./verification.service";
import { profileConnections } from "./connection.service";

const userInclude = { university: true, department: true, branch: true } as const;

/**
 * LIKE wildcards are stripped rather than escaped: names never contain them, and removing
 * them means a search for "%" cannot turn into "match everyone".
 */
function toSearchTerm(raw: string): string {
  return raw.replace(/[%_\\]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * People search. Matches on name first (served by the trigram index on users.fullName),
 * then tops up with department / university matches. Only verified, active members are
 * searchable (and only once registered), the caller is excluded, and results are capped - the client never pages
 * through the user table.
 */
export async function searchUsers(query: { viewerId: string; q: string; limit: number }) {
  const term = toSearchTerm(query.q);
  if (term.length < 2) return [];

  const base = {
    id: { not: query.viewerId },
    isActive: true,
    verificationStatus: { in: MESSAGEABLE_STATUSES },
    // Accounts that have not finished registration have no real name to find them by yet.
    profileCompletedAt: { not: null },
  };
  const contains = { contains: term, mode: "insensitive" as const };

  const byName = await prisma.user.findMany({
    where: { ...base, fullName: contains },
    include: userInclude,
    orderBy: [{ fullName: "asc" }, { id: "asc" }],
    take: query.limit,
  });

  const remaining = query.limit - byName.length;
  const byAffiliation =
    remaining > 0
      ? await prisma.user.findMany({
          where: {
            ...base,
            id: { notIn: [query.viewerId, ...byName.map((user) => user.id)] },
            OR: [
              { department: { is: { OR: [{ name: contains }, { shortName: contains }] } } },
              { university: { is: { OR: [{ name: contains }, { shortName: contains }] } } },
            ],
          },
          include: userInclude,
          orderBy: [{ fullName: "asc" }, { id: "asc" }],
          take: remaining,
        })
      : [];

  // Names that start with the query read as better matches than ones that merely contain it.
  const lowered = term.toLowerCase();
  const rankedByName = [...byName].sort((a, b) => {
    const aStarts = a.fullName.toLowerCase().startsWith(lowered) ? 0 : 1;
    const bStarts = b.fullName.toLowerCase().startsWith(lowered) ? 0 : 1;
    return aStarts - bStarts;
  });

  return [...rankedByName, ...byAffiliation].map(serializeUserCard);
}

export type Relationship =
  | { status: "self" }
  | { status: "conversation"; conversationId: string }
  | { status: "request_sent"; requestId: string }
  | {
      status: "request_received";
      requestId: string;
      request: ReturnType<typeof serializeMessageRequest>;
    }
  | { status: "request_declined"; retryAfter: string }
  | { status: "none" };

/** Where the viewer stands with another user - drives the Message button on a profile. */
async function relationshipBetween(viewerId: string, targetId: string): Promise<Relationship> {
  if (viewerId === targetId) return { status: "self" };

  const pairKey = pairKeyFor(viewerId, targetId);

  const conversation = await prisma.conversation.findUnique({
    where: { directKey: pairKey },
    select: { id: true },
  });
  if (conversation) return { status: "conversation", conversationId: conversation.id };

  const request = await prisma.messageRequest.findUnique({
    where: { pairKey },
    include: { sender: true, receiver: true },
  });
  if (!request) return { status: "none" };

  if (request.status === MessageRequestStatus.PENDING) {
    return request.senderId === viewerId
      ? { status: "request_sent", requestId: request.id }
      : {
          status: "request_received",
          requestId: request.id,
          request: serializeMessageRequest(request),
        };
  }

  const cooldownEndsAt = declineCooldownEndsAt(request, viewerId);
  if (cooldownEndsAt) return { status: "request_declined", retryAfter: cooldownEndsAt.toISOString() };

  return { status: "none" };
}

export async function getUserProfile(viewer: { id: string; verificationStatus: VerificationStatus }, targetId: string) {
  const user = await prisma.user.findUnique({ where: { id: targetId }, include: userInclude });

  // Accounts that never finished sign-up are not people anyone can look up.
  if (!user || !user.isActive || user.verificationStatus === VerificationStatus.PENDING_OTP) {
    throw ApiError.notFound("User not found");
  }

  const [relationship, connections] = await Promise.all([
    relationshipBetween(viewer.id, user.id),
    profileConnections(viewer.id, user.id),
  ]);

  return {
    user: serializeUserProfile(user),
    relationship,
    canMessage:
      viewer.id !== user.id && isVerified(viewer.verificationStatus) && isVerified(user.verificationStatus),
    // Connect button state, the member's connection count (capped: "100+") and the mutual
    // connections with the viewer. Never the member's list of connections.
    connection: connections.connection,
    canConnect:
      viewer.id !== user.id && isVerified(viewer.verificationStatus) && isVerified(user.verificationStatus),
    connectionCount: connections.connectionCount,
    mutualConnections: connections.mutualConnections,
  };
}
