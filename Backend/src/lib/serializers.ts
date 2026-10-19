import type {
  Branch,
  Comment,
  Conversation,
  ConversationMember,
  Department,
  Message,
  MessageRequest,
  Notification,
  Post,
  PostOption,
  University,
  User,
  UserConsent,
} from "../generated/prisma/client";
import crypto from "node:crypto";
import { env } from "../config/env";
import {
  ImageAspect,
  PostSection,
  type ConnectionStatus,
  PostStatus,
  PostType,
  UserRole,
  type ConversationRole,
  type JoinRequestStatus,
} from "../generated/prisma/enums";
import { isAdminEmail } from "../config/admin";
import { LEGAL_VERSIONS } from "../config/legal";

type UserWithRelations = User & {
  university?: University | null;
  department?: Department | null;
  branch?: Branch | null;
  /** Newest first; only the first row is read. Load it wherever the own user is serialized. */
  consents?: UserConsent[];
};

/**
 * The account's newest Terms / Privacy consent against the versions currently in force. `required`
 * sends the app to its consent screen (never shown to anyone but the account itself).
 */
export function serializeConsent(latest: UserConsent | null | undefined) {
  const upToDate =
    !!latest &&
    latest.termsVersion === LEGAL_VERSIONS.terms &&
    latest.privacyVersion === LEGAL_VERSIONS.privacy &&
    latest.ageConfirmed;
  return {
    required: !upToDate,
    current: { termsVersion: LEGAL_VERSIONS.terms, privacyVersion: LEGAL_VERSIONS.privacy },
    accepted: latest
      ? {
          termsVersion: latest.termsVersion,
          privacyVersion: latest.privacyVersion,
          acceptedAt: latest.acceptedAt.toISOString(),
        }
      : null,
  };
}

function serializeBranch(branch: Branch | null | undefined) {
  return branch ? { id: branch.id, name: branch.name, shortName: branch.shortName } : null;
}

/** Postgres DATE comes back as a Date at UTC midnight; the wire format is YYYY-MM-DD. */
function toDateOnly(date: Date | null): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

/**
 * Registration is finished once it has been saved with everything the account's role
 * requires. Accounts saved before a requirement existed (prefix and designation for faculty)
 * are sent back to registration to add it.
 *
 * A picture is deliberately NOT one of those requirements (18 Oct 2026): members asked not to
 * be forced to upload one, and the two built-in avatars - and failing those, the initials -
 * mean every member has a picture without one. Never add an avatar check back here.
 */
export function isProfileComplete(user: UserWithRelations): boolean {
  if (user.profileCompletedAt === null) return false;
  // Placeholder universities (legacy unverified accounts) have no departments to pick.
  if (user.departmentId === null && user.university?.isPlaceholder !== true) return false;
  if (user.role === UserRole.FACULTY) return user.namePrefix !== null && user.designation !== null;
  return true;
}

/** A registered student without a date of birth (required for students since 6 Oct 2026). */
export function needsDateOfBirth(user: Pick<User, "role" | "dateOfBirth" | "profileCompletedAt">): boolean {
  return user.role === UserRole.STUDENT && user.dateOfBirth === null && user.profileCompletedAt !== null;
}

/** The signed-in user's own view. Date of birth and gender appear only here. */
export function serializeUser(user: UserWithRelations) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    avatarPreset: user.avatarPreset,
    bio: user.bio,
    role: user.role,
    verificationStatus: user.verificationStatus,
    authProviders: user.authProviders,
    dateOfBirth: toDateOnly(user.dateOfBirth),
    gender: user.gender,
    branch: serializeBranch(user.branch),
    namePrefix: user.namePrefix,
    designation: user.designation,
    profileCompletedAt: user.profileCompletedAt?.toISOString() ?? null,
    profileComplete: isProfileComplete(user),
    /**
     * Date of birth became required for students on 6 Oct 2026. Accounts registered before then
     * are not locked out - the app asks them to add it, and this says when to ask.
     */
    needsDateOfBirth: needsDateOfBirth(user),
    isAdmin: isAdminEmail(user.email),
    consent: serializeConsent(user.consents?.[0]),
    createdAt: user.createdAt.toISOString(),
    university: user.university
      ? { id: user.university.id, name: user.university.name, shortName: user.university.shortName }
      : { id: user.universityId },
    department: user.department
      ? { id: user.department.id, name: user.department.name, shortName: user.department.shortName }
      : null,
  };
}

export function serializeAuthor(user: UserWithRelations) {
  return {
    id: user.id,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    avatarPreset: user.avatarPreset,
    role: user.role,
    verificationStatus: user.verificationStatus,
    /** Derived from the email server-side (config/admin.ts); the email itself is never sent. */
    isAdmin: isAdminEmail(user.email),
    namePrefix: user.namePrefix,
    designation: user.designation,
    department: user.department
      ? { id: user.department.id, shortName: user.department.shortName }
      : null,
  };
}

/** What the signed-in viewer has done to a post. Loaded in batches for a whole feed page. */
export interface PostViewerState {
  viewerId: string;
  liked: boolean;
  upranked: boolean;
  pollVoteOptionId: string | null;
  quizAnswer: { optionId: string; isCorrect: boolean } | null;
  /**
   * A quiz's correct option. Callers load it only for quizzes the viewer wrote or has
   * already answered; it is null everywhere else, so the answer cannot leak before an attempt.
   */
  quizCorrectOptionId: string | null;
  /** Meetup: the viewer said "I'm in". Team / hackathon: the viewer is an accepted member. */
  joined?: boolean;
  /** Team / hackathon: the viewer's own join request, if any. */
  myJoinRequest?: { id: string; status: JoinRequestStatus } | null;
  /** Team / hackathon, author only: requests waiting for an answer. */
  pendingJoinRequests?: number;
  /** The viewer and the post's author are connected (never set for anonymous posts). */
  authorIsConnection?: boolean;
}

type PostWithAuthor = Post & {
  author: UserWithRelations;
  audienceDepartment?: Department | null;
  department?: Department | null;
  options?: PostOption[];
  /** The first few participants, oldest first (for the avatar row). */
  participants?: { user: User }[];
};

/** Types whose author is never revealed to anyone, in any response. */
export function isAnonymousType(type: PostType): boolean {
  return type === PostType.CONFESSION;
}

export const JOINABLE_TYPES: PostType[] = [PostType.MEETUP, PostType.TEAM, PostType.HACKATHON];
export const REQUEST_TYPES: PostType[] = [PostType.TEAM, PostType.HACKATHON];

const ASPECT_LABEL: Record<ImageAspect, "1:1" | "4:5"> = {
  [ImageAspect.SQUARE]: "1:1",
  [ImageAspect.PORTRAIT]: "4:5",
};

export function aspectFromLabel(label: "1:1" | "4:5"): ImageAspect {
  return label === "1:1" ? ImageAspect.SQUARE : ImageAspect.PORTRAIT;
}

/** A meetup whose time has passed is over (it "has started"), whatever its status says. */
export function isExpired(post: Pick<Post, "type" | "eventAt">, now = new Date()): boolean {
  return post.type === PostType.MEETUP && post.eventAt !== null && post.eventAt.getTime() < now.getTime();
}

/** A poll or quiz whose voting window has closed: no more votes, final results for everyone. */
export function isVotingClosed(post: Pick<Post, "type" | "expiresAt">, now = new Date()): boolean {
  return (
    (post.type === PostType.POLL || post.type === PostType.QUIZ) &&
    post.expiresAt !== null &&
    post.expiresAt.getTime() <= now.getTime()
  );
}

function serializeOptions(options: PostOption[], showCounts: boolean) {
  return [...options]
    .sort((a, b) => a.position - b.position)
    .map((option) => ({
      id: option.id,
      text: option.text,
      position: option.position,
      voteCount: showCounts ? option.voteCount : null,
    }));
}

export function serializePost(post: PostWithAuthor, viewer: PostViewerState) {
  const isAuthor = post.authorId === viewer.viewerId;
  const options = post.options ?? [];
  const totalVotes = options.reduce((sum, option) => sum + option.voteCount, 0);

  // Poll results show once you have voted (or wrote the poll), and to everyone once voting
  // has closed. Before that the options carry no counts - only the total, which is true and
  // says nothing about the split.
  const votingClosed = isVotingClosed(post);
  const pollResultsVisible = isAuthor || viewer.pollVoteOptionId !== null || votingClosed;
  // Quiz results - including which option is correct - only after an attempt, to the author,
  // or once the quiz has closed.
  const quizResultsVisible = isAuthor || viewer.quizAnswer !== null || votingClosed;

  const anonymous = isAnonymousType(post.type);
  const expired = isExpired(post);
  const spotsLeft = post.spotsTotal === null ? null : Math.max(post.spotsTotal - post.participantCount, 0);

  const serialized = {
    id: post.id,
    type: post.type,
    section: post.section,
    category: post.category,
    title: post.title,
    content: post.content,
    tags: post.tags,
    likeCount: post.likeCount,
    uprankCount: post.uprankCount,
    commentCount: post.commentCount,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
    /**
     * Null for confessions - for everyone, the author included (they get viewer.isAuthor).
     * The author's id, name and photo are never put in the payload, not only hidden in the UI.
     */
    author: anonymous ? null : serializeAuthor(post.author),
    anonymous,
    /** UniLearn only: the author's department at the time of posting. */
    department:
      post.section === PostSection.UNILEARN && post.department
        ? { id: post.department.id, name: post.department.name, shortName: post.department.shortName }
        : null,
    status: post.status,
    eventAt: post.eventAt?.toISOString() ?? null,
    /** Meetups: the start time has passed ("Event has started"). */
    expired,
    /** Polls and quizzes: when voting closes (null = never). */
    expiresAt: post.expiresAt?.toISOString() ?? null,
    /** When this post will be removed automatically (null = it will not be). */
    autoDeleteAt: post.autoDeleteAt?.toISOString() ?? null,
    details: (post.details ?? null) as Record<string, unknown> | null,
    image:
      post.imageUrl && post.imageAspect && post.imageWidth && post.imageHeight
        ? {
            url: post.imageUrl,
            width: post.imageWidth,
            height: post.imageHeight,
            aspect: ASPECT_LABEL[post.imageAspect],
          }
        : null,
    participation: JOINABLE_TYPES.includes(post.type)
      ? {
          count: post.participantCount,
          spotsTotal: post.spotsTotal,
          spotsLeft,
          joined: viewer.joined ?? false,
          open: post.status === PostStatus.OPEN && !expired && spotsLeft !== 0,
          preview: (post.participants ?? []).map((participant) => serializeParticipant(participant.user)),
        }
      : null,
    joinRequests: REQUEST_TYPES.includes(post.type)
      ? {
          mine: viewer.myJoinRequest ?? null,
          pendingCount: isAuthor ? (viewer.pendingJoinRequests ?? 0) : null,
        }
      : null,
    audience: post.audience,
    audienceDepartment: post.audienceDepartment
      ? {
          id: post.audienceDepartment.id,
          name: post.audienceDepartment.name,
          shortName: post.audienceDepartment.shortName,
        }
      : null,
    viewer: {
      liked: viewer.liked,
      upranked: viewer.upranked,
      isAuthor,
      /** Drives the "connection" badge next to the author's name. Always false on confessions. */
      isConnection: !anonymous && !isAuthor && (viewer.authorIsConnection ?? false),
    },
    poll:
      post.type === PostType.POLL
        ? {
            options: serializeOptions(options, pollResultsVisible),
            totalVotes,
            myVoteOptionId: viewer.pollVoteOptionId,
            resultsVisible: pollResultsVisible,
            closed: votingClosed,
          }
        : null,
    quiz:
      post.type === PostType.QUIZ
        ? {
            options: serializeOptions(options, quizResultsVisible),
            totalAnswers: totalVotes,
            myAnswer: viewer.quizAnswer,
            resultsVisible: quizResultsVisible,
            correctOptionId: quizResultsVisible ? viewer.quizCorrectOptionId : null,
            closed: votingClosed,
          }
        : null,
    removedByAdmin: false,
  };

  // Removed by an admin: a tombstone. Who posted it and when stay; everything the post said
  // (text, photo, options, details, tags) is withheld from the payload, not only hidden.
  if (post.removedByAdminAt) {
    return {
      ...serialized,
      title: null,
      content: "",
      tags: [],
      image: null,
      details: null,
      poll: null,
      quiz: null,
      participation: null,
      joinRequests: null,
      removedByAdmin: true,
    };
  }
  return serialized;
}

type CommentWithAuthor = Comment & { author: UserWithRelations };

const ALIAS_ADJECTIVES = [
  "Quiet", "Curious", "Sleepy", "Brave", "Clever", "Gentle", "Swift", "Lucky", "Witty", "Calm",
  "Bold", "Shy", "Sunny", "Misty", "Cosmic", "Silent", "Jolly", "Mellow", "Nimble", "Wise",
] as const;
const ALIAS_ANIMALS = [
  "Owl", "Fox", "Panda", "Otter", "Koala", "Falcon", "Tiger", "Dolphin", "Raven", "Lynx",
  "Heron", "Badger", "Gecko", "Moose", "Lemur", "Sparrow", "Turtle", "Wolf", "Yak", "Robin",
] as const;

/**
 * A commenter's name on one confession, e.g. "Curious Otter 12". Stable within the post (so
 * a thread reads as a conversation), different on every other post, and derived with a keyed
 * hash so it cannot be turned back into a user id.
 */
export function anonymousAlias(postId: string, userId: string): string {
  const digest = crypto
    .createHmac("sha256", env.JWT_ACCESS_SECRET)
    .update(`anon-alias:${postId}:${userId}`)
    .digest();
  const adjective = ALIAS_ADJECTIVES[digest[0]! % ALIAS_ADJECTIVES.length];
  const animal = ALIAS_ANIMALS[digest[1]! % ALIAS_ANIMALS.length];
  return `${adjective} ${animal} ${(digest.readUInt16BE(2) % 99) + 1}`;
}

export interface CommentContext {
  viewerId: string;
  /** Set when the post is anonymous: its comments are then anonymous too. */
  anonymousPost?: { postAuthorId: string } | null;
}

/**
 * Without a context this is the original shape. With one it adds `isMine`, and on an
 * anonymous post replaces the author with a per-post alias (the post's own author is "Author").
 */
export function serializeComment(comment: CommentWithAuthor, context?: CommentContext) {
  const base = {
    id: comment.id,
    postId: comment.postId,
    content: comment.content,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
  };

  if (context?.anonymousPost) {
    const isPostAuthor = comment.authorId === context.anonymousPost.postAuthorId;
    return {
      ...base,
      author: null,
      anonymous: {
        alias: isPostAuthor ? "Author" : anonymousAlias(comment.postId, comment.authorId),
        isPostAuthor,
      },
      isMine: comment.authorId === context.viewerId,
    };
  }

  return {
    ...base,
    author: serializeAuthor(comment.author),
    anonymous: null,
    isMine: context ? comment.authorId === context.viewerId : undefined,
  };
}

type JoinRequestWithApplicant = {
  id: string;
  postId: string;
  message: string;
  skills: string[];
  status: JoinRequestStatus;
  createdAt: Date;
  respondedAt: Date | null;
  applicant: UserWithRelations;
};

/** A join request as its post's author (or the applicant) sees it. */
export function serializeJoinRequest(request: JoinRequestWithApplicant) {
  return {
    id: request.id,
    postId: request.postId,
    message: request.message,
    skills: request.skills,
    status: request.status,
    createdAt: request.createdAt.toISOString(),
    respondedAt: request.respondedAt?.toISOString() ?? null,
    applicant: serializeAuthor(request.applicant),
  };
}

export function serializeUniversity(university: University & { departments?: Department[] }) {
  return {
    id: university.id,
    name: university.name,
    shortName: university.shortName,
    emailDomains: university.emailDomains,
    facultyEmailDomains: university.facultyEmailDomains,
    city: university.city,
    state: university.state,
    country: university.country,
    isPlaceholder: university.isPlaceholder,
    departments: university.departments?.map((department) => ({
      id: department.id,
      name: department.name,
      shortName: department.shortName,
    })),
  };
}

/**
 * Another user as seen by a signed-in member: enough to recognise and find them, never
 * their email address (which is a student registration number).
 */
export function serializeUserCard(user: UserWithRelations) {
  return {
    id: user.id,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    avatarPreset: user.avatarPreset,
    role: user.role,
    verificationStatus: user.verificationStatus,
    isAdmin: isAdminEmail(user.email),
    branch: serializeBranch(user.branch),
    namePrefix: user.namePrefix,
    designation: user.designation,
    university: user.university
      ? { id: user.university.id, name: user.university.name, shortName: user.university.shortName }
      : { id: user.universityId },
    department: user.department
      ? { id: user.department.id, name: user.department.name, shortName: user.department.shortName }
      : null,
  };
}

export function serializeUserProfile(user: UserWithRelations) {
  return {
    ...serializeUserCard(user),
    bio: user.bio,
    createdAt: user.createdAt.toISOString(),
  };
}

/** The minimal identity shown next to a chat message or in a member list. */
export function serializeParticipant(user: User) {
  return {
    id: user.id,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    avatarPreset: user.avatarPreset,
    role: user.role,
    verificationStatus: user.verificationStatus,
    isAdmin: isAdminEmail(user.email),
  };
}

type MessageWithSender = Message & { sender: User };

export function serializeMessage(message: MessageWithSender) {
  return {
    id: message.id,
    conversationId: message.conversationId,
    content: message.content,
    createdAt: message.createdAt.toISOString(),
    sender: serializeParticipant(message.sender),
  };
}

export interface ConversationSummaryInput {
  conversation: Conversation;
  viewerRole: ConversationRole;
  memberCount: number;
  /** The other participant of a DIRECT conversation; null for groups. */
  otherUser: User | null;
  lastMessage: MessageWithSender | null;
  unreadCount: number;
}

/** One inbox row: a direct chat is shown as the other person, a group by its name. */
export function serializeConversationSummary(input: ConversationSummaryInput) {
  const { conversation, lastMessage } = input;

  return {
    id: conversation.id,
    type: conversation.type,
    name: conversation.name,
    createdById: conversation.createdById,
    createdAt: conversation.createdAt.toISOString(),
    lastActivityAt: conversation.lastActivityAt.toISOString(),
    memberCount: input.memberCount,
    myRole: input.viewerRole,
    otherUser: input.otherUser ? serializeParticipant(input.otherUser) : null,
    lastMessage: lastMessage
      ? {
          id: lastMessage.id,
          content: lastMessage.content,
          createdAt: lastMessage.createdAt.toISOString(),
          senderId: lastMessage.senderId,
          senderName: lastMessage.sender.fullName,
        }
      : null,
    unreadCount: input.unreadCount,
  };
}

export function serializeConversationDetail(
  input: ConversationSummaryInput,
  members: (ConversationMember & { user: User })[],
) {
  return {
    ...serializeConversationSummary(input),
    members: [...members]
      .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())
      .map((member) => ({
        user: serializeParticipant(member.user),
        role: member.role,
        joinedAt: member.joinedAt.toISOString(),
      })),
  };
}

type RequestWithUsers = MessageRequest & { sender: User; receiver: User };

export function serializeMessageRequest(request: RequestWithUsers) {
  return {
    id: request.id,
    status: request.status,
    initialMessage: request.initialMessage,
    conversationId: request.conversationId,
    createdAt: request.createdAt.toISOString(),
    respondedAt: request.respondedAt?.toISOString() ?? null,
    sender: serializeParticipant(request.sender),
    receiver: serializeParticipant(request.receiver),
  };
}

type NotificationWithRelations = Notification & {
  actor: UserWithRelations | null;
  post: (Post & { audienceDepartment?: Department | null }) | null;
  connection: { id: string; status: ConnectionStatus } | null;
};

/**
 * One Activity-tab row. Carries enough to render the row and open what it is about: who, what,
 * for whom, and when. A row is about a post (fetched through the normal post route) or about a
 * connection (`post` is null) - clients that predate connections never receive the latter
 * (see notification.service.ts).
 */
export function serializeNotification(notification: NotificationWithRelations) {
  const { post } = notification;
  return {
    id: notification.id,
    type: notification.type,
    createdAt: notification.createdAt.toISOString(),
    readAt: notification.readAt?.toISOString() ?? null,
    actor: notification.actor ? serializeAuthor(notification.actor) : null,
    post: post
      ? {
          id: post.id,
          type: post.type,
          title: post.removedByAdminAt ? null : post.title,
          section: post.section,
          excerpt: post.removedByAdminAt
            ? "Deleted by Admin"
            : post.content.length > 160
              ? `${post.content.slice(0, 157)}...`
              : post.content,
          audience: post.audience,
          audienceDepartment: post.audienceDepartment
            ? {
                id: post.audienceDepartment.id,
                name: post.audienceDepartment.name,
                shortName: post.audienceDepartment.shortName,
              }
            : null,
          /** Removed (by its author or automatically): the row stays, but there is nothing to open. */
          deleted: post.isDeleted,
          autoDeleteAt: post.autoDeleteAt?.toISOString() ?? null,
        }
      : null,
    connection: notification.connection
      ? { id: notification.connection.id, status: notification.connection.status }
      : null,
  };
}
