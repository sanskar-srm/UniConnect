import { env } from "../config/env";
import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { logger } from "../lib/logger";
import { onPublish, type RealtimeEvent } from "../realtime/hub";
import { NotificationType, PostType, PushPlatform } from "../generated/prisma/enums";
import type { NotificationPreference } from "../generated/prisma/client";

/**
 * Push notifications through Expo's push service (which relays to FCM on Android and APNs on
 * iOS - their credentials live in EAS, never here). Nothing in the codebase sends a push
 * directly: every push is derived from a realtime event the services already publish after
 * their write commits (realtime/hub.ts -> onPublish), so a push can never describe something
 * that did not happen, and the Activity rows stay the source of truth.
 *
 * Content is deliberately minimal - push text passes through Expo, Google and Apple and shows on
 * lock screens - so it never carries message text, emails or a confession's author.
 */

/** The categories a user can switch off in Settings -> Notifications (notification_preferences). */
export const PUSH_CATEGORIES = [
  "messages",
  "announcements",
  "connections",
  "likes",
  "comments",
  "teams",
  "postReminders",
] as const;
export type PushCategory = (typeof PUSH_CATEGORIES)[number];

/** Android channel ids; the app creates the same channels (lib/push.ts). */
const CHANNEL_BY_CATEGORY: Record<PushCategory | "test", string> = {
  messages: "messages",
  announcements: "announcements",
  connections: "activity",
  likes: "activity",
  comments: "activity",
  teams: "activity",
  postReminders: "activity",
  test: "activity",
};

const CATEGORY_BY_NOTIFICATION: Record<NotificationType, PushCategory> = {
  [NotificationType.ANNOUNCEMENT]: "announcements",
  [NotificationType.JOIN_REQUEST]: "teams",
  [NotificationType.JOIN_ACCEPTED]: "teams",
  [NotificationType.TEAM_FULL]: "teams",
  [NotificationType.CONNECTION_REQUEST]: "connections",
  [NotificationType.CONNECTION_ACCEPTED]: "connections",
  [NotificationType.POST_LIKED]: "likes",
  [NotificationType.POST_EXPIRING]: "postReminders",
  [NotificationType.POST_EXPIRED]: "postReminders",
  [NotificationType.POST_COMMENTED]: "comments",
  [NotificationType.DISCUSSION_REPLY]: "comments",
  [NotificationType.POST_UPRANKED]: "likes",
  [NotificationType.POLL_VOTED]: "likes",
  [NotificationType.MEETUP_JOINED]: "teams",
  [NotificationType.JOIN_DECLINED]: "teams",
  [NotificationType.TEAM_MEMBER_LEFT]: "teams",
  [NotificationType.POST_REMOVED]: "postReminders",
};

/** What the app needs to open the right screen on tap (see the app's lib/push.ts). */
export type PushData =
  | { kind: "conversation"; conversationId: string }
  | { kind: "message-requests" }
  | { kind: "post"; postId: string }
  | { kind: "activity" }
  | { kind: "test" };

export interface PushMessage {
  title: string;
  body: string;
  data: PushData;
}

const EXPO_TOKEN_PATTERN = /^(ExponentPushToken|ExpoPushToken)\[[^\]]{10,200}\]$/;
const EXPO_BATCH_LIMIT = 100;

// ------------------------------------------------------------------------------- tokens

/** A stored token is re-stamped at most this often, so `lastSeenAt` stays meaningful without
 *  turning every registration into a write. */
const LAST_SEEN_REFRESH_MS = 24 * 60 * 60 * 1000;

const ALL_CATEGORIES_OFF = Object.fromEntries(PUSH_CATEGORIES.map((key) => [key, false])) as Record<PushCategory, boolean>;
const ALL_CATEGORIES_ON = Object.fromEntries(PUSH_CATEGORIES.map((key) => [key, true])) as Record<PushCategory, boolean>;

/**
 * Idempotent upsert keyed by the token (one device, one owner). The same token for the same
 * account with nothing changed is a read and no write; signing in as someone else on this phone
 * moves the token, so the previous account stops receiving pushes here. `previousToken` (the
 * token before a rotation) is removed in the same call so a device never holds two rows.
 */
export async function registerPushToken(
  userId: string,
  input: {
    token: string;
    platform: PushPlatform;
    appVersion?: string | undefined;
    previousToken?: string | undefined;
    notificationsEnabled?: boolean | undefined;
  },
): Promise<{ changed: boolean }> {
  if (!EXPO_TOKEN_PATTERN.test(input.token)) {
    throw ApiError.badRequest("Not an Expo push token");
  }
  const appVersion = input.appVersion ?? null;

  if (input.notificationsEnabled !== undefined) {
    await updatePreferences(userId, input.notificationsEnabled ? ALL_CATEGORIES_ON : ALL_CATEGORIES_OFF);
  }
  if (input.previousToken && input.previousToken !== input.token) {
    await prisma.pushToken.deleteMany({ where: { userId, token: input.previousToken } });
  }

  const existing = await prisma.pushToken.findUnique({ where: { token: input.token } });
  if (
    existing &&
    existing.userId === userId &&
    existing.platform === input.platform &&
    existing.appVersion === appVersion &&
    Date.now() - existing.lastSeenAt.getTime() < LAST_SEEN_REFRESH_MS
  ) {
    return { changed: false };
  }

  await prisma.pushToken.upsert({
    where: { token: input.token },
    create: { userId, token: input.token, platform: input.platform, appVersion },
    update: { userId, platform: input.platform, appVersion, lastSeenAt: new Date() },
  });
  return { changed: true };
}

/** Sign-out on this device. Only the caller's own token can be removed. */
export async function removePushToken(userId: string, token: string): Promise<void> {
  await prisma.pushToken.deleteMany({ where: { userId, token } });
}

export async function removeAllPushTokens(userId: string): Promise<number> {
  const { count } = await prisma.pushToken.deleteMany({ where: { userId } });
  return count;
}

// -------------------------------------------------------------------------- preferences

export function serializePreferences(row: NotificationPreference | null) {
  return {
    messages: row?.messages ?? true,
    announcements: row?.announcements ?? true,
    connections: row?.connections ?? true,
    likes: row?.likes ?? true,
    comments: row?.comments ?? true,
    teams: row?.teams ?? true,
    postReminders: row?.postReminders ?? true,
  };
}

export async function getPreferences(userId: string) {
  return serializePreferences(await prisma.notificationPreference.findUnique({ where: { userId } }));
}

export async function updatePreferences(userId: string, changes: Partial<Record<PushCategory, boolean>>) {
  const row = await prisma.notificationPreference.upsert({
    where: { userId },
    create: { userId, ...changes },
    update: changes,
  });
  return serializePreferences(row);
}

// ------------------------------------------------------------------------------ sending

interface ExpoTicket {
  status: "ok" | "error";
  id?: string;
  message?: string;
  details?: { error?: string };
}

async function postToExpo(messages: object[]): Promise<ExpoTicket[]> {
  const response = await fetch(env.EXPO_PUSH_API_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Accept-Encoding": "gzip, deflate",
      "Content-Type": "application/json",
      ...(env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` } : {}),
    },
    body: JSON.stringify(messages),
    signal: AbortSignal.timeout(15_000),
  });
  const payload = (await response.json().catch(() => ({}))) as { data?: ExpoTicket[]; errors?: unknown };
  if (!response.ok) {
    throw new Error(`Expo push API ${response.status}: ${JSON.stringify(payload.errors ?? payload).slice(0, 300)}`);
  }
  return payload.data ?? [];
}

/**
 * Send one message to every device of the given users who have `category` switched on. Best
 * effort: failures are logged, never thrown. Tokens Expo reports as DeviceNotRegistered (app
 * uninstalled, permission revoked) are deleted.
 */
export async function sendPush(
  userIds: string[],
  category: PushCategory | "test",
  message: PushMessage,
): Promise<{ sent: number }> {
  if (!env.PUSH_NOTIFICATIONS_ENABLED || userIds.length === 0) return { sent: 0 };

  try {
    const tokens = await prisma.pushToken.findMany({
      where: {
        userId: { in: userIds },
        user: { isActive: true },
        // No preference row = everything on; "test" ignores preferences (the user asked for it).
        ...(category === "test"
          ? {}
          : {
              OR: [
                { user: { notificationPreference: null } },
                { user: { notificationPreference: { [category]: true } } },
              ],
            }),
      },
      select: { token: true },
    });
    if (tokens.length === 0) return { sent: 0 };

    let sent = 0;
    const dead: string[] = [];
    for (let i = 0; i < tokens.length; i += EXPO_BATCH_LIMIT) {
      const batch = tokens.slice(i, i + EXPO_BATCH_LIMIT);
      const tickets = await postToExpo(
        batch.map(({ token }) => ({
          to: token,
          title: message.title,
          body: message.body,
          data: message.data,
          sound: "default",
          priority: "high",
          channelId: CHANNEL_BY_CATEGORY[category],
        })),
      );
      tickets.forEach((ticket, index) => {
        if (ticket.status === "ok") sent += 1;
        else if (ticket.details?.error === "DeviceNotRegistered") dead.push(batch[index]!.token);
        else logger.warn("Expo push ticket error", { message: ticket.message, error: ticket.details?.error });
      });
    }
    if (dead.length > 0) await prisma.pushToken.deleteMany({ where: { token: { in: dead } } });
    return { sent };
  } catch (error) {
    logger.warn("Push send failed", { category, error: (error as Error).message });
    return { sent: 0 };
  }
}

/** Settings -> Notifications -> "Send a test notification". */
export async function sendTestPush(userId: string): Promise<{ devices: number; sent: number }> {
  if (!env.PUSH_NOTIFICATIONS_ENABLED) {
    throw ApiError.notImplemented("Push notifications are switched off on this server");
  }
  const devices = await prisma.pushToken.count({ where: { userId } });
  if (devices === 0) {
    throw ApiError.conflict("This account has no device registered for notifications yet", {
      reason: "no_device",
    });
  }
  const { sent } = await sendPush([userId], "test", {
    title: "UniConnect",
    body: "Test notification - notifications are working on this device.",
    data: { kind: "test" },
  });
  return { devices, sent };
}

// ----------------------------------------------------------------- events -> push messages

function postLabel(post: { title: string | null; content: string; type: PostType } | null): string {
  if (!post) return "your post";
  const text = (post.title ?? post.content).replace(/\s+/g, " ").trim();
  if (!text || post.type === PostType.CONFESSION) return "your post";
  return `"${text.length > 60 ? `${text.slice(0, 57)}...` : text}"`;
}

function shortName(user: { fullName: string } | null | undefined): string {
  return user?.fullName ?? "Someone";
}

async function notificationMessage(
  recipientId: string,
  type: NotificationType,
  postId: string | null,
): Promise<PushMessage | null> {
  const row = await prisma.notification.findFirst({
    where: { recipientId, type, ...(postId ? { postId } : { postId: null }) },
    orderBy: { createdAt: "desc" },
    include: { actor: true, post: true },
  });
  if (!row) return null;
  // Rows about a confession never name the other person (actor is null there).
  const actor = row.actor ? row.actor.fullName : "Someone";
  const what = postLabel(row.post);
  const isQuiz = row.post?.type === PostType.QUIZ;
  const toPost: PushData = postId ? { kind: "post", postId } : { kind: "activity" };

  switch (type) {
    case NotificationType.JOIN_REQUEST:
      return { title: "New join request", body: `${actor} asked to join ${what}`, data: toPost };
    case NotificationType.JOIN_ACCEPTED:
      return { title: "You're in", body: `${actor} accepted your request to join ${what}`, data: toPost };
    case NotificationType.TEAM_FULL:
      return { title: "Your team is full", body: `${what} has no places left`, data: toPost };
    case NotificationType.CONNECTION_REQUEST:
      return { title: "Connection request", body: `${actor} wants to connect`, data: { kind: "activity" } };
    case NotificationType.CONNECTION_ACCEPTED:
      return { title: "New connection", body: `${actor} accepted your connection request`, data: { kind: "activity" } };
    case NotificationType.POST_LIKED:
      return { title: "New like", body: `${actor} liked ${what}`, data: toPost };
    case NotificationType.POST_EXPIRING:
      return { title: "Post ending soon", body: `${what} will be removed automatically soon`, data: toPost };
    case NotificationType.POST_EXPIRED:
      return { title: "Post removed", body: `${what} was removed automatically`, data: { kind: "activity" } };
    case NotificationType.POST_COMMENTED:
      return { title: "New comment", body: `${actor} commented on ${what}`, data: toPost };
    case NotificationType.DISCUSSION_REPLY:
      return { title: "New reply", body: `${actor} also commented on a post you commented on`, data: toPost };
    case NotificationType.POST_UPRANKED:
      return { title: "Up-ranked", body: `${actor} up-ranked ${what}`, data: toPost };
    case NotificationType.POLL_VOTED:
      return isQuiz
        ? { title: "Quiz answered", body: `${actor} answered ${what}`, data: toPost }
        : { title: "New vote", body: `${actor} voted on ${what}`, data: toPost };
    case NotificationType.MEETUP_JOINED:
      return { title: "Someone's in", body: `${actor} is in for ${what}`, data: toPost };
    case NotificationType.JOIN_DECLINED:
      return { title: "Join request declined", body: `Your request to join ${what === "your post" ? "the team" : what} was declined`, data: toPost };
    case NotificationType.TEAM_MEMBER_LEFT:
      return { title: "A member left", body: `${actor} left ${what} - a place is open again`, data: toPost };
    case NotificationType.POST_REMOVED:
      return { title: "Post removed", body: `${what} was removed by an admin`, data: toPost };
    default:
      return null;
  }
}

async function handleNotificationCreated(
  recipients: string[],
  type: NotificationType,
  postId: string | null,
): Promise<void> {
  const category = CATEGORY_BY_NOTIFICATION[type];

  if (type === NotificationType.ANNOUNCEMENT && postId) {
    // Fanned out to a whole university or department: one message for everyone.
    const post = await prisma.post.findUnique({ where: { id: postId }, include: { author: true } });
    if (!post) return;
    const title = post.title?.trim() || "New announcement";
    await sendPush(recipients, category, {
      title: `Announcement from ${shortName(post.author)}`,
      body: title.length > 120 ? `${title.slice(0, 117)}...` : title,
      data: { kind: "post", postId },
    });
    return;
  }

  for (const recipientId of recipients) {
    const message = await notificationMessage(recipientId, type, postId);
    if (message) await sendPush([recipientId], category, message);
  }
}

async function handleMessageCreated(
  recipients: string[],
  event: Extract<RealtimeEvent, { type: "message.created" }>,
): Promise<void> {
  const others = recipients.filter((id) => id !== event.message.sender.id);
  if (others.length === 0) return;
  const conversation = await prisma.conversation.findUnique({
    where: { id: event.conversationId },
    select: { type: true, name: true },
  });
  if (!conversation) return;
  const sender = shortName(event.message.sender);
  const isGroup = conversation.type === "GROUP";
  // Never the message text: it would pass through Expo / Google / Apple and sit on a lock screen.
  await sendPush(others, "messages", {
    title: isGroup ? conversation.name ?? "Group chat" : sender,
    body: isGroup ? `${sender} sent a message` : "Sent you a message",
    data: { kind: "conversation", conversationId: event.conversationId },
  });
}

/** The receiver accepted a message request: tell the sender, and open the new chat on tap. */
async function handleRequestAccepted(event: Extract<RealtimeEvent, { type: "request.updated" }>): Promise<void> {
  if (event.status !== "ACCEPTED" || !event.conversationId) return;
  const request = await prisma.messageRequest.findUnique({
    where: { id: event.requestId },
    include: { receiver: { select: { fullName: true } } },
  });
  if (!request) return;
  await sendPush([request.senderId], "messages", {
    title: "Message request accepted",
    body: `${request.receiver.fullName} accepted your message request`,
    data: { kind: "conversation", conversationId: event.conversationId },
  });
}

/** Someone created a group with you in it, or added you to theirs. */
async function handleAddedToGroup(
  recipients: string[],
  event: Extract<RealtimeEvent, { type: "conversation.added" }>,
): Promise<void> {
  const [conversation, adder] = await Promise.all([
    prisma.conversation.findUnique({ where: { id: event.conversationId }, select: { name: true } }),
    prisma.user.findUnique({ where: { id: event.addedById }, select: { fullName: true } }),
  ]);
  if (!conversation) return;
  await sendPush(
    recipients.filter((id) => id !== event.addedById),
    "messages",
    {
      title: conversation.name ?? "New group",
      body: `${shortName(adder)} added you to the group`,
      data: { kind: "conversation", conversationId: event.conversationId },
    },
  );
}

async function dispatch(recipients: string[], event: RealtimeEvent): Promise<void> {
  switch (event.type) {
    case "notification.created":
      await handleNotificationCreated(recipients, event.notificationType, event.postId);
      return;
    case "message.created":
      await handleMessageCreated(recipients, event);
      return;
    case "request.created":
      await sendPush(recipients, "messages", {
        title: "New message request",
        body: `${shortName(event.request.sender)} wants to message you`,
        data: { kind: "message-requests" },
      });
      return;
    case "request.updated":
      await handleRequestAccepted(event);
      return;
    case "conversation.added":
      await handleAddedToGroup(recipients, event);
      return;
    default:
      return;
  }
}

/** Subscribe the push sender to realtime events. Returns the unsubscribe function. */
export function startPushDispatch(): () => void {
  return onPublish((recipients, event) => {
    void dispatch(recipients, event).catch((error: unknown) => {
      logger.warn("Push dispatch failed", { event: event.type, error: (error as Error).message });
    });
  });
}
