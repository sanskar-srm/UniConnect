import { prisma } from "../db/prisma";
import { decodeCursor, encodeCursor } from "../lib/cursor";
import { serializeNotification } from "../lib/serializers";
import { NotificationType } from "../generated/prisma/enums";
import type { Prisma } from "../generated/prisma/client";
import type { Page } from "./post.service";

/** What clients from before connections (6 Oct 2026) understand. Every row of these has a post. */
const LEGACY_TYPES: NotificationType[] = [
  NotificationType.ANNOUNCEMENT,
  NotificationType.JOIN_REQUEST,
  NotificationType.JOIN_ACCEPTED,
];

/**
 * "legacy": an installed build from before connections - only the types it can render (a row
 * without a post would crash it). "all": every type, including connection rows (no post) and
 * the "your post was removed" row, which outlives its post.
 */
export type NotificationScope = "legacy" | "all";

function visibleRows(recipientId: string, scope: NotificationScope): Prisma.NotificationWhereInput {
  if (scope === "legacy") {
    return { recipientId, type: { in: LEGACY_TYPES }, post: { is: { isDeleted: false } } };
  }
  return {
    recipientId,
    OR: [
      { postId: null },
      { post: { is: { isDeleted: false } } },
      // Rows for deleted posts are hidden - except the one saying it was removed automatically.
      { type: NotificationType.POST_EXPIRED },
    ],
  };
}

/**
 * The Activity tab. Notifications are written server-side when their event happens (an
 * announcement writes one row per recipient in the same transaction as the post), so every
 * device sees the same list. Rows for deleted posts are hidden rather than deleted.
 */
export async function listNotifications(query: {
  recipientId: string;
  scope: NotificationScope;
  limit: number;
  cursor?: string | undefined;
}): Promise<Page<ReturnType<typeof serializeNotification>>> {
  const cursor = query.cursor ? decodeCursor(query.cursor) : null;

  const rows = await prisma.notification.findMany({
    where: {
      AND: [
        visibleRows(query.recipientId, query.scope),
        cursor
          ? {
              OR: [
                { createdAt: { lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, id: { lt: cursor.id } },
              ],
            }
          : {},
      ],
    },
    include: {
      actor: { include: { department: true } },
      post: { include: { audienceDepartment: true } },
      connection: { select: { id: true, status: true } },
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

export async function unreadNotificationCount(recipientId: string, scope: NotificationScope): Promise<number> {
  return prisma.notification.count({ where: { AND: [visibleRows(recipientId, scope), { readAt: null }] } });
}

/** Marks everything read. Only ever the caller's own rows - the recipient comes from the token. */
export async function markAllNotificationsRead(recipientId: string): Promise<number> {
  const result = await prisma.notification.updateMany({
    where: { recipientId, readAt: null },
    data: { readAt: new Date() },
  });
  return result.count;
}
