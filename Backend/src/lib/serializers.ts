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
} from "../generated/prisma/client";
import { env } from "../config/env";
import { PostType, UserRole, type ConversationRole } from "../generated/prisma/enums";

type UserWithRelations = User & {
  university?: University | null;
  department?: Department | null;
  branch?: Branch | null;
};

function serializeBranch(branch: Branch | null | undefined) {
  return branch ? { id: branch.id, name: branch.name, shortName: branch.shortName } : null;
}

/** Postgres DATE comes back as a Date at UTC midnight; the wire format is YYYY-MM-DD. */
function toDateOnly(date: Date | null): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

/**
 * Registration is finished once it has been saved with everything the account's role
 * requires - and, when photo upload is available, the account has a photo. Accounts saved
 * before a requirement existed (a photo once uploads were switched on, prefix and
 * designation for faculty) are sent back to registration to add it.
 */
export function isProfileComplete(user: UserWithRelations): boolean {
  if (user.profileCompletedAt === null) return false;
  if (env.photoUploadsEnabled && user.avatarUrl === null) return false;
  // Placeholder universities (legacy unverified accounts) have no departments to pick.
  if (user.departmentId === null && user.university?.isPlaceholder !== true) return false;
  if (user.role === UserRole.FACULTY) return user.namePrefix !== null && user.designation !== null;
  return true;
}

/** The signed-in user's own view. Date of birth and gender appear only here. */
export function serializeUser(user: UserWithRelations) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    role: user.role,
    verificationStatus: user.verificationStatus,
    graduationYear: user.graduationYear,
    authProviders: user.authProviders,
    dateOfBirth: toDateOnly(user.dateOfBirth),
    gender: user.gender,
    branch: serializeBranch(user.branch),
    namePrefix: user.namePrefix,
    designation: user.designation,
    profileCompletedAt: user.profileCompletedAt?.toISOString() ?? null,
    profileComplete: isProfileComplete(user),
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
    role: user.role,
    verificationStatus: user.verificationStatus,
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
}

type PostWithAuthor = Post & {
  author: UserWithRelations;
  audienceDepartment?: Department | null;
  options?: PostOption[];
};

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

  // Poll results show once you have voted (or wrote the poll). Before that the options
  // carry no counts - only the total, which is true and says nothing about the split.
  const pollResultsVisible = isAuthor || viewer.pollVoteOptionId !== null;
  // Quiz results - including which option is correct - only after an attempt, or to the author.
  const quizResultsVisible = isAuthor || viewer.quizAnswer !== null;

  return {
    id: post.id,
    type: post.type,
    category: post.category,
    title: post.title,
    content: post.content,
    tags: post.tags,
    likeCount: post.likeCount,
    uprankCount: post.uprankCount,
    commentCount: post.commentCount,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
    author: serializeAuthor(post.author),
    audience: post.audience,
    audienceDepartment: post.audienceDepartment
      ? {
          id: post.audienceDepartment.id,
          name: post.audienceDepartment.name,
          shortName: post.audienceDepartment.shortName,
        }
      : null,
    viewer: { liked: viewer.liked, upranked: viewer.upranked, isAuthor },
    poll:
      post.type === PostType.POLL
        ? {
            options: serializeOptions(options, pollResultsVisible),
            totalVotes,
            myVoteOptionId: viewer.pollVoteOptionId,
            resultsVisible: pollResultsVisible,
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
          }
        : null,
  };
}

type CommentWithAuthor = Comment & { author: UserWithRelations };

export function serializeComment(comment: CommentWithAuthor) {
  return {
    id: comment.id,
    postId: comment.postId,
    content: comment.content,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
    author: serializeAuthor(comment.author),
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
    role: user.role,
    verificationStatus: user.verificationStatus,
    graduationYear: user.graduationYear,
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
    role: user.role,
    verificationStatus: user.verificationStatus,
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
  post: Post & { audienceDepartment?: Department | null };
};

/**
 * One Activity-tab row. Carries enough to render the row and open the post: who, what,
 * for whom, and when - the post itself is fetched through the normal post route.
 */
export function serializeNotification(notification: NotificationWithRelations) {
  const { post } = notification;
  return {
    id: notification.id,
    type: notification.type,
    createdAt: notification.createdAt.toISOString(),
    readAt: notification.readAt?.toISOString() ?? null,
    actor: notification.actor ? serializeAuthor(notification.actor) : null,
    post: {
      id: post.id,
      type: post.type,
      title: post.title,
      excerpt: post.content.length > 160 ? `${post.content.slice(0, 157)}...` : post.content,
      audience: post.audience,
      audienceDepartment: post.audienceDepartment
        ? {
            id: post.audienceDepartment.id,
            name: post.audienceDepartment.name,
            shortName: post.audienceDepartment.shortName,
          }
        : null,
    },
  };
}
