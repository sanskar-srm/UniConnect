import { z } from "zod";

/**
 * Ids are compared as text when building direct/pair keys, so they are normalised to the
 * lowercase form Postgres emits - an uppercase UUID must not produce a second pair key.
 */
const uuid = z.uuid("Expected a UUID").transform((value) => value.toLowerCase());

export const MAX_GROUP_MEMBERS = 50;

export const userSearchQuerySchema = z.object({
  q: z.string().trim().min(2, "Type at least 2 characters").max(60),
  limit: z.coerce.number().int().min(1).max(25).default(20),
});

export const userIdParamSchema = z.object({ id: uuid });

export const mutualConnectionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const conversationIdParamSchema = z.object({ id: uuid });

export const messageParamSchema = z.object({ id: uuid, messageId: uuid });

export const conversationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(30),
  cursor: z.string().min(1).optional(),
});

export const messagesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(40),
  cursor: z.string().min(1).optional(),
});

export const sendMessageSchema = z.object({
  content: z.string().trim().min(1, "Message cannot be empty").max(4000),
  /** Echoed back (and over the socket) so the sender can reconcile its optimistic bubble. */
  clientId: z.string().trim().min(1).max(64).optional(),
});

export const createGroupSchema = z.object({
  name: z.string().trim().min(1, "Group name is required").max(80),
  memberIds: z
    .array(uuid)
    .min(2, "Pick at least 2 people for a group")
    .max(MAX_GROUP_MEMBERS - 1, `A group can have at most ${MAX_GROUP_MEMBERS} members`),
});

export const addMembersSchema = z.object({
  userIds: z.array(uuid).min(1).max(MAX_GROUP_MEMBERS - 1),
});

export const createMessageRequestSchema = z.object({
  receiverId: uuid,
  message: z.string().trim().min(1, "Write a first message").max(1000),
});

export const messageRequestsQuerySchema = z.object({
  box: z.enum(["incoming", "outgoing"]).default("incoming"),
});

export const requestIdParamSchema = z.object({ id: uuid });

export type UserSearchQuery = z.infer<typeof userSearchQuerySchema>;
export type UserIdParam = z.infer<typeof userIdParamSchema>;
export type MutualConnectionsQuery = z.infer<typeof mutualConnectionsQuerySchema>;
export type ConversationIdParam = z.infer<typeof conversationIdParamSchema>;
export type MessageParam = z.infer<typeof messageParamSchema>;
export type ConversationsQuery = z.infer<typeof conversationsQuerySchema>;
export type MessagesQuery = z.infer<typeof messagesQuerySchema>;
export type SendMessageBody = z.infer<typeof sendMessageSchema>;
export type CreateGroupBody = z.infer<typeof createGroupSchema>;
export type AddMembersBody = z.infer<typeof addMembersSchema>;
export type CreateMessageRequestBody = z.infer<typeof createMessageRequestSchema>;
export type MessageRequestsQuery = z.infer<typeof messageRequestsQuerySchema>;
export type RequestIdParam = z.infer<typeof requestIdParamSchema>;
