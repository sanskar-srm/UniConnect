import { prisma } from "../db/prisma";
import { decodeCursor, encodeCursor } from "../lib/cursor";
import { ApiError } from "../lib/errors";
import {
  serializeConversationDetail,
  serializeConversationSummary,
  serializeMessage,
} from "../lib/serializers";
import { publish } from "../realtime/hub";
import { MAX_GROUP_MEMBERS } from "../schemas/chat.schema";
import { ConversationRole, ConversationType, VerificationStatus } from "../generated/prisma/enums";
import type { Page } from "./post.service";

/**
 * Canonical key for an unordered pair of users. Used as conversations.directKey and
 * message_requests.pairKey; the database checks the same LEAST/GREATEST shape.
 */
export function pairKeyFor(a: string, b: string): string {
  return [a.toLowerCase(), b.toLowerCase()].sort().join(":");
}

/** Only members who finished university verification can be messaged or added to groups. */
export const MESSAGEABLE_STATUSES = [
  VerificationStatus.VERIFIED_STUDENT,
  VerificationStatus.VERIFIED_FACULTY,
];

const lastMessageInclude = {
  take: 1,
  orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
  include: { sender: true },
};

/** Everything an inbox row needs, relative to one viewer. */
function summaryInclude(viewerId: string) {
  return {
    // For a direct chat this is exactly the other participant; groups only need the count.
    members: {
      where: { userId: { not: viewerId } },
      take: 1,
      orderBy: { joinedAt: "asc" as const },
      include: { user: true },
    },
    messages: lastMessageInclude,
    _count: { select: { members: true } },
  };
}

/**
 * Membership is the whole access model: a conversation the caller is not in answers 404,
 * never 403, so probing ids reveals nothing about which conversations exist.
 */
async function requireMembership(conversationId: string, userId: string) {
  const membership = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    include: { conversation: true },
  });

  if (!membership) throw ApiError.notFound("Conversation not found");
  return membership;
}

async function memberIdsOf(conversationId: string): Promise<string[]> {
  const members = await prisma.conversationMember.findMany({
    where: { conversationId },
    select: { userId: true },
  });
  return members.map((member) => member.userId);
}

/** Unread = messages from others newer than the viewer's read marker, per conversation. */
async function unreadCounts(userId: string, conversationIds: string[]): Promise<Map<string, number>> {
  if (conversationIds.length === 0) return new Map();

  const rows = await prisma.$queryRaw<{ conversationId: string; unread: number }[]>`
    SELECT m."conversationId", COUNT(*)::int AS unread
      FROM messages m
      JOIN conversation_members cm
        ON cm."conversationId" = m."conversationId" AND cm."userId" = ${userId}::uuid
     WHERE m."conversationId" = ANY(${conversationIds}::uuid[])
       AND m."senderId" <> ${userId}::uuid
       AND (cm."lastReadAt" IS NULL OR m."createdAt" > cm."lastReadAt")
     GROUP BY m."conversationId"
  `;

  return new Map(rows.map((row) => [row.conversationId, row.unread]));
}

/** Inbox, newest activity first, keyset-paginated on (lastActivityAt DESC, id DESC). */
export async function listConversations(query: {
  userId: string;
  limit: number;
  cursor?: string | undefined;
}): Promise<Page<ReturnType<typeof serializeConversationSummary>>> {
  const cursor = query.cursor ? decodeCursor(query.cursor) : null;

  const memberships = await prisma.conversationMember.findMany({
    where: {
      userId: query.userId,
      ...(cursor
        ? {
            conversation: {
              OR: [
                { lastActivityAt: { lt: cursor.createdAt } },
                { lastActivityAt: cursor.createdAt, id: { lt: cursor.id } },
              ],
            },
          }
        : {}),
    },
    include: { conversation: { include: summaryInclude(query.userId) } },
    orderBy: [{ conversation: { lastActivityAt: "desc" } }, { conversationId: "desc" }],
    take: query.limit + 1,
  });

  const hasMore = memberships.length > query.limit;
  const page = hasMore ? memberships.slice(0, query.limit) : memberships;
  const unread = await unreadCounts(
    query.userId,
    page.map((membership) => membership.conversationId),
  );
  const last = page[page.length - 1];

  return {
    items: page.map(({ conversation, role }) =>
      serializeConversationSummary({
        conversation,
        viewerRole: role,
        memberCount: conversation._count.members,
        otherUser:
          conversation.type === ConversationType.DIRECT
            ? (conversation.members[0]?.user ?? null)
            : null,
        lastMessage: conversation.messages[0] ?? null,
        unreadCount: unread.get(conversation.id) ?? 0,
      }),
    ),
    nextCursor:
      hasMore && last
        ? encodeCursor({ createdAt: last.conversation.lastActivityAt, id: last.conversationId })
        : null,
    hasMore,
  };
}

export async function getConversation(conversationId: string, viewerId: string) {
  const membership = await requireMembership(conversationId, viewerId);

  const conversation = await prisma.conversation.findUniqueOrThrow({
    where: { id: conversationId },
    include: { members: { include: { user: true } }, messages: lastMessageInclude },
  });
  const unread = await unreadCounts(viewerId, [conversationId]);

  const other =
    conversation.type === ConversationType.DIRECT
      ? conversation.members.find((member) => member.userId !== viewerId)
      : undefined;

  return serializeConversationDetail(
    {
      conversation,
      viewerRole: membership.role,
      memberCount: conversation.members.length,
      otherUser: other?.user ?? null,
      lastMessage: conversation.messages[0] ?? null,
      unreadCount: unread.get(conversationId) ?? 0,
    },
    conversation.members,
  );
}

/** History, newest first (the client renders an inverted list), keyset on (createdAt, id). */
export async function listMessages(query: {
  conversationId: string;
  viewerId: string;
  limit: number;
  cursor?: string | undefined;
}): Promise<Page<ReturnType<typeof serializeMessage>>> {
  await requireMembership(query.conversationId, query.viewerId);

  const cursor = query.cursor ? decodeCursor(query.cursor) : null;

  const messages = await prisma.message.findMany({
    where: {
      conversationId: query.conversationId,
      ...(cursor
        ? {
            OR: [
              { createdAt: { lt: cursor.createdAt } },
              { createdAt: cursor.createdAt, id: { lt: cursor.id } },
            ],
          }
        : {}),
    },
    include: { sender: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: query.limit + 1,
  });

  const hasMore = messages.length > query.limit;
  const page = hasMore ? messages.slice(0, query.limit) : messages;
  const last = page[page.length - 1];

  return {
    items: page.map(serializeMessage),
    nextCursor: hasMore && last ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null,
    hasMore,
  };
}

/**
 * The sender is always the authenticated caller - there is no senderId in the request body,
 * so a client cannot post as someone else. The database re-checks membership in a trigger.
 */
export async function sendMessage(input: {
  conversationId: string;
  senderId: string;
  content: string;
  clientId?: string | undefined;
}) {
  await requireMembership(input.conversationId, input.senderId);

  const message = await prisma.message.create({
    data: {
      conversationId: input.conversationId,
      senderId: input.senderId,
      content: input.content.trim(),
    },
    include: { sender: true },
  });

  // Writing a message means the sender has seen everything before it.
  await prisma.conversationMember.update({
    where: {
      conversationId_userId: { conversationId: input.conversationId, userId: input.senderId },
    },
    data: { lastReadAt: message.createdAt },
  });

  const serialized = serializeMessage(message);

  publish(await memberIdsOf(input.conversationId), {
    type: "message.created",
    conversationId: input.conversationId,
    message: serialized,
    clientId: input.clientId,
  });

  return serialized;
}

export async function markConversationRead(conversationId: string, userId: string) {
  const updated = await prisma.conversationMember.updateMany({
    where: { conversationId, userId },
    data: { lastReadAt: new Date() },
  });
  if (updated.count === 0) throw ApiError.notFound("Conversation not found");
}

/** Resolves ids to users who may be put in a group; rejects the whole set if any is not. */
async function requireMessageableUsers(userIds: string[]) {
  const users = await prisma.user.findMany({
    where: { id: { in: userIds }, isActive: true, verificationStatus: { in: MESSAGEABLE_STATUSES } },
    select: { id: true },
  });

  if (users.length !== userIds.length) {
    const found = new Set(users.map((user) => user.id));
    throw ApiError.badRequest("Some selected people cannot be added to a group", {
      unavailableUserIds: userIds.filter((id) => !found.has(id)),
    });
  }
}

export async function createGroup(input: { creatorId: string; name: string; memberIds: string[] }) {
  const memberIds = [...new Set(input.memberIds)].filter((id) => id !== input.creatorId);

  if (memberIds.length < 2) throw ApiError.badRequest("Pick at least 2 other people for a group");
  if (memberIds.length + 1 > MAX_GROUP_MEMBERS) {
    throw ApiError.badRequest(`A group can have at most ${MAX_GROUP_MEMBERS} members`);
  }

  await requireMessageableUsers(memberIds);

  const conversation = await prisma.conversation.create({
    data: {
      type: ConversationType.GROUP,
      name: input.name.trim(),
      createdById: input.creatorId,
      members: {
        create: [
          { userId: input.creatorId, role: ConversationRole.OWNER, lastReadAt: new Date() },
          ...memberIds.map((userId) => ({ userId, role: ConversationRole.MEMBER })),
        ],
      },
    },
  });

  publish([input.creatorId, ...memberIds], {
    type: "conversation.updated",
    conversationId: conversation.id,
  });
  publish(memberIds, { type: "conversation.added", conversationId: conversation.id, addedById: input.creatorId });

  return getConversation(conversation.id, input.creatorId);
}

export async function addGroupMembers(input: {
  conversationId: string;
  actorId: string;
  userIds: string[];
}) {
  const membership = await requireMembership(input.conversationId, input.actorId);

  if (membership.conversation.type !== ConversationType.GROUP) {
    throw ApiError.badRequest("People can only be added to group conversations");
  }
  if (membership.role !== ConversationRole.OWNER) {
    throw ApiError.forbidden("Only the group owner can add members");
  }

  const existing = new Set(await memberIdsOf(input.conversationId));
  const newIds = [...new Set(input.userIds)].filter((id) => !existing.has(id));

  if (newIds.length === 0) throw ApiError.badRequest("Everyone selected is already in the group");
  if (existing.size + newIds.length > MAX_GROUP_MEMBERS) {
    throw ApiError.badRequest(`A group can have at most ${MAX_GROUP_MEMBERS} members`);
  }

  await requireMessageableUsers(newIds);

  await prisma.conversationMember.createMany({
    data: newIds.map((userId) => ({ conversationId: input.conversationId, userId })),
    skipDuplicates: true,
  });

  publish([...existing, ...newIds], {
    type: "conversation.updated",
    conversationId: input.conversationId,
  });
  publish(newIds, { type: "conversation.added", conversationId: input.conversationId, addedById: input.actorId });

  return getConversation(input.conversationId, input.actorId);
}

/**
 * Leaving a group. If the owner leaves, the longest-standing remaining member inherits
 * ownership; if nobody is left, the conversation and its history are deleted.
 */
export async function leaveGroup(conversationId: string, userId: string) {
  const membership = await requireMembership(conversationId, userId);

  if (membership.conversation.type !== ConversationType.GROUP) {
    throw ApiError.badRequest("You can only leave group conversations");
  }

  const remaining = await prisma.$transaction(async (tx) => {
    await tx.conversationMember.delete({
      where: { conversationId_userId: { conversationId, userId } },
    });

    const others = await tx.conversationMember.findMany({
      where: { conversationId },
      orderBy: { joinedAt: "asc" },
      select: { userId: true, role: true },
    });

    if (others.length === 0) {
      await tx.conversation.delete({ where: { id: conversationId } });
      return [];
    }

    const heir = others[0];
    if (membership.role === ConversationRole.OWNER && heir && !others.some((o) => o.role === ConversationRole.OWNER)) {
      await tx.conversationMember.update({
        where: { conversationId_userId: { conversationId, userId: heir.userId } },
        data: { role: ConversationRole.OWNER },
      });
    }

    return others.map((other) => other.userId);
  });

  publish([userId], { type: "conversation.removed", conversationId });
  if (remaining.length > 0) publish(remaining, { type: "conversation.updated", conversationId });
}

/**
 * Delete one message for everyone in the conversation. The sender may delete their own; a
 * group's owner may delete anyone's in their group (moderation). The row is removed outright
 * - no "message deleted" placeholder - and every member's open chat and inbox preview update
 * live.
 */
export async function deleteMessage(conversationId: string, messageId: string, userId: string) {
  const membership = await requireMembership(conversationId, userId);

  const message = await prisma.message.findFirst({
    where: { id: messageId, conversationId },
    select: { id: true, senderId: true },
  });
  if (!message) throw ApiError.notFound("Message not found");

  const isGroupOwner =
    membership.conversation.type === ConversationType.GROUP && membership.role === ConversationRole.OWNER;
  if (message.senderId !== userId && !isGroupOwner) {
    throw ApiError.forbidden("You can only delete your own messages.");
  }

  await prisma.message.delete({ where: { id: message.id } });

  const memberIds = await memberIdsOf(conversationId);
  publish(memberIds, { type: "message.deleted", conversationId, messageId: message.id });
  // The inbox preview may have been this message.
  publish(memberIds, { type: "conversation.updated", conversationId });
}

/**
 * Delete a conversation for everyone (owner's decision: no per-user "delete for me").
 * A direct chat can be deleted by either of its two members; a group only by its owner -
 * everyone else leaves instead. Messages and memberships go with it (ON DELETE CASCADE); an
 * accepted message request keeps its row with conversationId set to NULL, which the request
 * flow already treats as "the pair starts over", so the two can message each other again.
 */
export async function deleteConversation(conversationId: string, userId: string) {
  const membership = await requireMembership(conversationId, userId);
  const isGroup = membership.conversation.type === ConversationType.GROUP;

  if (isGroup && membership.role !== ConversationRole.OWNER) {
    throw ApiError.forbidden("Only the group owner can delete this group. You can leave it instead.");
  }

  const memberIds = await memberIdsOf(conversationId);
  await prisma.conversation.delete({ where: { id: conversationId } });

  // Every former member drops it from their inbox and any open screen, live.
  publish(memberIds, { type: "conversation.removed", conversationId });
}
