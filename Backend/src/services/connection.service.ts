import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { logger } from "../lib/logger";
import { serializeUserCard } from "../lib/serializers";
import { publish } from "../realtime/hub";
import { ConnectionStatus, NotificationType, VerificationStatus } from "../generated/prisma/enums";
import type { Connection, Prisma } from "../generated/prisma/client";
import { pairKeyFor } from "./chat.service";
import { isVerified } from "./verification.service";

/** After a rejection, the requester cannot ask the same person again for this long. */
export const CONNECTION_COOLDOWN_MS = 72 * 60 * 60 * 1000;

/**
 * Connection counts are exact up to 99. From 100 on, every response says "100+" (count 100,
 * capped true) and the exact number is never computed past the cap, let alone sent.
 */
export const CONNECTION_COUNT_CAP = 100;

/** Room for a remote pooler's latency (the default interactive-transaction budget is 5 s). */
const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

/** How many mutual connections ride along with a profile (the count is always exact). */
const MUTUAL_PREVIEW = 3;

/**
 * Where the viewer stands with another member - drives the Connect button:
 *   none        -> Connect
 *   outgoing    -> Request sent (the viewer can cancel)
 *   incoming    -> they asked: Accept / Reject
 *   connected   -> Connected (either side can remove)
 *   unavailable -> the viewer's request was turned down less than 72 hours ago. Deliberately
 *                  neutral: no reason, no date, nothing that says "rejected".
 */
export type ConnectionState =
  | { status: "self" }
  | { status: "none" }
  | { status: "outgoing"; connectionId: string }
  | { status: "incoming"; connectionId: string }
  | { status: "connected"; connectionId: string; since: string }
  | { status: "unavailable" };

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";
}

/** The other member of a connection row, seen from `userId`. */
function otherOf(row: Pick<Connection, "requesterId" | "receiverId">, userId: string): string {
  return row.requesterId === userId ? row.receiverId : row.requesterId;
}

function inCooldown(row: Connection, viewerId: string, now = Date.now()): boolean {
  return (
    row.status === ConnectionStatus.REJECTED &&
    row.requesterId === viewerId &&
    row.cooldownUntil !== null &&
    row.cooldownUntil.getTime() > now
  );
}

export function stateFor(row: Connection | null, viewerId: string, targetId: string): ConnectionState {
  if (viewerId === targetId) return { status: "self" };
  if (!row) return { status: "none" };
  switch (row.status) {
    case ConnectionStatus.ACCEPTED:
      return { status: "connected", connectionId: row.id, since: (row.respondedAt ?? row.updatedAt).toISOString() };
    case ConnectionStatus.PENDING:
      return row.requesterId === viewerId
        ? { status: "outgoing", connectionId: row.id }
        : { status: "incoming", connectionId: row.id };
    default:
      // REJECTED: only its requester waits out the cooldown; the person who declined can ask any time.
      return inCooldown(row, viewerId) ? { status: "unavailable" } : { status: "none" };
  }
}

export async function connectionStateBetween(viewerId: string, targetId: string): Promise<ConnectionState> {
  if (viewerId === targetId) return { status: "self" };
  const row = await prisma.connection.findUnique({ where: { pairKey: pairKeyFor(viewerId, targetId) } });
  return stateFor(row, viewerId, targetId);
}

// ------------------------------------------------------------------------------- reads

const acceptedOf = (userId: string): Prisma.ConnectionWhereInput => ({
  status: ConnectionStatus.ACCEPTED,
  OR: [{ requesterId: userId }, { receiverId: userId }],
});

/**
 * A member's connection count, never past the cap: counting stops at CONNECTION_COUNT_CAP rows,
 * so "100+" is all anyone - the member included - can learn about a large network.
 */
export async function connectionCount(userId: string): Promise<{ count: number; capped: boolean }> {
  const counted = await prisma.connection.count({ where: acceptedOf(userId), take: CONNECTION_COUNT_CAP });
  return { count: counted, capped: counted >= CONNECTION_COUNT_CAP };
}

/**
 * The viewer's own accepted connections, as ids. Used server-side only (the Connections feed
 * filter and the feed badge); no endpoint returns anyone's connection list.
 */
export async function connectedUserIds(userId: string): Promise<string[]> {
  const rows = await prisma.connection.findMany({
    where: acceptedOf(userId),
    select: { requesterId: true, receiverId: true },
  });
  return rows.map((row) => otherOf(row, userId));
}

/** Which of `candidateIds` the viewer is connected to - one query for a whole feed page. */
export async function connectedAmong(viewerId: string, candidateIds: string[]): Promise<Set<string>> {
  const others = [...new Set(candidateIds.filter((id) => id !== viewerId))];
  if (others.length === 0) return new Set();
  const rows = await prisma.connection.findMany({
    where: {
      status: ConnectionStatus.ACCEPTED,
      OR: [
        { requesterId: viewerId, receiverId: { in: others } },
        { receiverId: viewerId, requesterId: { in: others } },
      ],
    },
    select: { requesterId: true, receiverId: true },
  });
  return new Set(rows.map((row) => otherOf(row, viewerId)));
}

/**
 * Mutual connections: the intersection of the two members' accepted connections - and only
 * that. Inactive accounts are left out. Returns the exact count and the first `limit` people.
 */
export async function mutualConnections(viewerId: string, targetId: string, limit: number) {
  if (viewerId === targetId) return { count: 0, users: [] as ReturnType<typeof serializeUserCard>[] };

  const rows = await prisma.$queryRaw<{ id: string; total: bigint }[]>`
    WITH mine AS (
      SELECT CASE WHEN "requesterId" = ${viewerId}::uuid THEN "receiverId" ELSE "requesterId" END AS uid
        FROM "connections"
       WHERE "status" = 'ACCEPTED' AND (${viewerId}::uuid IN ("requesterId", "receiverId"))
    ), theirs AS (
      SELECT CASE WHEN "requesterId" = ${targetId}::uuid THEN "receiverId" ELSE "requesterId" END AS uid
        FROM "connections"
       WHERE "status" = 'ACCEPTED' AND (${targetId}::uuid IN ("requesterId", "receiverId"))
    ), both_sides AS (
      SELECT uid FROM mine INTERSECT SELECT uid FROM theirs
    )
    SELECT u."id", count(*) OVER () AS total
      FROM both_sides b
      JOIN "users" u ON u."id" = b.uid
     WHERE u."isActive"
     ORDER BY u."fullName" ASC, u."id" ASC
     LIMIT ${limit}`;

  const total = rows[0] ? Number(rows[0].total) : 0;
  if (rows.length === 0) return { count: total, users: [] };

  const users = await prisma.user.findMany({
    where: { id: { in: rows.map((row) => row.id) } },
    include: { university: true, department: true, branch: true },
  });
  const byId = new Map(users.map((user) => [user.id, user]));
  return {
    count: total,
    users: rows.flatMap((row) => {
      const user = byId.get(row.id);
      return user ? [serializeUserCard(user)] : [];
    }),
  };
}

/** Everything a profile shows about connections, in one call. */
export async function profileConnections(viewerId: string, targetId: string) {
  const [state, count, mutual] = await Promise.all([
    connectionStateBetween(viewerId, targetId),
    connectionCount(targetId),
    mutualConnections(viewerId, targetId, MUTUAL_PREVIEW),
  ]);
  return {
    connection: state,
    connectionCount: count,
    mutualConnections: { count: mutual.count, preview: mutual.users },
  };
}

/** Requests waiting for the caller's answer, newest first (Activity). */
export async function listIncomingRequests(userId: string) {
  const rows = await prisma.connection.findMany({
    where: { receiverId: userId, status: ConnectionStatus.PENDING, requester: { isActive: true } },
    include: { requester: { include: { university: true, department: true, branch: true } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 50,
  });
  return rows.map((row) => ({
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    requester: serializeUserCard(row.requester),
  }));
}

export async function connectionSummary(userId: string) {
  const [count, incoming] = await Promise.all([
    connectionCount(userId),
    prisma.connection.count({ where: { receiverId: userId, status: ConnectionStatus.PENDING } }),
  ]);
  return { connectionCount: count, pendingIncoming: incoming };
}

// ------------------------------------------------------------------------------ writes

/**
 * One Activity row per (recipient, type, connection); asking again after a reset refreshes it
 * (unread again, moved to the top) instead of being dropped by the unique key.
 */
async function notifyConnection(
  tx: Prisma.TransactionClient,
  input: { recipientId: string; actorId: string; type: NotificationType; connectionId: string },
) {
  await tx.$executeRaw`
    INSERT INTO "notifications" ("id", "recipientId", "actorId", "type", "connectionId", "createdAt")
    VALUES (gen_random_uuid(), ${input.recipientId}::uuid, ${input.actorId}::uuid,
            ${input.type}::"NotificationType", ${input.connectionId}::uuid, CURRENT_TIMESTAMP)
    ON CONFLICT ("recipientId", "type", "connectionId")
    DO UPDATE SET "actorId" = EXCLUDED."actorId", "createdAt" = EXCLUDED."createdAt", "readAt" = NULL`;
}

/** Both members' screens (profiles, Activity, counts) depend on the pair's state. */
function announce(row: Pick<Connection, "requesterId" | "receiverId">, notified?: { userId: string; type: NotificationType }) {
  publish([row.requesterId], { type: "connection.updated", userId: row.receiverId });
  publish([row.receiverId], { type: "connection.updated", userId: row.requesterId });
  if (notified) {
    publish([notified.userId], { type: "notification.created", notificationType: notified.type, postId: null });
  }
}

export type ConnectOutcome = "request_sent" | "request_pending" | "connected" | "already_connected";

async function assertConnectable(viewer: { id: string; verificationStatus: VerificationStatus }, targetId: string) {
  if (viewer.id === targetId) throw ApiError.badRequest("You cannot connect with yourself");
  if (!isVerified(viewer.verificationStatus)) {
    throw ApiError.forbidden("Verify a university email address to connect with people");
  }
  const target = await prisma.user.findUnique({
    where: { id: targetId },
    select: { isActive: true, verificationStatus: true, profileCompletedAt: true },
  });
  if (!target || !target.isActive || target.verificationStatus === VerificationStatus.PENDING_OTP) {
    throw ApiError.notFound("User not found");
  }
  if (!isVerified(target.verificationStatus)) {
    throw ApiError.forbidden("This person has not verified a university email yet");
  }
}

/**
 * Connect. Never creates a duplicate - every branch lands on the pair's one row:
 *
 *   no row / old rejection over       -> a new PENDING request (receiver notified)
 *   caller already asked              -> request_pending (nothing changes)
 *   the other person asked first      -> accepted on the spot ("connected")
 *   already connected                 -> already_connected
 *   caller was rejected < 72 h ago    -> 409, neutral wording, retryAfter in details
 *
 * The unique pair key makes two simultaneous taps (or both people tapping at once) safe; the
 * loser of that race re-reads the row and falls into one of the branches above.
 */
export async function sendConnectionRequest(
  viewer: { id: string; verificationStatus: VerificationStatus },
  targetId: string,
): Promise<{ outcome: ConnectOutcome; connection: ConnectionState }> {
  await assertConnectable(viewer, targetId);
  const pairKey = pairKeyFor(viewer.id, targetId);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const existing = await prisma.connection.findUnique({ where: { pairKey } });

    if (!existing) {
      try {
        const created = await prisma.$transaction(async (tx) => {
          const row = await tx.connection.create({
            data: { requesterId: viewer.id, receiverId: targetId, pairKey },
          });
          await notifyConnection(tx, {
            recipientId: targetId,
            actorId: viewer.id,
            type: NotificationType.CONNECTION_REQUEST,
            connectionId: row.id,
          });
          return row;
        }, TX_OPTIONS);
        announce(created, { userId: targetId, type: NotificationType.CONNECTION_REQUEST });
        return { outcome: "request_sent", connection: stateFor(created, viewer.id, targetId) };
      } catch (error) {
        if (isUniqueViolation(error)) continue; // lost the race - re-evaluate
        throw error;
      }
    }

    if (existing.status === ConnectionStatus.ACCEPTED) {
      return { outcome: "already_connected", connection: stateFor(existing, viewer.id, targetId) };
    }

    if (existing.status === ConnectionStatus.PENDING) {
      if (existing.requesterId === viewer.id) {
        return { outcome: "request_pending", connection: stateFor(existing, viewer.id, targetId) };
      }
      // They asked first: tapping Connect answers it.
      const accepted = await acceptPending(existing.id, viewer.id);
      if (!accepted) continue; // cancelled or answered meanwhile
      return { outcome: "connected", connection: stateFor(accepted, viewer.id, targetId) };
    }

    // REJECTED.
    if (inCooldown(existing, viewer.id)) {
      throw ApiError.conflict("You can't send this person a connection request right now. Try again later.", {
        reason: "cooldown",
        retryAfter: existing.cooldownUntil!.toISOString(),
      });
    }

    // Cooldown over, or the caller is the one who declined: the pair starts over with the
    // caller as requester. Compare-and-set on updatedAt so a concurrent reset is not overwritten.
    const reset = await prisma.$transaction(async (tx) => {
      const claimed = await tx.connection.updateMany({
        where: { id: existing.id, status: ConnectionStatus.REJECTED, updatedAt: existing.updatedAt },
        data: {
          requesterId: viewer.id,
          receiverId: targetId,
          status: ConnectionStatus.PENDING,
          respondedAt: null,
          cooldownUntil: null,
          createdAt: new Date(),
        },
      });
      if (claimed.count === 0) return null;
      // The old request's Activity row belonged to the other direction; start clean.
      await tx.notification.deleteMany({ where: { connectionId: existing.id } });
      await notifyConnection(tx, {
        recipientId: targetId,
        actorId: viewer.id,
        type: NotificationType.CONNECTION_REQUEST,
        connectionId: existing.id,
      });
      return tx.connection.findUniqueOrThrow({ where: { id: existing.id } });
    }, TX_OPTIONS);
    if (!reset) continue;
    announce(reset, { userId: targetId, type: NotificationType.CONNECTION_REQUEST });
    return { outcome: "request_sent", connection: stateFor(reset, viewer.id, targetId) };
  }

  throw ApiError.conflict("That connection changed while the request was being sent. Try again.");
}

/**
 * PENDING -> ACCEPTED, conditional on the row still being pending and addressed to `receiverId`,
 * so a double tap or two devices accepting at once accept exactly once. Null if it was not pending.
 */
async function acceptPending(connectionId: string, receiverId: string): Promise<Connection | null> {
  const accepted = await prisma.$transaction(async (tx) => {
    const claimed = await tx.connection.updateMany({
      where: { id: connectionId, receiverId, status: ConnectionStatus.PENDING },
      data: { status: ConnectionStatus.ACCEPTED, respondedAt: new Date() },
    });
    if (claimed.count === 0) return null;
    const row = await tx.connection.findUniqueOrThrow({ where: { id: connectionId } });
    await notifyConnection(tx, {
      recipientId: row.requesterId,
      actorId: receiverId,
      type: NotificationType.CONNECTION_ACCEPTED,
      connectionId,
    });
    // The request's own Activity row has been answered.
    await tx.notification.updateMany({
      where: { connectionId, recipientId: receiverId, type: NotificationType.CONNECTION_REQUEST, readAt: null },
      data: { readAt: new Date() },
    });
    return row;
  }, TX_OPTIONS);
  if (accepted) {
    announce(accepted, { userId: accepted.requesterId, type: NotificationType.CONNECTION_ACCEPTED });
    logger.info("Connection accepted", { connectionId });
  }
  return accepted;
}

/** Loads a pending request the caller may answer. Anyone but its receiver gets a 404. */
async function requireIncoming(connectionId: string, userId: string) {
  const row = await prisma.connection.findUnique({ where: { id: connectionId } });
  if (!row || row.receiverId !== userId) throw ApiError.notFound("Connection request not found");
  if (row.status !== ConnectionStatus.PENDING) throw ApiError.conflict("This request was already answered");
  return row;
}

export async function acceptConnectionRequest(connectionId: string, viewerId: string) {
  const row = await requireIncoming(connectionId, viewerId);
  const accepted = await acceptPending(row.id, viewerId);
  if (!accepted) throw ApiError.conflict("This request was already answered");
  return { connection: stateFor(accepted, viewerId, row.requesterId) };
}

/**
 * Rejecting starts the requester's 72-hour cooldown. The requester is not notified, and their
 * Connect button only turns neutral ("unavailable") - nothing says they were turned down.
 */
export async function rejectConnectionRequest(connectionId: string, viewerId: string) {
  const row = await requireIncoming(connectionId, viewerId);
  const now = new Date();
  const rejected = await prisma.$transaction(async (tx) => {
    const claimed = await tx.connection.updateMany({
      where: { id: row.id, receiverId: viewerId, status: ConnectionStatus.PENDING },
      data: {
        status: ConnectionStatus.REJECTED,
        respondedAt: now,
        cooldownUntil: new Date(now.getTime() + CONNECTION_COOLDOWN_MS),
      },
    });
    if (claimed.count === 0) return false;
    await tx.notification.updateMany({
      where: { connectionId: row.id, recipientId: viewerId, readAt: null },
      data: { readAt: now },
    });
    return true;
  }, TX_OPTIONS);
  if (!rejected) throw ApiError.conflict("This request was already answered");
  announce(row);
  return { connection: stateFor({ ...row, status: ConnectionStatus.REJECTED }, viewerId, row.requesterId) };
}

/**
 * DELETE: the requester cancels a pending request, or either member removes a connection. The
 * row goes (and its notifications with it, by cascade); the pair can start over at any time.
 * A request addressed to the caller is answered with Reject, not deleted.
 */
export async function deleteConnection(connectionId: string, viewerId: string) {
  const row = await prisma.connection.findUnique({ where: { id: connectionId } });
  if (!row || (row.requesterId !== viewerId && row.receiverId !== viewerId)) {
    throw ApiError.notFound("Connection not found");
  }

  const allowed =
    row.status === ConnectionStatus.ACCEPTED ||
    (row.status === ConnectionStatus.PENDING && row.requesterId === viewerId);
  if (!allowed) {
    throw row.status === ConnectionStatus.PENDING
      ? ApiError.conflict("Answer this request with Accept or Reject")
      : ApiError.notFound("Connection not found");
  }

  const removed = await prisma.connection.deleteMany({
    where: { id: row.id, status: row.status, ...(row.status === ConnectionStatus.PENDING ? { requesterId: viewerId } : {}) },
  });
  if (removed.count === 0) throw ApiError.conflict("This connection changed. Refresh and try again.");

  announce(row);
  return { connection: { status: "none" } as ConnectionState };
}

