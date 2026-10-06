import { Router } from "express";
import { currentUser, requireAuth, requireVerified } from "../middleware/auth";
import { createPostImageUploadTicket } from "../lib/cloudinary";
import { joinRequestLimiter, photoUploadLimiter, reactionLimiter, writeLimiter } from "../middleware/rateLimit";
import { validate, validatedBody, validatedParams, validatedQuery } from "../middleware/validate";
import {
  chooseOptionSchema,
  commentsQuerySchema,
  createCommentSchema,
  createPostSchema,
  feedQuerySchema,
  idParamSchema,
  joinRequestBodySchema,
  postImageTicketSchema,
  type ChooseOptionBody,
  type CommentsQuery,
  type CreateCommentBody,
  type CreatePostBody,
  type FeedQuery,
  type IdParam,
  type JoinRequestBody,
  type PostImageTicketBody,
} from "../schemas/post.schema";
import {
  answerQuiz,
  closePost,
  createComment,
  createPost,
  deleteComment,
  deletePost,
  getPost,
  listComments,
  listFeed,
  listJoinRequests,
  requestToJoin,
  respondToJoinRequest,
  setLike,
  setParticipation,
  setUprank,
  votePoll,
  withdrawJoinRequest,
} from "../services/post.service";

export const postRouter: Router = Router();

// Every feed route is authenticated: this is a closed, verified-university network.
postRouter.use(requireAuth);

postRouter.get("/", validate({ query: feedQuerySchema }), async (req, res) => {
  const query = validatedQuery<FeedQuery>(req);

  const page = await listFeed({
    viewer: currentUser(req),
    category: query.category,
    type: query.type,
    authorId: query.authorId,
    section: query.section,
    department: query.department,
    sort: query.sort,
    from: query.from,
    limit: query.limit,
    cursor: query.cursor,
  });

  res.status(200).json({ data: page.items, pagination: { nextCursor: page.nextCursor, hasMore: page.hasMore } });
});

/** Any post type. Announcements are faculty-only - checked in the service and by a trigger. */
postRouter.post(
  "/",
  requireVerified,
  writeLimiter,
  validate({ body: createPostSchema }),
  async (req, res) => {
    const post = await createPost(currentUser(req), validatedBody<CreatePostBody>(req));
    res.status(201).json({ data: post });
  },
);

/**
 * A signed ticket for one UniLife photo, uploaded straight to Cloudinary. Cloudinary crops it
 * to the chosen aspect as it stores it; POST /posts then confirms it before writing the post.
 */
postRouter.post(
  "/image-upload",
  requireVerified,
  photoUploadLimiter,
  validate({ body: postImageTicketSchema }),
  (req, res) => {
    const { aspect } = validatedBody<PostImageTicketBody>(req);
    res.status(200).json({ data: createPostImageUploadTicket(currentUser(req).id, aspect) });
  },
);

postRouter.get("/:id", validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);
  const post = await getPost(id, currentUser(req));
  res.status(200).json({ data: post });
});

postRouter.delete("/:id", validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);
  await deletePost(id, currentUser(req).id);
  res.status(200).json({ data: { success: true } });
});

// PUT adds, DELETE removes: both are idempotent, so repeated taps cannot double count.
postRouter.put("/:id/like", requireVerified, reactionLimiter, validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);
  res.status(200).json({ data: await setLike(id, currentUser(req), true) });
});

postRouter.delete("/:id/like", requireVerified, reactionLimiter, validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);
  res.status(200).json({ data: await setLike(id, currentUser(req), false) });
});

postRouter.put("/:id/uprank", requireVerified, reactionLimiter, validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);
  res.status(200).json({ data: await setUprank(id, currentUser(req), true) });
});

postRouter.delete("/:id/uprank", requireVerified, reactionLimiter, validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);
  res.status(200).json({ data: await setUprank(id, currentUser(req), false) });
});

/** Returns the updated post so the client can show the results straight away. */
postRouter.post(
  "/:id/vote",
  requireVerified,
  reactionLimiter,
  validate({ params: idParamSchema, body: chooseOptionSchema }),
  async (req, res) => {
    const { id } = validatedParams<IdParam>(req);
    const { optionId } = validatedBody<ChooseOptionBody>(req);
    res.status(200).json({ data: await votePoll(id, currentUser(req), optionId) });
  },
);

postRouter.post(
  "/:id/answer",
  requireVerified,
  reactionLimiter,
  validate({ params: idParamSchema, body: chooseOptionSchema }),
  async (req, res) => {
    const { id } = validatedParams<IdParam>(req);
    const { optionId } = validatedBody<ChooseOptionBody>(req);
    res.status(200).json({ data: await answerQuiz(id, currentUser(req), optionId) });
  },
);

// Meetup "I'm in": PUT joins, DELETE leaves - idempotent, like likes.
postRouter.put(
  "/:id/participation",
  requireVerified,
  reactionLimiter,
  validate({ params: idParamSchema }),
  async (req, res) => {
    const { id } = validatedParams<IdParam>(req);
    res.status(200).json({ data: await setParticipation(id, currentUser(req), true) });
  },
);

postRouter.delete(
  "/:id/participation",
  requireVerified,
  reactionLimiter,
  validate({ params: idParamSchema }),
  async (req, res) => {
    const { id } = validatedParams<IdParam>(req);
    res.status(200).json({ data: await setParticipation(id, currentUser(req), false) });
  },
);

/** The author closes a meetup, team call or hackathon team. */
postRouter.post("/:id/close", requireVerified, writeLimiter, validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);
  res.status(200).json({ data: await closePost(id, currentUser(req)) });
});

/** Team / hackathon posts: the author lists requests; anyone else asks to join or withdraws. */
postRouter.get("/:id/join-requests", validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);
  res.status(200).json({ data: await listJoinRequests(id, currentUser(req)) });
});

postRouter.post(
  "/:id/join-requests",
  requireVerified,
  joinRequestLimiter,
  validate({ params: idParamSchema, body: joinRequestBodySchema }),
  async (req, res) => {
    const { id } = validatedParams<IdParam>(req);
    const body = validatedBody<JoinRequestBody>(req);
    res.status(201).json({ data: await requestToJoin(id, currentUser(req), body) });
  },
);

postRouter.delete(
  "/:id/join-requests/mine",
  requireVerified,
  joinRequestLimiter,
  validate({ params: idParamSchema }),
  async (req, res) => {
    const { id } = validatedParams<IdParam>(req);
    res.status(200).json({ data: await withdrawJoinRequest(id, currentUser(req)) });
  },
);

postRouter.get(
  "/:id/comments",
  validate({ params: idParamSchema, query: commentsQuerySchema }),
  async (req, res) => {
    const { id } = validatedParams<IdParam>(req);
    const query = validatedQuery<CommentsQuery>(req);

    const page = await listComments({
      postId: id,
      viewer: currentUser(req),
      limit: query.limit,
      cursor: query.cursor,
    });

    res.status(200).json({ data: page.items, pagination: { nextCursor: page.nextCursor, hasMore: page.hasMore } });
  },
);

postRouter.post(
  "/:id/comments",
  requireVerified,
  writeLimiter,
  validate({ params: idParamSchema, body: createCommentSchema }),
  async (req, res) => {
    const { id } = validatedParams<IdParam>(req);
    const body = validatedBody<CreateCommentBody>(req);

    const comment = await createComment({ postId: id, viewer: currentUser(req), content: body.content });

    res.status(201).json({ data: comment });
  },
);

/** Answering a join request - only its post's author; anyone else gets 404. */
export const joinRequestRouter: Router = Router();

joinRequestRouter.use(requireAuth);

joinRequestRouter.post(
  "/:id/accept",
  requireVerified,
  joinRequestLimiter,
  validate({ params: idParamSchema }),
  async (req, res) => {
    const { id } = validatedParams<IdParam>(req);
    res.status(200).json({ data: await respondToJoinRequest(id, currentUser(req), true) });
  },
);

joinRequestRouter.post(
  "/:id/decline",
  requireVerified,
  joinRequestLimiter,
  validate({ params: idParamSchema }),
  async (req, res) => {
    const { id } = validatedParams<IdParam>(req);
    res.status(200).json({ data: await respondToJoinRequest(id, currentUser(req), false) });
  },
);

export const commentRouter: Router = Router();

commentRouter.use(requireAuth);

commentRouter.delete("/:id", validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);
  await deleteComment(id, currentUser(req).id);
  res.status(200).json({ data: { success: true } });
});
