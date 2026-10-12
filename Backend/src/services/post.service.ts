import { prisma } from "../db/prisma";
import { isAdminEmail } from "../config/admin";
import { ApiError } from "../lib/errors";
import { decodeCursor, encodeCursor } from "../lib/cursor";
import {
  aspectFromLabel,
  isAnonymousType,
  isExpired,
  isVotingClosed,
  JOINABLE_TYPES,
  REQUEST_TYPES,
  serializeComment,
  serializeJoinRequest,
  serializePost,
  type PostViewerState,
} from "../lib/serializers";
import { confirmPostImageUpload, destroyImage, type ConfirmedPostImage } from "../lib/cloudinary";
import { logger } from "../lib/logger";
import { publish } from "../realtime/hub";
import {
  AnnouncementAudience,
  JoinRequestStatus,
  NotificationType,
  PostSection,
  PostStatus,
  PostType,
  UserRole,
  VerificationStatus,
  type PostCategory,
} from "../generated/prisma/enums";
import type { Prisma } from "../generated/prisma/client";
import { meetupSchedule, pollSchedule } from "../config/expiry";
import { connectedAmong, connectedUserIds } from "./connection.service";
import {
  LEGACY_POST_TYPES,
  SECTION_OF_TYPE,
  type CreatePostBody,
  type JoinRequestBody,
} from "../schemas/post.schema";

const authorInclude = { author: { include: { department: true } } } as const;

/** How many participants ride along with each card for the avatar row. */
const PARTICIPANT_PREVIEW = 5;

/** Confessions per author per rolling 24 hours (deleted ones count, so delete-and-repost does not reset it). */
export const CONFESSIONS_PER_DAY = 5;

/**
 * Interactive transactions default to a 5 s budget. Against a remote pooler (the Supabase dev
 * database is ~0.5 s per round trip from a laptop) a multi-statement write can exceed it and
 * fail after doing nothing wrong; the same budget the message-request accept uses.
 */
const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

/** Everything a feed card needs, loaded per page with one query per relation - never per post. */
function postInclude(viewerId: string) {
  return {
    author: { include: { department: true } },
    audienceDepartment: true,
    department: true,
    participants: {
      orderBy: { createdAt: "asc" },
      take: PARTICIPANT_PREVIEW,
      include: { user: true },
    },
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
  // A closed quiz shows its final results - answer included - to everyone.
  const revealable = rows
    .filter(
      (row) =>
        row.type === PostType.QUIZ &&
        (row.authorId === viewer.id || row.quizAttempts.length > 0 || isVotingClosed(row)),
    )
    .map((row) => row.id);

  const keys =
    revealable.length > 0
      ? await prisma.quizKey.findMany({ where: { postId: { in: revealable } } })
      : [];
  const keyByPost = new Map(keys.map((key) => [key.postId, key.correctOptionId]));

  // Joinable posts: whether the viewer is in, their own join request, and (for their own
  // posts) how many requests wait. One query each for the whole page, and only when needed.
  const joinableIds = rows.filter((row) => JOINABLE_TYPES.includes(row.type)).map((row) => row.id);
  const requestIds = rows.filter((row) => REQUEST_TYPES.includes(row.type)).map((row) => row.id);
  const ownRequestIds = rows
    .filter((row) => REQUEST_TYPES.includes(row.type) && row.authorId === viewer.id)
    .map((row) => row.id);

  // The "connection" badge: which of this page's (named) authors the viewer is connected to.
  const namedAuthorIds = rows.filter((row) => !isAnonymousType(row.type)).map((row) => row.authorId);

  const [joined, myRequests, pending, connected] = await Promise.all([
    joinableIds.length > 0
      ? prisma.postParticipant.findMany({
          where: { postId: { in: joinableIds }, userId: viewer.id },
          select: { postId: true },
        })
      : Promise.resolve([]),
    requestIds.length > 0
      ? prisma.joinRequest.findMany({
          where: { postId: { in: requestIds }, applicantId: viewer.id },
          select: { id: true, postId: true, status: true },
        })
      : Promise.resolve([]),
    ownRequestIds.length > 0
      ? prisma.joinRequest.groupBy({
          by: ["postId"],
          where: { postId: { in: ownRequestIds }, status: JoinRequestStatus.PENDING },
          _count: { _all: true },
        })
      : Promise.resolve([]),
    connectedAmong(viewer.id, namedAuthorIds),
  ]);
  const joinedIds = new Set(joined.map((row) => row.postId));
  const requestByPost = new Map(myRequests.map((row) => [row.postId, { id: row.id, status: row.status }]));
  const pendingByPost = new Map(pending.map((row) => [row.postId, row._count._all]));

  return rows.map((row) => {
    const state: PostViewerState = {
      viewerId: viewer.id,
      liked: row.likes.length > 0,
      upranked: row.upranks.length > 0,
      pollVoteOptionId: row.pollVotes[0]?.optionId ?? null,
      quizAnswer: row.quizAttempts[0] ?? null,
      quizCorrectOptionId: keyByPost.get(row.id) ?? null,
      joined: joinedIds.has(row.id),
      myJoinRequest: requestByPost.get(row.id) ?? null,
      pendingJoinRequests: pendingByPost.get(row.id) ?? 0,
      authorIsConnection: !isAnonymousType(row.type) && connected.has(row.authorId),
    };
    return serializePost(row, state);
  });
}

export interface FeedQuery {
  viewer: Viewer;
  category?: PostCategory | undefined;
  type?: PostType | undefined;
  authorId?: string | undefined;
  section?: PostSection | "ALL" | undefined;
  /** UniLearn only: "mine", "all" or a department id. */
  department?: string | undefined;
  sort: "ranked" | "latest";
  /** "connections": only posts by the viewer's accepted connections. */
  from?: "everyone" | "connections" | undefined;
  limit: number;
  cursor?: string | undefined;
}

/**
 * Section, department and legacy-client rules for a feed query:
 *  - no section: a client from before sections - both halves, but only the types it knows;
 *  - a section: that half only, every type; "ALL": both halves, every type (profiles);
 *  - department applies to UniLearn only; "mine" with no department on the profile is "all";
 *  - a list by author never includes their confessions - that would unmask them.
 */
function sectionFilter(query: FeedQuery): Prisma.PostWhereInput {
  const where: Prisma.PostWhereInput[] = [];

  if (!query.section) {
    where.push({ type: { in: LEGACY_POST_TYPES } });
  } else if (query.section !== "ALL") {
    where.push({ section: query.section });
  }

  if (query.section === PostSection.UNILEARN && query.department && query.department !== "all") {
    const departmentId = query.department === "mine" ? query.viewer.departmentId : query.department;
    if (departmentId) where.push({ departmentId });
  }

  if (query.authorId) where.push({ type: { not: PostType.CONFESSION } });

  return { AND: where };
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

  // Connections only: their named posts. Confessions are excluded - filtering them by author
  // would tell the viewer that a connection wrote them.
  let connectionFilter: Prisma.PostWhereInput = {};
  if (query.from === "connections") {
    const ids = await connectedUserIds(query.viewer.id);
    if (ids.length === 0) return { items: [], nextCursor: null, hasMore: false };
    connectionFilter = { authorId: { in: ids }, type: { not: PostType.CONFESSION } };
  }

  const rows = await prisma.post.findMany({
    where: {
      AND: [
        visibleTo(query.viewer),
        sectionFilter(query),
        connectionFilter,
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
/** The type-specific columns of a new post. Section comes from the type (POST: the client's pick). */
function typedColumns(body: CreatePostBody, image: ConfirmedPostImage | null) {
  const section = body.type === PostType.POST ? body.section : SECTION_OF_TYPE[body.type];

  switch (body.type) {
    case PostType.IMAGE:
      return {
        section,
        imageUrl: image!.url,
        imagePublicId: image!.publicId,
        imageWidth: image!.width,
        imageHeight: image!.height,
        imageAspect: aspectFromLabel(body.image.aspect),
        imageFormat: image!.format,
      };
    case PostType.MEETUP: {
      // A meetup with a start time removes itself 30 minutes after it (warning at the start).
      const eventAt = body.eventAt ? new Date(body.eventAt) : null;
      return {
        section,
        details: { meetupCategory: body.meetupCategory, location: body.location?.trim() || null },
        eventAt,
        spotsTotal: body.spots ?? null,
        ...(eventAt ? meetupSchedule(eventAt) : {}),
      };
    }
    case PostType.POLL:
    case PostType.QUIZ: {
      // Closes for voting at the author's chosen time, shows final results, then is removed.
      const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
      return { section, expiresAt, ...(expiresAt ? pollSchedule(expiresAt) : {}) };
    }
    case PostType.TEAM:
      return {
        section,
        details: {
          skills: body.skills,
          ...(body.purpose ? { purpose: body.purpose } : {}),
          ...(body.purpose === "OTHER" && body.purposeOther ? { purposeOther: body.purposeOther.trim() } : {}),
        },
        eventAt: body.eventAt ? new Date(body.eventAt) : null,
        spotsTotal: body.spots,
      };
    case PostType.HACKATHON:
      return {
        section,
        details: {
          mode: body.mode,
          currentMembers: body.currentMembers,
          teamSizeCap: body.teamSizeCap,
          rolesNeeded: body.rolesNeeded,
          skills: body.skills,
        },
        eventAt: new Date(body.eventAt),
        // Places still to fill; the post closes itself when they are taken.
        spotsTotal: body.teamSizeCap - body.currentMembers,
      };
    default:
      return { section };
  }
}

/**
 * Abuse guard for anonymous posting. Counted from the database (not an in-memory limiter), so
 * it survives restarts and cannot be dodged by deleting and reposting.
 */
async function assertConfessionAllowance(viewer: Viewer) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recent = await prisma.post.count({
    where: { authorId: viewer.id, type: PostType.CONFESSION, createdAt: { gte: since } },
  });
  if (recent >= CONFESSIONS_PER_DAY) {
    throw ApiError.tooManyRequests(`You can post up to ${CONFESSIONS_PER_DAY} confessions a day. Try again later.`);
  }
}

export async function createPost(viewer: Viewer, body: CreatePostBody) {
  if (body.type === PostType.CONFESSION) await assertConfessionAllowance(viewer);

  // The photo is confirmed with Cloudinary (ownership, format, size, exact shape) before any
  // row is written. If the write then fails, the asset is deleted, so nothing is left behind.
  const image =
    body.type === PostType.IMAGE
      ? await confirmPostImageUpload(body.image.publicId, viewer.id, body.image.aspect)
      : null;

  try {
    return await insertPost(viewer, body, image);
  } catch (error) {
    if (image) void destroyImage(image.publicId);
    throw error;
  }
}

async function insertPost(viewer: Viewer, body: CreatePostBody, image: ConfirmedPostImage | null) {
  const base = {
    authorId: viewer.id,
    universityId: viewer.universityId,
    type: body.type,
    category: body.category,
    title: body.title?.trim() || null,
    content: body.content.trim(),
    tags: body.tags ?? [],
    ...typedColumns(body, image),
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
  }, TX_OPTIONS);

  if (recipients.length > 0) {
    publish(recipients, { type: "notification.created", notificationType: NotificationType.ANNOUNCEMENT, postId });
  }

  void announceToConnections(viewer, { id: postId, type: body.type, section: base.section, audienceDepartmentId });

  return getPost(postId, viewer);
}

/**
 * Tells the author's connections that a new post exists, so their feeds pin it at the top until
 * they next refresh. Best effort, after the commit. Never for confessions - that would unmask
 * the author - and a department announcement only reaches connections who can see it.
 */
async function announceToConnections(
  viewer: Viewer,
  post: { id: string; type: PostType; section: PostSection; audienceDepartmentId: string | null },
) {
  if (isAnonymousType(post.type)) return;
  try {
    let recipients = await connectedUserIds(viewer.id);
    if (recipients.length === 0) return;
    if (post.audienceDepartmentId) {
      const inDepartment = await prisma.user.findMany({
        where: { id: { in: recipients }, departmentId: post.audienceDepartmentId },
        select: { id: true },
      });
      recipients = inDepartment.map((user) => user.id);
    }
    publish(recipients, { type: "post.created", postId: post.id, section: post.section, authorId: viewer.id });
  } catch (error) {
    logger.warn("Could not announce a new post to connections", { postId: post.id, error: (error as Error).message });
  }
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

/**
 * The author deletes their post (soft delete - it disappears). An admin (config/admin.ts)
 * deleting someone else's post *removes* it instead: it stays listed as a "Deleted by Admin"
 * tombstone with its content withheld. Removing an already removed post is a no-op.
 */
export async function deletePost(postId: string, requesterId: string) {
  const post = await prisma.post.findFirst({ where: { id: postId, isDeleted: false } });

  if (!post) throw ApiError.notFound("Post not found");

  if (post.authorId === requesterId) {
    await prisma.post.update({ where: { id: postId }, data: { isDeleted: true } });
  } else {
    const requester = await prisma.user.findUnique({ where: { id: requesterId }, select: { email: true } });
    if (!isAdminEmail(requester?.email)) throw ApiError.forbidden("You can only delete your own posts");
    if (post.removedByAdminAt) return;
    await prisma.post.update({ where: { id: postId }, data: { removedByAdminAt: new Date() } });
    // The author learns why their post shows "Deleted by Admin". No actor: the admin is not named.
    await notifyAuthor(post, null, NotificationType.POST_REMOVED);
  }

  // Posts are soft-deleted, but a deleted photo should not stay online. Best effort: a failed
  // destroy is logged and leaves an orphaned asset, never a broken delete.
  if (post.imagePublicId) void destroyImage(post.imagePublicId);
}

/**
 * Posts that do not exist, are deleted, or that the viewer may not see all answer 404 -
 * the same answer, so a department announcement's existence is not revealed to outsiders.
 */
async function assertPostVisible(postId: string, viewer: Viewer) {
  const post = await prisma.post.findFirst({
    where: { AND: [{ id: postId }, visibleTo(viewer)] },
    select: {
      id: true,
      type: true,
      authorId: true,
      status: true,
      eventAt: true,
      spotsTotal: true,
      participantCount: true,
      removedByAdminAt: true,
      expiresAt: true,
    },
  });
  if (!post) throw ApiError.notFound("Post not found");
  return post;
}

/**
 * A post that can still be interacted with: visible, and not removed by an admin. A removed
 * post stays readable as a tombstone, but nothing can be added to it (likes, votes, comments,
 * joins) - 409 with a sentence the app can show.
 */
async function assertPostWritable(postId: string, viewer: Viewer) {
  const post = await assertPostVisible(postId, viewer);
  if (post.removedByAdminAt) throw ApiError.conflict("This post was removed by an admin");
  return post;
}

/**
 * The join triggers raise check_violation with a sentence meant for people. Services check
 * every rule first; this turns the race that slips past those checks (the last place taken a
 * moment earlier) into the same 409 instead of a 500.
 */
const TRIGGER_MESSAGES = [
  "This post is full",
  "This post is closed",
  "This meetup has already happened",
  "You cannot join your own post",
];

function asTriggerConflict(error: unknown): ApiError | null {
  const message = error instanceof Error ? error.message : "";
  const known = TRIGGER_MESSAGES.find((text) => message.includes(text));
  return known ? ApiError.conflict(known) : null;
}

// ------------------------------------------------------------------------ likes / upranks
//
// Both are idempotent "set my state" calls (PUT to add, DELETE to remove), so a retried or
// repeated request cannot double count, and the counts are kept by triggers on the join
// tables. The primary key (postId, userId) makes a duplicate row impossible.

export async function setLike(postId: string, viewer: Viewer, liked: boolean) {
  const post = await assertPostWritable(postId, viewer);

  if (liked) {
    const created = await prisma.postLike.createMany({ data: [{ postId, userId: viewer.id }], skipDuplicates: true });
    // Only a new like is news: the author's "liked your post" row names the latest liker.
    if (created.count > 0 && post.authorId !== viewer.id) {
      await upsertNotification(prisma, {
        recipientId: post.authorId,
        actorId: viewer.id,
        type: NotificationType.POST_LIKED,
        postId,
      });
      publish([post.authorId], { type: "notification.created", notificationType: NotificationType.POST_LIKED, postId });
    }
  } else {
    await prisma.postLike.deleteMany({ where: { postId, userId: viewer.id } });
  }

  const updated = await prisma.post.findUniqueOrThrow({ where: { id: postId }, select: { likeCount: true } });
  return { postId, liked, likeCount: updated.likeCount };
}

export async function setUprank(postId: string, viewer: Viewer, upranked: boolean) {
  const post = await assertPostWritable(postId, viewer);

  if (upranked) {
    if (post.authorId === viewer.id) throw ApiError.forbidden("You cannot uprank your own post");
    const created = await prisma.postUprank.createMany({ data: [{ postId, userId: viewer.id }], skipDuplicates: true });
    if (created.count > 0) await notifyAuthor(post, viewer.id, NotificationType.POST_UPRANKED);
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
  const post = await assertPostWritable(postId, viewer);
  if (post.type !== PostType.POLL) throw ApiError.badRequest("This post is not a poll");
  if (isVotingClosed(post)) throw ApiError.conflict("This poll has ended");
  await assertOptionOf(postId, optionId);

  try {
    await prisma.pollVote.create({ data: { postId, userId: viewer.id, optionId } });
  } catch (error) {
    if (isUniqueViolation(error)) throw ApiError.conflict("You have already voted on this poll");
    throw error;
  }
  await notifyAuthor(post, viewer.id, NotificationType.POLL_VOTED);

  return getPost(postId, viewer);
}

/**
 * One attempt per user per quiz. Correctness is decided by a database trigger against
 * quiz_keys, not here and not by the client; the response reveals the answer only now
 * that the attempt exists.
 */
export async function answerQuiz(postId: string, viewer: Viewer, optionId: string) {
  const post = await assertPostWritable(postId, viewer);
  if (post.type !== PostType.QUIZ) throw ApiError.badRequest("This post is not a quiz");
  if (isVotingClosed(post)) throw ApiError.conflict("This quiz has ended");
  if (post.authorId === viewer.id) throw ApiError.forbidden("You cannot answer your own quiz");
  await assertOptionOf(postId, optionId);

  try {
    await prisma.quizAttempt.create({ data: { postId, userId: viewer.id, optionId } });
  } catch (error) {
    if (isUniqueViolation(error)) throw ApiError.conflict("You have already answered this quiz");
    throw error;
  }
  await notifyAuthor(post, viewer.id, NotificationType.POLL_VOTED);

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
/** On a confession every commenter is shown under a per-post alias. */
function commentContext(post: { type: PostType; authorId: string }, viewer: Viewer) {
  return {
    viewerId: viewer.id,
    anonymousPost: isAnonymousType(post.type) ? { postAuthorId: post.authorId } : null,
  };
}

export async function listComments(
  query: CommentQuery,
): Promise<Page<ReturnType<typeof serializeComment>>> {
  const post = await assertPostVisible(query.postId, query.viewer);
  const context = commentContext(post, query.viewer);

  // A post removed by an admin keeps no visible discussion.
  if (post.removedByAdminAt) return { items: [], nextCursor: null, hasMore: false };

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
    items: page.map((comment) => serializeComment(comment, context)),
    nextCursor: hasMore && last ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null,
    hasMore,
  };
}

export async function createComment(input: { postId: string; viewer: Viewer; content: string }) {
  const post = await assertPostWritable(input.postId, input.viewer);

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

  await notifyDiscussion(post, input.viewer.id);
  return serializeComment(comment, commentContext(post, input.viewer));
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

// -------------------------------------------------------------- meetups, teams, hackathons

/**
 * "I'm in" on a meetup (PUT to join, DELETE to leave - both idempotent). Team and hackathon
 * posts are joined through an accepted request instead. The trigger on post_participants is
 * the backstop for every rule checked here, including the last place being taken concurrently.
 */
export async function setParticipation(postId: string, viewer: Viewer, joined: boolean) {
  const post = await assertPostWritable(postId, viewer);
  if (!joined && REQUEST_TYPES.includes(post.type)) return leaveTeam(postId, viewer);
  if (post.type !== PostType.MEETUP) {
    throw ApiError.badRequest(
      REQUEST_TYPES.includes(post.type) ? "Send a request to join this team" : "This post cannot be joined",
    );
  }

  if (joined) {
    if (post.authorId === viewer.id) throw ApiError.forbidden("You cannot join your own meetup");
    const already = await prisma.postParticipant.findUnique({
      where: { postId_userId: { postId, userId: viewer.id } },
    });
    if (!already) {
      if (post.status !== PostStatus.OPEN) throw ApiError.conflict("This meetup is closed");
      if (isExpired(post)) throw ApiError.conflict("This meetup has already happened");
      if (post.spotsTotal !== null && post.participantCount >= post.spotsTotal) {
        throw ApiError.conflict("This meetup is full");
      }
      let created = 0;
      try {
        ({ count: created } = await prisma.postParticipant.createMany({
          data: [{ postId, userId: viewer.id }],
          skipDuplicates: true,
        }));
      } catch (error) {
        throw asTriggerConflict(error) ?? error;
      }
      if (created > 0) await notifyAuthor(post, viewer.id, NotificationType.MEETUP_JOINED);
    }
  } else {
    await prisma.postParticipant.deleteMany({ where: { postId, userId: viewer.id } });
  }

  return getPost(postId, viewer);
}

/**
 * An accepted member leaves a team / hackathon post: their request becomes WITHDRAWN (so they
 * can ask again) and their place frees up. If the team was full, the participants trigger
 * reopens it and cancels its pending automatic removal. Idempotent.
 */
async function leaveTeam(postId: string, viewer: Viewer) {
  const left = await prisma.$transaction(async (tx) => {
    const removed = await tx.postParticipant.deleteMany({ where: { postId, userId: viewer.id } });
    if (removed.count > 0) {
      await tx.joinRequest.updateMany({
        where: { postId, applicantId: viewer.id, status: JoinRequestStatus.ACCEPTED },
        data: { status: JoinRequestStatus.WITHDRAWN },
      });
    }
    return removed.count > 0;
  }, TX_OPTIONS);
  if (left) {
    const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true, authorId: true, type: true } });
    if (post) await notifyAuthor(post, viewer.id, NotificationType.TEAM_MEMBER_LEFT);
  }
  return getPost(postId, viewer);
}

/** The author closes a meetup, team call or hackathon team. Closing twice is harmless. */
export async function closePost(postId: string, viewer: Viewer) {
  const post = await assertPostWritable(postId, viewer);
  if (post.authorId !== viewer.id) throw ApiError.forbidden("Only the author can close this post");
  if (!JOINABLE_TYPES.includes(post.type)) throw ApiError.badRequest("This post cannot be closed");

  if (post.status !== PostStatus.CLOSED) {
    await prisma.post.update({ where: { id: postId }, data: { status: PostStatus.CLOSED } });
  }
  return getPost(postId, viewer);
}

/**
 * One Activity row per (recipient, type, post). A repeat - a second applicant to the same
 * post - refreshes that row (new actor, unread again, moved to the top) instead of being lost
 * to the unique key.
 */
export async function upsertNotification(
  tx: Pick<Prisma.TransactionClient, "$executeRaw">,
  input: { recipientId: string; actorId: string | null; type: NotificationType; postId: string },
) {
  await tx.$executeRaw`
    INSERT INTO "notifications" ("id", "recipientId", "actorId", "type", "postId", "createdAt")
    VALUES (gen_random_uuid(), ${input.recipientId}::uuid, ${input.actorId}::uuid,
            ${input.type}::"NotificationType", ${input.postId}::uuid, CURRENT_TIMESTAMP)
    ON CONFLICT ("recipientId", "type", "postId")
    DO UPDATE SET "actorId" = EXCLUDED."actorId", "createdAt" = EXCLUDED."createdAt", "readAt" = NULL`;
}

/**
 * Tell a post's author about something someone did to it (one refreshed row per post and type,
 * like likes). Nobody is notified about their own action. On a confession the actor is never
 * stored, so the row cannot unmask who interacted - or, from the other side, who wrote it.
 */
async function notifyAuthor(
  post: { id: string; authorId: string; type: PostType },
  actorId: string | null,
  type: NotificationType,
) {
  if (actorId === post.authorId) return;
  await upsertNotification(prisma, {
    recipientId: post.authorId,
    actorId: isAnonymousType(post.type) ? null : actorId,
    type,
    postId: post.id,
  });
  publish([post.authorId], { type: "notification.created", notificationType: type, postId: post.id });
}

/** How many earlier commenters a new comment notifies (most recent first). */
const DISCUSSION_NOTIFY_LIMIT = 100;

/**
 * A new comment: the author gets POST_COMMENTED, and everyone else who already commented gets
 * DISCUSSION_REPLY (one refreshed row per post each). Set-based, one statement.
 */
async function notifyDiscussion(post: { id: string; authorId: string; type: PostType }, commenterId: string) {
  await notifyAuthor(post, commenterId, NotificationType.POST_COMMENTED);

  const actorId = isAnonymousType(post.type) ? null : commenterId;
  const rows = await prisma.$queryRaw<{ recipientId: string }[]>`
    INSERT INTO "notifications" ("id", "recipientId", "actorId", "type", "postId", "createdAt")
    SELECT gen_random_uuid(), c."authorId", ${actorId}::uuid, ${NotificationType.DISCUSSION_REPLY}::"NotificationType",
           ${post.id}::uuid, CURRENT_TIMESTAMP
      FROM (
        SELECT "authorId", max("createdAt") AS last
          FROM "comments"
         WHERE "postId" = ${post.id}::uuid AND "isDeleted" = false
           AND "authorId" <> ${commenterId}::uuid AND "authorId" <> ${post.authorId}::uuid
         GROUP BY "authorId"
         ORDER BY last DESC
         LIMIT ${DISCUSSION_NOTIFY_LIMIT}
      ) c
      JOIN "users" u ON u."id" = c."authorId" AND u."isActive" = true
    ON CONFLICT ("recipientId", "type", "postId")
    DO UPDATE SET "actorId" = EXCLUDED."actorId", "createdAt" = EXCLUDED."createdAt", "readAt" = NULL
    RETURNING "recipientId"`;
  if (rows.length > 0) {
    publish(
      rows.map((row) => row.recipientId),
      { type: "notification.created", notificationType: NotificationType.DISCUSSION_REPLY, postId: post.id },
    );
  }
}

async function assertRequestablePost(postId: string, viewer: Viewer) {
  const post = await assertPostWritable(postId, viewer);
  if (!REQUEST_TYPES.includes(post.type)) throw ApiError.badRequest("This post does not take join requests");
  return post;
}

/**
 * "I have these skills" / "Request to join". One request per person per post; a withdrawn one
 * can be sent again, a declined one cannot. The author is told through Activity.
 */
export async function requestToJoin(postId: string, viewer: Viewer, body: JoinRequestBody) {
  const post = await assertRequestablePost(postId, viewer);
  if (post.authorId === viewer.id) throw ApiError.forbidden("This is your own post");
  if (post.status !== PostStatus.OPEN) throw ApiError.conflict("This team is no longer looking for people");

  const existing = await prisma.joinRequest.findUnique({
    where: { postId_applicantId: { postId, applicantId: viewer.id } },
  });
  if (existing && existing.status !== JoinRequestStatus.WITHDRAWN) {
    const reason: Record<JoinRequestStatus, string> = {
      PENDING: "You have already asked to join",
      ACCEPTED: "You are already on this team",
      DECLINED: "The author has already answered your request",
      WITHDRAWN: "",
    };
    throw ApiError.conflict(reason[existing.status]);
  }

  const data = { message: body.message.trim(), skills: body.skills };
  try {
    await prisma.$transaction(async (tx) => {
      if (existing) {
        // Conditional, so two resends at once cannot both reopen it.
        const reopened = await tx.joinRequest.updateMany({
          where: { id: existing.id, status: JoinRequestStatus.WITHDRAWN },
          data: { ...data, status: JoinRequestStatus.PENDING, respondedAt: null },
        });
        if (reopened.count === 0) throw ApiError.conflict("You have already asked to join");
      } else {
        await tx.joinRequest.create({ data: { ...data, postId, applicantId: viewer.id } });
      }
      await upsertNotification(tx, {
        recipientId: post.authorId,
        actorId: viewer.id,
        type: NotificationType.JOIN_REQUEST,
        postId,
      });
    }, TX_OPTIONS);
  } catch (error) {
    if (isUniqueViolation(error)) throw ApiError.conflict("You have already asked to join");
    throw error;
  }

  publish([post.authorId], { type: "notification.created", notificationType: NotificationType.JOIN_REQUEST, postId });
  return getPost(postId, viewer);
}

export async function withdrawJoinRequest(postId: string, viewer: Viewer) {
  await assertRequestablePost(postId, viewer);
  const result = await prisma.joinRequest.updateMany({
    where: { postId, applicantId: viewer.id, status: JoinRequestStatus.PENDING },
    data: { status: JoinRequestStatus.WITHDRAWN },
  });
  if (result.count === 0) throw ApiError.notFound("You have no pending request on this post");
  return getPost(postId, viewer);
}

/** The author's inbox for one post: pending first, then answered. Withdrawn ones are left out. */
export async function listJoinRequests(postId: string, viewer: Viewer) {
  const post = await assertRequestablePost(postId, viewer);
  if (post.authorId !== viewer.id) throw ApiError.forbidden("Only the author can see the requests");

  const requests = await prisma.joinRequest.findMany({
    where: { postId, status: { not: JoinRequestStatus.WITHDRAWN } },
    include: { applicant: { include: { department: true } } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });

  const order: Record<JoinRequestStatus, number> = { PENDING: 0, ACCEPTED: 1, DECLINED: 2, WITHDRAWN: 3 };
  return requests.sort((a, b) => order[a.status] - order[b.status]).map(serializeJoinRequest);
}

/**
 * Accept or decline. Accepting makes the applicant a member in the same transaction; the
 * participants trigger refuses a closed or full post (and closes it when the last place goes),
 * so concurrent accepts can never overfill a team. Only a PENDING request can be answered.
 */
export async function respondToJoinRequest(requestId: string, viewer: Viewer, accept: boolean) {
  const request = await prisma.joinRequest.findUnique({ where: { id: requestId } });
  if (!request) throw ApiError.notFound("Request not found");

  const post = await assertRequestablePost(request.postId, viewer);
  if (post.authorId !== viewer.id) throw ApiError.notFound("Request not found");
  if (request.status !== JoinRequestStatus.PENDING) throw ApiError.conflict("This request has already been answered");
  if (accept && post.status !== PostStatus.OPEN) throw ApiError.conflict("This post is closed");

  let becameFull = false;
  try {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.joinRequest.updateMany({
        where: { id: requestId, status: JoinRequestStatus.PENDING },
        data: {
          status: accept ? JoinRequestStatus.ACCEPTED : JoinRequestStatus.DECLINED,
          respondedAt: new Date(),
        },
      });
      if (claimed.count === 0) throw ApiError.conflict("This request has already been answered");

      if (accept) {
        await tx.postParticipant.create({ data: { postId: request.postId, userId: request.applicantId } });
        await upsertNotification(tx, {
          recipientId: request.applicantId,
          actorId: viewer.id,
          type: NotificationType.JOIN_ACCEPTED,
          postId: request.postId,
        });
        // That was the last place: the trigger closed the post and started its one-hour removal
        // timer. Tell the author (the newest member is the actor - never the author themselves).
        const after = await tx.post.findUniqueOrThrow({ where: { id: request.postId }, select: { fullAt: true } });
        if (after.fullAt) {
          await upsertNotification(tx, {
            recipientId: viewer.id,
            actorId: request.applicantId,
            type: NotificationType.TEAM_FULL,
            postId: request.postId,
          });
          becameFull = true;
        }
      }
    }, TX_OPTIONS);
  } catch (error) {
    throw asTriggerConflict(error) ?? error;
  }

  if (accept) {
    publish([request.applicantId], {
      type: "notification.created",
      notificationType: NotificationType.JOIN_ACCEPTED,
      postId: request.postId,
    });
  } else {
    await upsertNotification(prisma, {
      recipientId: request.applicantId,
      actorId: viewer.id,
      type: NotificationType.JOIN_DECLINED,
      postId: request.postId,
    });
    publish([request.applicantId], {
      type: "notification.created",
      notificationType: NotificationType.JOIN_DECLINED,
      postId: request.postId,
    });
  }
  if (becameFull) {
    publish([viewer.id], { type: "notification.created", notificationType: NotificationType.TEAM_FULL, postId: request.postId });
  }
  logger.info("Join request answered", { requestId, accepted: accept });

  const [requests, updatedPost] = await Promise.all([
    listJoinRequests(request.postId, viewer),
    getPost(request.postId, viewer),
  ]);
  return { requests, post: updatedPost };
}
