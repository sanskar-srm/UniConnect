import { prisma } from "../db/prisma";
import { ApiError } from "../lib/errors";
import { decodeCursor, encodeCursor } from "../lib/cursor";
import { serializeComment, serializePost, type PostViewerState } from "../lib/serializers";
import { publish } from "../realtime/hub";
import {
  AnnouncementAudience,
  NotificationType,
  PostType,
  UserRole,
  VerificationStatus,
  type PostCategory,
} from "../generated/prisma/enums";
import type { Prisma } from "../generated/prisma/client";
import type { CreatePostBody } from "../schemas/post.schema";

const authorInclude = { author: { include: { department: true } } } as const;

/** Everything a feed card needs, loaded per page with one query per relation - never per post. */
function postInclude(viewerId: string) {
  return {
    author: { include: { department: true } },
    audienceDepartment: true,
    options: { orderBy: { position: "asc" } },
    likes: { where: { userId: viewerId }, select: { userId: true } },
    upranks: { where: { userId: viewerId }, select: { userId: true } },
    pollVotes: { where: { userId: viewerId }, select: { optionId: true } },
    quizAttempts: { where: { userId: viewerId }, select: { optionId: true, isCorrect: true } },
  } satisfies Prisma.PostInclude;
}

type PostRow = Prisma.PostGetPayload<{ include: ReturnType<typeof postInclude> }>;

/** The signed-in user a post is being read or written for. The Prisma User row satisfies it. */
export interface Viewer {
  id: string;
  universityId: string;
  departmentId: string | null;
  role: UserRole;
  verificationStatus: VerificationStatus;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

/**
 * Who can see a post: members of its university - except a department announcement, which
 * only that department's members (and its author) can see.
 */
function visibleTo(viewer: Viewer): Prisma.PostWhereInput {
  return {
    universityId: viewer.universityId,
    isDeleted: false,
    OR: [
      { audience: null },
      { audience: AnnouncementAudience.ALL },
      { authorId: viewer.id },
      ...(viewer.departmentId
        ? [{ audience: AnnouncementAudience.DEPARTMENT, audienceDepartmentId: viewer.departmentId }]
        : []),
    ],
  };
}

/**
 * Turns post rows into API posts. Viewer state rode in on the batched includes; the one
 * extra query loads quiz answer keys, and only for quizzes this viewer may see the answer
 * of (wrote it, or already answered) - so a key is never even read for anyone else.
 */
async function hydrate(rows: PostRow[], viewer: Viewer) {
  const revealable = rows
    .filter((row) => row.type === PostType.QUIZ && (row.authorId === viewer.id || row.quizAttempts.length > 0))
    .map((row) => row.id);

  const keys =
    revealable.length > 0
      ? await prisma.quizKey.findMany({ where: { postId: { in: revealable } } })
      : [];
  const keyByPost = new Map(keys.map((key) => [key.postId, key.correctOptionId]));

  return rows.map((row) => {
    const state: PostViewerState = {
      viewerId: viewer.id,
      liked: row.likes.length > 0,
      upranked: row.upranks.length > 0,
      pollVoteOptionId: row.pollVotes[0]?.optionId ?? null,
      quizAnswer: row.quizAttempts[0] ?? null,
      quizCorrectOptionId: keyByPost.get(row.id) ?? null,
    };
    return serializePost(row, state);
  });
}

export interface FeedQuery {
  viewer: Viewer;
  category?: PostCategory | undefined;
  type?: PostType | undefined;
  authorId?: string | undefined;
  sort: "ranked" | "latest";
  limit: number;
  cursor?: string | undefined;
}

/**
 * Keyset pagination. The home feed ("ranked") walks (rankedAt DESC, id DESC) - rankedAt is
 * the creation time pushed forward by upranks, maintained by a trigger - and profile lists
 * ("latest") walk (createdAt DESC, id DESC). Offset pagination would drift as new posts
 * land at the head of the feed; a keyset cursor is stable under concurrent writes. Type and
 * category filters are part of the same query, so they page correctly too.
 */
export async function listFeed(query: FeedQuery): Promise<Page<Awaited<ReturnType<typeof hydrate>>[number]>> {
  const cursor = query.cursor ? decodeCursor(query.cursor) : null;
  const key = query.sort === "ranked" ? "rankedAt" : "createdAt";

  const rows = await prisma.post.findMany({
    where: {
      AND: [
        visibleTo(query.viewer),
        {
          ...(query.category ? { category: query.category } : {}),
          ...(query.type ? { type: query.type } : {}),
          ...(query.authorId ? { authorId: query.authorId } : {}),
        },
        cursor
          ? {
              OR: [
                { [key]: { lt: cursor.createdAt } },
                { [key]: cursor.createdAt, id: { lt: cursor.id } },
              ],
            }
          : {},
      ],
    },
    include: postInclude(query.viewer.id),
    orderBy: [{ [key]: "desc" }, { id: "desc" }],
    take: query.limit + 1,
  });

  const hasMore = rows.length > query.limit;
  const page = hasMore ? rows.slice(0, query.limit) : rows;
  const last = page[page.length - 1];

  return {
    items: await hydrate(page, query.viewer),
    nextCursor: hasMore && last ? encodeCursor({ createdAt: last[key], id: last.id }) : null,
    hasMore,
  };
}

function isVerifiedFaculty(viewer: Viewer): boolean {
  return viewer.role === UserRole.FACULTY && viewer.verificationStatus === VerificationStatus.VERIFIED_FACULTY;
}

/**
 * Creates a post of any type. Polls and quizzes are written with their options (and a quiz
 * with its answer key) in one transaction. An announcement also writes its Activity
 * notifications in that transaction, so a post never exists without them; the realtime
 * nudge goes out only after the commit.
 */
export async function createPost(viewer: Viewer, body: CreatePostBody) {
  const base = {
    authorId: viewer.id,
    universityId: viewer.universityId,
    type: body.type,
    category: body.category,
    title: body.title?.trim() || null,
    content: body.content.trim(),
    tags: body.tags ?? [],
  };

  let audienceDepartmentId: string | null = null;
  if (body.type === PostType.ANNOUNCEMENT) {
    if (!isVerifiedFaculty(viewer)) {
      throw ApiError.forbidden("Only verified faculty can post announcements");
    }
    if (body.audience === AnnouncementAudience.DEPARTMENT) {
      // Always the author's own department, from the database - never a client value.
      if (!viewer.departmentId) {
        throw ApiError.badRequest("Add your department to your profile to post to department students");
      }
      audienceDepartmentId = viewer.departmentId;
    }
  }

  const { postId, recipients } = await prisma.$transaction(async (tx) => {
    const post = await tx.post.create({
      data: {
        ...base,
        ...(body.type === PostType.ANNOUNCEMENT ? { audience: body.audience, audienceDepartmentId } : {}),
        ...(body.type === PostType.POLL || body.type === PostType.QUIZ
          ? { options: { create: body.options.map((text, position) => ({ text: text.trim(), position })) } }
          : {}),
      },
      include: { options: { orderBy: { position: "asc" } } },
    });

    if (body.type === PostType.QUIZ) {
      const correct = post.options[body.correctOptionIndex];
      if (!correct) throw ApiError.badRequest("Choose which option is correct");
      await tx.quizKey.create({ data: { postId: post.id, correctOptionId: correct.id } });
    }

    let recipientIds: string[] = [];
    if (body.type === PostType.ANNOUNCEMENT) {
      // One set-based insert however large the audience. The unique key
      // (recipientId, type, postId) makes a duplicate notification impossible.
      const everyone = body.audience === AnnouncementAudience.ALL;
      const inserted = await tx.$queryRaw<{ recipientId: string }[]>`
        INSERT INTO "notifications" ("id", "recipientId", "actorId", "type", "postId", "createdAt")
        SELECT gen_random_uuid(), u."id", ${viewer.id}::uuid, ${NotificationType.ANNOUNCEMENT}::"NotificationType",
               ${post.id}::uuid, CURRENT_TIMESTAMP
          FROM "users" u
         WHERE u."universityId" = ${viewer.universityId}::uuid
           AND u."isActive"
           AND u."id" <> ${viewer.id}::uuid
           AND u."verificationStatus" IN ('VERIFIED_STUDENT', 'VERIFIED_FACULTY')
           AND (${everyone}::boolean OR (u."role" = 'STUDENT' AND u."departmentId" = ${audienceDepartmentId}::uuid))
        ON CONFLICT ("recipientId", "type", "postId") DO NOTHING
        RETURNING "recipientId"`;
      recipientIds = inserted.map((row) => row.recipientId);
    }

    return { postId: post.id, recipients: recipientIds };
  });

  if (recipients.length > 0) {
    publish(recipients, { type: "notification.created", notificationType: NotificationType.ANNOUNCEMENT, postId });
  }

  return getPost(postId, viewer);
}

async function loadPost(postId: string, viewer: Viewer): Promise<PostRow> {
  const row = await prisma.post.findFirst({
    where: { AND: [{ id: postId }, visibleTo(viewer)] },
    include: postInclude(viewer.id),
  });
  if (!row) throw ApiError.notFound("Post not found");
  return row;
}

export async function getPost(postId: string, viewer: Viewer) {
  const [post] = await hydrate([await loadPost(postId, viewer)], viewer);
  return post!;
}

export async function deletePost(postId: string, requesterId: string) {
  const post = await prisma.post.findFirst({ where: { id: postId, isDeleted: false } });

  if (!post) throw ApiError.notFound("Post not found");
  if (post.authorId !== requesterId) throw ApiError.forbidden("You can only delete your own posts");

  await prisma.post.update({ where: { id: postId }, data: { isDeleted: true } });
}

/**
 * Posts that do not exist, are deleted, or that the viewer may not see all answer 404 -
 * the same answer, so a department announcement's existence is not revealed to outsiders.
 */
async function assertPostVisible(postId: string, viewer: Viewer) {
  const post = await prisma.post.findFirst({
    where: { AND: [{ id: postId }, visibleTo(viewer)] },
    select: { id: true, type: true, authorId: true },
  });
  if (!post) throw ApiError.notFound("Post not found");
  return post;
}

// ------------------------------------------------------------------------ likes / upranks
//
// Both are idempotent "set my state" calls (PUT to add, DELETE to remove), so a retried or
// repeated request cannot double count, and the counts are kept by triggers on the join
// tables. The primary key (postId, userId) makes a duplicate row impossible.

export async function setLike(postId: string, viewer: Viewer, liked: boolean) {
  await assertPostVisible(postId, viewer);

  if (liked) {
    await prisma.postLike.createMany({ data: [{ postId, userId: viewer.id }], skipDuplicates: true });
  } else {
    await prisma.postLike.deleteMany({ where: { postId, userId: viewer.id } });
  }

  const post = await prisma.post.findUniqueOrThrow({ where: { id: postId }, select: { likeCount: true } });
  return { postId, liked, likeCount: post.likeCount };
}

export async function setUprank(postId: string, viewer: Viewer, upranked: boolean) {
  const post = await assertPostVisible(postId, viewer);

  if (upranked) {
    if (post.authorId === viewer.id) throw ApiError.forbidden("You cannot uprank your own post");
    await prisma.postUprank.createMany({ data: [{ postId, userId: viewer.id }], skipDuplicates: true });
  } else {
    await prisma.postUprank.deleteMany({ where: { postId, userId: viewer.id } });
  }

  const updated = await prisma.post.findUniqueOrThrow({
    where: { id: postId },
    select: { uprankCount: true },
  });
  return { postId, upranked, uprankCount: updated.uprankCount };
}

// --------------------------------------------------------------------- polls and quizzes

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";
}

async function assertOptionOf(postId: string, optionId: string) {
  const option = await prisma.postOption.findFirst({ where: { id: optionId, postId }, select: { id: true } });
  if (!option) throw ApiError.badRequest("That option is not part of this post");
}

/** One vote per user per poll - the primary key on poll_votes guarantees it under races. */
export async function votePoll(postId: string, viewer: Viewer, optionId: string) {
  const post = await assertPostVisible(postId, viewer);
  if (post.type !== PostType.POLL) throw ApiError.badRequest("This post is not a poll");
  await assertOptionOf(postId, optionId);

  try {
    await prisma.pollVote.create({ data: { postId, userId: viewer.id, optionId } });
  } catch (error) {
    if (isUniqueViolation(error)) throw ApiError.conflict("You have already voted on this poll");
    throw error;
  }

  return getPost(postId, viewer);
}

/**
 * One attempt per user per quiz. Correctness is decided by a database trigger against
 * quiz_keys, not here and not by the client; the response reveals the answer only now
 * that the attempt exists.
 */
export async function answerQuiz(postId: string, viewer: Viewer, optionId: string) {
  const post = await assertPostVisible(postId, viewer);
  if (post.type !== PostType.QUIZ) throw ApiError.badRequest("This post is not a quiz");
  if (post.authorId === viewer.id) throw ApiError.forbidden("You cannot answer your own quiz");
  await assertOptionOf(postId, optionId);

  try {
    await prisma.quizAttempt.create({ data: { postId, userId: viewer.id, optionId } });
  } catch (error) {
    if (isUniqueViolation(error)) throw ApiError.conflict("You have already answered this quiz");
    throw error;
  }

  return getPost(postId, viewer);
}

// ------------------------------------------------------------------------------ comments

export interface CommentQuery {
  postId: string;
  viewer: Viewer;
  limit: number;
  cursor?: string | undefined;
}

/** Comments read oldest-first, so the keyset walks forward on (createdAt ASC, id ASC). */
export async function listComments(
  query: CommentQuery,
): Promise<Page<ReturnType<typeof serializeComment>>> {
  await assertPostVisible(query.postId, query.viewer);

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

export async function createComment(input: { postId: string; viewer: Viewer; content: string }) {
  await assertPostVisible(input.postId, input.viewer);

  // The denormalised commentCount and the comment row must move together.
  const [comment] = await prisma.$transaction([
    prisma.comment.create({
      data: {
        postId: input.postId,
        authorId: input.viewer.id,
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
