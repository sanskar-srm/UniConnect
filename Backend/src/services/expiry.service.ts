import { prisma } from "../db/prisma";
import { destroyImage } from "../lib/cloudinary";
import { logger } from "../lib/logger";
import { publish } from "../realtime/hub";
import { NotificationType } from "../generated/prisma/enums";

/**
 * Posts that remove themselves:
 *
 *   meetup with a start time    warn at the start ("Event has started"), remove 30 min later
 *   poll / quiz with expiresAt  warn when voting closes (final results), remove 1 h later
 *   full team / hackathon       TEAM_FULL when the last place goes (post.service.ts), warn
 *                               10 min before removal, remove 1 h after filling - unless a
 *                               member leaves first, which clears the schedule (DB trigger)
 *
 * Every schedule lives on the post row (autoDeleteWarnAt / autoDeleteAt), so nothing is held in
 * memory: a restart simply catches up on the next sweep. Each step *claims* its rows with a
 * conditional UPDATE over `FOR UPDATE SKIP LOCKED`, and the claim and its notification commit
 * together - so a step runs exactly once per post even with several API instances sweeping at
 * the same time, and a crash mid-step leaves nothing half done. Removal is the same soft delete
 * an author's delete does; the author gets a POST_EXPIRED row that outlives the post.
 */

/** Room for a remote pooler's latency (the default interactive-transaction budget is 5 s). */
const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

/** Rows handled per step per sweep; a backlog drains over the following sweeps. */
const BATCH = 200;

interface Claimed {
  id: string;
  authorId: string;
  imagePublicId: string | null;
}

/** Warn authors whose post's warning time has come (and whose removal is still ahead). */
async function warnDue(): Promise<Claimed[]> {
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.$queryRaw<Claimed[]>`
      WITH due AS (
        SELECT "id" FROM "posts"
         WHERE NOT "isDeleted"
           AND "removedByAdminAt" IS NULL
           AND "autoDeleteWarnedAt" IS NULL
           AND "autoDeleteWarnAt" <= now()
           AND "autoDeleteAt" > now()
         ORDER BY "autoDeleteWarnAt"
         LIMIT ${BATCH}
         FOR UPDATE SKIP LOCKED
      )
      UPDATE "posts" p
         SET "autoDeleteWarnedAt" = now()
        FROM due
       WHERE p."id" = due."id"
      RETURNING p."id", p."authorId", p."imagePublicId"`;

    if (claimed.length > 0) {
      // One row per post; a team that fills again later re-arms its warning, which refreshes it.
      await tx.$executeRaw`
        INSERT INTO "notifications" ("id", "recipientId", "actorId", "type", "postId", "createdAt")
        SELECT gen_random_uuid(), p."authorId", NULL, ${NotificationType.POST_EXPIRING}::"NotificationType", p."id", CURRENT_TIMESTAMP
          FROM "posts" p
         WHERE p."id" = ANY(${claimed.map((row) => row.id)}::uuid[])
        ON CONFLICT ("recipientId", "type", "postId")
        DO UPDATE SET "createdAt" = EXCLUDED."createdAt", "readAt" = NULL`;
    }
    return claimed;
  }, TX_OPTIONS);
}

/** Remove posts whose time is up, and tell their authors. */
async function removeDue(): Promise<Claimed[]> {
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.$queryRaw<Claimed[]>`
      WITH due AS (
        SELECT "id" FROM "posts"
         WHERE NOT "isDeleted"
           AND "autoDeleteAt" <= now()
         ORDER BY "autoDeleteAt"
         LIMIT ${BATCH}
         FOR UPDATE SKIP LOCKED
      )
      UPDATE "posts" p
         SET "isDeleted" = true,
             "autoDeletedAt" = now(),
             "updatedAt" = now()
        FROM due
       WHERE p."id" = due."id"
      RETURNING p."id", p."authorId", p."imagePublicId"`;

    if (claimed.length > 0) {
      await tx.$executeRaw`
        INSERT INTO "notifications" ("id", "recipientId", "actorId", "type", "postId", "createdAt")
        SELECT gen_random_uuid(), p."authorId", NULL, ${NotificationType.POST_EXPIRED}::"NotificationType", p."id", CURRENT_TIMESTAMP
          FROM "posts" p
         WHERE p."id" = ANY(${claimed.map((row) => row.id)}::uuid[])
        ON CONFLICT ("recipientId", "type", "postId") DO NOTHING`;
    }
    return claimed;
  }, TX_OPTIONS);
}

/**
 * One pass. A post whose removal is already due (say the server was down past it) is removed
 * without a pointless warning: warnDue only takes posts whose removal is still ahead.
 */
export async function sweepExpiredPosts(): Promise<{ warned: number; removed: number }> {
  const removed = await removeDue();
  const warned = await warnDue();

  for (const post of warned) {
    publish([post.authorId], { type: "notification.created", notificationType: NotificationType.POST_EXPIRING, postId: post.id });
  }
  for (const post of removed) {
    publish([post.authorId], { type: "notification.created", notificationType: NotificationType.POST_EXPIRED, postId: post.id });
    // Same as an author's delete: a removed photo should not stay online. Best effort.
    if (post.imagePublicId) void destroyImage(post.imagePublicId);
  }

  if (warned.length > 0 || removed.length > 0) {
    logger.info("Expiry sweep", { warned: warned.length, removed: removed.length });
  }
  return { warned: warned.length, removed: removed.length };
}

/**
 * Runs the sweeper every `intervalMs` (and once right away, to catch up after a restart). Runs
 * never overlap; a failed run is logged and retried on the next tick. Returns a stop function.
 */
export function startExpirySweeper(intervalMs: number): () => void {
  if (intervalMs <= 0) {
    logger.info("Expiry sweeper disabled on this instance");
    return () => undefined;
  }

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await sweepExpiredPosts();
    } catch (error) {
      logger.error("Expiry sweep failed", { error: (error as Error).message });
    } finally {
      running = false;
    }
  };

  const timer = setInterval(() => void tick(), intervalMs);
  timer.unref();
  void tick();
  return () => clearInterval(timer);
}
