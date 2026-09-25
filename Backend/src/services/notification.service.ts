import { prisma } from "../db/prisma";
import { decodeCursor, encodeCursor } from "../lib/cursor";
import { serializeNotification } from "../lib/serializers";
import type { Page } from "./post.service";

/**
 * The Activity tab. Notifications are written server-side when their event happens (an
 * announcement writes one row per recipient in the same transaction as the post), so every
 * device sees the same list. Rows for deleted posts are hidden rather than deleted.
 */
export async function listNotifications(query: {
  recipientId: string;
  limit: number;
  cursor?: string | undefined;
}): Promise<Page<ReturnType<typeof serializeNotification>>> {
  const cursor = query.cursor ? decodeCursor(query.cursor) : null;

  const rows = await prisma.notification.findMany({
    where: {
      recipientId: query.recipientId,
      post: { isDeleted: false },
      ...(cursor
        ? {
            OR: [
              { createdAt: { lt: cursor.createdAt } },
              { createdAt: cursor.createdAt, id: { lt: cursor.id } },
            ],
          }
        : {}),
    },
    include: {
      actor: { include: { department: true } },
      post: { include: { audienceDepartment: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: query.limit + 1,
  });

  const hasMore = rows.length > query.limit;
  const page = hasMore ? rows.slice(0, query.limit) : rows;
  const last = page[page.length - 1];

  return {
    items: page.map(serializeNotification),
    nextCursor: hasMore && last ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null,
    hasMore,
  };
}

export async function unreadNotificationCount(recipientId: string): Promise<number> {
  return prisma.notification.count({
    where: { recipientId, readAt: null, post: { isDeleted: false } },
  });
}

/** Marks everything read. Only ever the caller's own rows - the recipient comes from the token. */
export async function markAllNotificationsRead(recipientId: string): Promise<number> {
  const result = await prisma.notification.updateMany({
    where: { recipientId, readAt: null },
    data: { readAt: new Date() },
  });
  return result.count;
}
