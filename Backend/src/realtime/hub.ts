import { WebSocket } from "ws";
import type { serializeMessage, serializeMessageRequest } from "../lib/serializers";
import type { MessageRequestStatus, NotificationType, PostSection } from "../generated/prisma/enums";

/**
 * Everything the server pushes to clients. Events carry just enough for the client to
 * patch its cache (a new message) or to know which query to refetch (everything else) -
 * the REST endpoints stay the source of truth.
 */
export type RealtimeEvent =
  | {
      type: "message.created";
      conversationId: string;
      message: ReturnType<typeof serializeMessage>;
      clientId?: string | undefined;
    }
  | { type: "message.deleted"; conversationId: string; messageId: string }
  | { type: "conversation.updated"; conversationId: string }
  | { type: "conversation.removed"; conversationId: string }
  /** Sent only to people who were just put in a group (by its creator or owner). */
  | { type: "conversation.added"; conversationId: string; addedById: string }
  | { type: "request.created"; request: ReturnType<typeof serializeMessageRequest> }
  | {
      type: "request.updated";
      requestId: string;
      status: MessageRequestStatus;
      conversationId: string | null;
    }
  /** postId is null for notifications about a connection rather than a post. */
  | { type: "notification.created"; notificationType: NotificationType; postId: string | null }
  /** The pair's connection changed (requested, answered, cancelled, removed); userId is the other member. */
  | { type: "connection.updated"; userId: string }
  /**
   * A connection of the recipient just posted. The app pins it at the top of its feed until the
   * next manual refresh. Never sent for confessions (that would unmask their author).
   */
  | { type: "post.created"; postId: string; section: PostSection; authorId: string };

/**
 * Server-side observers of every published event (push notifications). They run after the
 * sockets are written to and must never throw into the publisher - publish() is called after a
 * committed write, so a failure here would surface as an error on a request that succeeded.
 */
type PublishListener = (userIds: string[], event: RealtimeEvent) => void;
const listeners: PublishListener[] = [];

export function onPublish(listener: PublishListener): () => void {
  listeners.push(listener);
  return () => {
    const index = listeners.indexOf(listener);
    if (index >= 0) listeners.splice(index, 1);
  };
}

/** userId -> that user's open sockets (one per signed-in device). */
const socketsByUser = new Map<string, Set<WebSocket>>();

export function registerSocket(userId: string, socket: WebSocket): void {
  let sockets = socketsByUser.get(userId);
  if (!sockets) {
    sockets = new Set();
    socketsByUser.set(userId, sockets);
  }
  sockets.add(socket);
}

export function unregisterSocket(userId: string, socket: WebSocket): void {
  const sockets = socketsByUser.get(userId);
  if (!sockets) return;
  sockets.delete(socket);
  if (sockets.size === 0) socketsByUser.delete(userId);
}

/**
 * Fan an event out to every open socket of the given users. Callers publish only after
 * their database write has committed, so a client that refetches on an event always sees
 * the change. Delivery is best effort: a client that was offline catches up by refetching
 * when it reconnects.
 */
export function publish(userIds: Iterable<string>, event: RealtimeEvent): void {
  const payload = JSON.stringify(event);
  const recipients = [...new Set(userIds)];

  for (const userId of recipients) {
    const sockets = socketsByUser.get(userId);
    if (!sockets) continue;

    for (const socket of sockets) {
      if (socket.readyState === WebSocket.OPEN) socket.send(payload);
    }
  }

  for (const listener of listeners) {
    try {
      listener(recipients, event);
    } catch {
      /* observers are best effort; see onPublish */
    }
  }
}

export function connectedUserCount(): number {
  return socketsByUser.size;
}
