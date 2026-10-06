import { Router } from "express";
import { currentUser, requireAuth, requireVerified } from "../middleware/auth";
import {
  messageLimiter,
  messageRequestLimiter,
  searchLimiter,
  writeLimiter,
} from "../middleware/rateLimit";
import { validate, validatedBody, validatedParams, validatedQuery } from "../middleware/validate";
import {
  addMembersSchema,
  conversationIdParamSchema,
  conversationsQuerySchema,
  createGroupSchema,
  createMessageRequestSchema,
  messageRequestsQuerySchema,
  messageParamSchema,
  messagesQuerySchema,
  mutualConnectionsQuerySchema,
  requestIdParamSchema,
  sendMessageSchema,
  userIdParamSchema,
  userSearchQuerySchema,
  type AddMembersBody,
  type ConversationIdParam,
  type ConversationsQuery,
  type CreateGroupBody,
  type CreateMessageRequestBody,
  type MessageRequestsQuery,
  type MessageParam,
  type MessagesQuery,
  type MutualConnectionsQuery,
  type RequestIdParam,
  type SendMessageBody,
  type UserIdParam,
  type UserSearchQuery,
} from "../schemas/chat.schema";
import {
  addGroupMembers,
  createGroup,
  getConversation,
  deleteConversation,
  deleteMessage,
  leaveGroup,
  listConversations,
  listMessages,
  markConversationRead,
  sendMessage,
} from "../services/chat.service";
import {
  acceptMessageRequest,
  createMessageRequest,
  listMessageRequests,
  rejectMessageRequest,
} from "../services/messageRequest.service";
import { getUserProfile, searchUsers } from "../services/user.service";
import { mutualConnections } from "../services/connection.service";

// ------------------------------------------------------------------------------ users

export const userRouter: Router = Router();

userRouter.use(requireAuth);

userRouter.get("/search", searchLimiter, validate({ query: userSearchQuerySchema }), async (req, res) => {
  const query = validatedQuery<UserSearchQuery>(req);
  const users = await searchUsers({ viewerId: currentUser(req).id, q: query.q, limit: query.limit });
  res.status(200).json({ data: users });
});

userRouter.get("/:id", validate({ params: userIdParamSchema }), async (req, res) => {
  const { id } = validatedParams<UserIdParam>(req);
  const profile = await getUserProfile(currentUser(req), id);
  res.status(200).json({ data: profile });
});

/**
 * Mutual connections with another member: the intersection of their accepted connections and
 * the caller's - never anything outside it. There is no route for anyone's full list.
 */
userRouter.get(
  "/:id/mutual-connections",
  validate({ params: userIdParamSchema, query: mutualConnectionsQuerySchema }),
  async (req, res) => {
    const { id } = validatedParams<UserIdParam>(req);
    const { limit } = validatedQuery<MutualConnectionsQuery>(req);
    res.status(200).json({ data: await mutualConnections(currentUser(req).id, id.toLowerCase(), limit) });
  },
);

// ---------------------------------------------------------------------- conversations

export const conversationRouter: Router = Router();

// Reading is open to any signed-in member; every write below also requires verification.
conversationRouter.use(requireAuth);

conversationRouter.get("/", validate({ query: conversationsQuerySchema }), async (req, res) => {
  const query = validatedQuery<ConversationsQuery>(req);
  const page = await listConversations({
    userId: currentUser(req).id,
    limit: query.limit,
    cursor: query.cursor,
  });
  res.status(200).json({ data: page.items, pagination: { nextCursor: page.nextCursor, hasMore: page.hasMore } });
});

conversationRouter.post(
  "/groups",
  requireVerified,
  writeLimiter,
  validate({ body: createGroupSchema }),
  async (req, res) => {
    const body = validatedBody<CreateGroupBody>(req);
    const conversation = await createGroup({
      creatorId: currentUser(req).id,
      name: body.name,
      memberIds: body.memberIds,
    });
    res.status(201).json({ data: conversation });
  },
);

conversationRouter.get("/:id", validate({ params: conversationIdParamSchema }), async (req, res) => {
  const { id } = validatedParams<ConversationIdParam>(req);
  const conversation = await getConversation(id, currentUser(req).id);
  res.status(200).json({ data: conversation });
});

conversationRouter.get(
  "/:id/messages",
  validate({ params: conversationIdParamSchema, query: messagesQuerySchema }),
  async (req, res) => {
    const { id } = validatedParams<ConversationIdParam>(req);
    const query = validatedQuery<MessagesQuery>(req);
    const page = await listMessages({
      conversationId: id,
      viewerId: currentUser(req).id,
      limit: query.limit,
      cursor: query.cursor,
    });
    res.status(200).json({ data: page.items, pagination: { nextCursor: page.nextCursor, hasMore: page.hasMore } });
  },
);

conversationRouter.post(
  "/:id/messages",
  requireVerified,
  messageLimiter,
  validate({ params: conversationIdParamSchema, body: sendMessageSchema }),
  async (req, res) => {
    const { id } = validatedParams<ConversationIdParam>(req);
    const body = validatedBody<SendMessageBody>(req);
    const message = await sendMessage({
      conversationId: id,
      senderId: currentUser(req).id,
      content: body.content,
      clientId: body.clientId,
    });
    res.status(201).json({ data: message, clientId: body.clientId ?? null });
  },
);

conversationRouter.delete(
  "/:id/messages/:messageId",
  messageLimiter,
  validate({ params: messageParamSchema }),
  async (req, res) => {
    const { id, messageId } = validatedParams<MessageParam>(req);
    await deleteMessage(id, messageId, currentUser(req).id);
    res.status(200).json({ data: { success: true } });
  },
);

conversationRouter.post("/:id/read", validate({ params: conversationIdParamSchema }), async (req, res) => {
  const { id } = validatedParams<ConversationIdParam>(req);
  await markConversationRead(id, currentUser(req).id);
  res.status(200).json({ data: { success: true } });
});

conversationRouter.post(
  "/:id/members",
  requireVerified,
  writeLimiter,
  validate({ params: conversationIdParamSchema, body: addMembersSchema }),
  async (req, res) => {
    const { id } = validatedParams<ConversationIdParam>(req);
    const body = validatedBody<AddMembersBody>(req);
    const conversation = await addGroupMembers({
      conversationId: id,
      actorId: currentUser(req).id,
      userIds: body.userIds,
    });
    res.status(200).json({ data: conversation });
  },
);

conversationRouter.delete(
  "/:id",
  writeLimiter,
  validate({ params: conversationIdParamSchema }),
  async (req, res) => {
    const { id } = validatedParams<ConversationIdParam>(req);
    await deleteConversation(id, currentUser(req).id);
    res.status(200).json({ data: { success: true } });
  },
);

conversationRouter.delete(
  "/:id/members/me",
  validate({ params: conversationIdParamSchema }),
  async (req, res) => {
    const { id } = validatedParams<ConversationIdParam>(req);
    await leaveGroup(id, currentUser(req).id);
    res.status(200).json({ data: { success: true } });
  },
);

// ------------------------------------------------------------------- message requests

export const messageRequestRouter: Router = Router();

messageRequestRouter.use(requireAuth);

messageRequestRouter.get("/", validate({ query: messageRequestsQuerySchema }), async (req, res) => {
  const query = validatedQuery<MessageRequestsQuery>(req);
  const requests = await listMessageRequests(currentUser(req).id, query.box);
  res.status(200).json({ data: requests });
});

messageRequestRouter.post(
  "/",
  requireVerified,
  messageRequestLimiter,
  validate({ body: createMessageRequestSchema }),
  async (req, res) => {
    const body = validatedBody<CreateMessageRequestBody>(req);
    const user = currentUser(req);
    const result = await createMessageRequest({
      senderId: user.id,
      senderVerificationStatus: user.verificationStatus,
      receiverId: body.receiverId,
      message: body.message,
    });
    res.status(result.outcome === "request_sent" ? 201 : 200).json({ data: result });
  },
);

messageRequestRouter.post(
  "/:id/accept",
  requireVerified,
  validate({ params: requestIdParamSchema }),
  async (req, res) => {
    const { id } = validatedParams<RequestIdParam>(req);
    const result = await acceptMessageRequest(id, currentUser(req).id);
    res.status(200).json({ data: result });
  },
);

messageRequestRouter.post("/:id/reject", validate({ params: requestIdParamSchema }), async (req, res) => {
  const { id } = validatedParams<RequestIdParam>(req);
  await rejectMessageRequest(id, currentUser(req).id);
  res.status(200).json({ data: { success: true } });
});
