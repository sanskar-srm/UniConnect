import { Router } from "express";
import { currentUser, requireAuth, requireVerified } from "../middleware/auth";
import { reactionLimiter, writeLimiter } from "../middleware/rateLimit";
import { validate, validatedBody, validatedParams, validatedQuery } from "../middleware/validate";
import {
  chooseOptionSchema,
  commentsQuerySchema,
  createCommentSchema,
  createPostSchema,
  feedQuerySchema,
  idParamSchema,
  type ChooseOptionBody,
  type CommentsQuery,
  type CreateCommentBody,
  type CreatePostBody,
  type FeedQuery,
  type IdParam,
} from "../schemas/post.schema";
import {
  answerQuiz,
  createComment,
  createPost,
  deleteComment,
  deletePost,
  getPost,
  listComments,
  listFeed,
  setLike,
  setUprank,
  votePoll,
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
    sort: query.sort,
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

export const commentRouter: Router = Router();

commentRouter.use(requireAuth);

commentRouter.delete("/:id", validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);
  await deleteComment(id, currentUser(req).id);
  res.status(200).json({ data: { success: true } });
});
