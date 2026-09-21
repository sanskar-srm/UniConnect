import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { decodeCursor, encodeCursor } from "../lib/cursor";
import { serializeComment, serializePost } from "../lib/serializers";
import type { PostCategory } from "../generated/prisma/enums";

const authorInclude = { author: { include: { department: true } } } as const;

export interface FeedQuery {
  universityId: string;
  category?: PostCategory | undefined;
  authorId?: string | undefined;
  limit: number;
  cursor?: string | undefined;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

/**
 * Keyset pagination on (createdAt DESC, id DESC). Offset pagination would drift as new
 * posts land at the head of the feed; a keyset cursor is stable under concurrent writes.
 */
export async function listFeed(query: FeedQuery): Promise<Page<ReturnType<typeof serializePost>>> {
  const cursor = query.cursor ? decodeCursor(query.cursor) : null;

  const posts = await prisma.post.findMany({
    where: {
      universityId: query.universityId,
      isDeleted: false,
      ...(query.category ? { category: query.category } : {}),
      ...(query.authorId ? { authorId: query.authorId } : {}),
      ...(cursor
        ? {
            OR: [
              { createdAt: { lt: cursor.createdAt } },
              { createdAt: cursor.createdAt, id: { lt: cursor.id } },
            ],
          }
        : {}),
    },
    include: authorInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: query.limit + 1,
  });

  const hasMore = posts.length > query.limit;
  const page = hasMore ? posts.slice(0, query.limit) : posts;
  const last = page[page.length - 1];

  return {
    items: page.map(serializePost),
    nextCursor: hasMore && last ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null,
    hasMore,
  };
}

export interface CreatePostInput {
  authorId: string;
  universityId: string;
  category: PostCategory;
  title?: string | undefined;
  content: string;
  tags?: string[] | undefined;
}

export async function createPost(input: CreatePostInput) {
  const post = await prisma.post.create({
    data: {
      authorId: input.authorId,
      universityId: input.universityId,
      category: input.category,
      title: input.title?.trim() || null,
      content: input.content.trim(),
      tags: input.tags ?? [],
    },
    include: authorInclude,
  });

  return serializePost(post);
}

export async function getPost(postId: string, viewerUniversityId: string) {
  const post = await prisma.post.findFirst({
    where: { id: postId, isDeleted: false },
    include: authorInclude,
  });

  if (!post) throw ApiError.notFound("Post not found");
  if (post.universityId !== viewerUniversityId) {
    throw ApiError.forbidden("This post belongs to another university");
  }

  return serializePost(post);
}

export async function deletePost(postId: string, requesterId: string) {
  const post = await prisma.post.findFirst({ where: { id: postId, isDeleted: false } });

  if (!post) throw ApiError.notFound("Post not found");
  if (post.authorId !== requesterId) throw ApiError.forbidden("You can only delete your own posts");

  await prisma.post.update({ where: { id: postId }, data: { isDeleted: true } });
}

export interface CommentQuery {
  postId: string;
  viewerUniversityId: string;
  limit: number;
  cursor?: string | undefined;
}

/** Comments read oldest-first, so the keyset walks forward on (createdAt ASC, id ASC). */
export async function listComments(
  query: CommentQuery,
): Promise<Page<ReturnType<typeof serializeComment>>> {
  await assertPostVisible(query.postId, query.viewerUniversityId);

  const cursor = query.cursor ? decodeCursor(query.cursor) : null;

  const comments = await prisma.comment.findMany({
    where: {
      postId: query.postId,
      isDeleted: false,
      ...(cursor
        ? {
            OR: [
              { createdAt: { gt: cursor.createdAt } },
              { createdAt: cursor.createdAt, id: { gt: cursor.id } },
            ],
          }
        : {}),
    },
    include: authorInclude,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: query.limit + 1,
  });

  const hasMore = comments.length > query.limit;
  const page = hasMore ? comments.slice(0, query.limit) : comments;
  const last = page[page.length - 1];

  return {
    items: page.map(serializeComment),
    nextCursor: hasMore && last ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null,
    hasMore,
  };
}

async function assertPostVisible(postId: string, viewerUniversityId: string) {
  const post = await prisma.post.findFirst({
    where: { id: postId, isDeleted: false },
    select: { id: true, universityId: true },
  });

  if (!post) throw ApiError.notFound("Post not found");
  if (post.universityId !== viewerUniversityId) {
    throw ApiError.forbidden("This post belongs to another university");
  }
  return post;
}

export async function createComment(input: {
  postId: string;
  authorId: string;
  viewerUniversityId: string;
  content: string;
}) {
  await assertPostVisible(input.postId, input.viewerUniversityId);

  // The denormalised commentCount and the comment row must move together.
  const [comment] = await prisma.$transaction([
    prisma.comment.create({
      data: {
        postId: input.postId,
        authorId: input.authorId,
        content: input.content.trim(),
      },
      include: authorInclude,
    }),
    prisma.post.update({
      where: { id: input.postId },
      data: { commentCount: { increment: 1 } },
    }),
  ]);

  return serializeComment(comment);
}

export async function deleteComment(commentId: string, requesterId: string) {
  const comment = await prisma.comment.findFirst({ where: { id: commentId, isDeleted: false } });

  if (!comment) throw ApiError.notFound("Comment not found");
  if (comment.authorId !== requesterId) {
    throw ApiError.forbidden("You can only delete your own comments");
  }

  await prisma.$transaction([
    prisma.comment.update({ where: { id: commentId }, data: { isDeleted: true } }),
    prisma.post.update({
      where: { id: comment.postId },
      data: { commentCount: { decrement: 1 } },
    }),
  ]);
}
