import { Router } from "express";
import { currentUser, requireAuth, requireVerified } from "../middleware/auth";
import { writeLimiter } from "../middleware/rateLimit";
import { validate, validatedBody, validatedParams, validatedQuery } from "../middleware/validate";
import {
  commentsQuerySchema,
  createCommentSchema,
  createPostSchema,
  feedQuerySchema,
  idParamSchema,
  type CommentsQuery,
  type CreateCommentBody,
  type CreatePostBody,
  type FeedQuery,
  type IdParam,
} from "../schemas/post.schema";
import {
  createComment,
  createPost,
  deleteComment,
  deletePost,
  getPost,
  listComments,
  listFeed,
} from "../services/post.service";

export const postRouter: Router = Router();

// Every feed route is authenticated: this is a closed, verified-university network.
postRouter.use(requireAuth);

postRouter.get("/", validate({ query: feedQuerySchema }), async (req, res) => {
  const query = validatedQuery<FeedQuery>(req);
  const user = currentUser(req);

  const page = await listFeed({
    universityId: user.universityId,
    category: query.category,
    authorId: query.authorId,
    limit: query.limit,
    cursor: query.cursor,
  });

  res.status(200).json({ data: page.items, pagination: { nextCursor: page.nextCursor, hasMore: page.hasMore } });
});

postRouter.post(
  "/",
  requireVerified,
  writeLimiter,
  validate({ body: createPostSchema }),
  async (req, res) => {
    const body = validatedBody<CreatePostBody>(req);
    const user = currentUser(req);

    const post = await createPost({
      authorId: user.id,
      universityId: user.universityId,
      category: body.category,
      title: body.title,
      content: body.content,
      tags: body.tags,
    });

    res.status(201).json({ data: post });
  },
);

postRouter.get("/:id", validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);
  const post = await getPost(id, currentUser(req).universityId);
  res.status(200).json({ data: post });
});

postRouter.delete("/:id", validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<IdParam>(req);
  await deletePost(id, currentUser(req).id);
  res.status(200).json({ data: { success: true } });
});

postRouter.get(
  "/:id/comments",
  validate({ params: idParamSchema, query: commentsQuerySchema }),
  async (req, res) => {
    const { id } = validatedParams<IdParam>(req);
    const query = validatedQuery<CommentsQuery>(req);

    const page = await listComments({
      postId: id,
      viewerUniversityId: currentUser(req).universityId,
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
    const user = currentUser(req);

    const comment = await createComment({
      postId: id,
      authorId: user.id,
      viewerUniversityId: user.universityId,
      content: body.content,
    });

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
