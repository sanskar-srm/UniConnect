/**
 * Wire types. These mirror the UniConnect API responses exactly - if a field is not
 * here, the server does not send it, and the UI must not invent it.
 */

export type UserRole = 'STUDENT' | 'FACULTY' | 'ALUMNI';

export type VerificationStatus =
  | 'PENDING_OTP'
  | 'VERIFIED_STUDENT'
  | 'VERIFIED_FACULTY'
  | 'PENDING_MANUAL_VERIFICATION'
  | 'REJECTED';

export type AuthProvider = 'EMAIL' | 'GOOGLE';

export type Gender = 'MALE' | 'FEMALE' | 'NON_BINARY' | 'PREFER_NOT_TO_SAY';

/** The two roles a profile can be set up as. ALUMNI exists server-side but is not offered. */
export type ProfileRole = Extract<UserRole, 'STUDENT' | 'FACULTY'>;

/** Faculty registration fields. */
export type NamePrefix = 'MR' | 'MS' | 'DR' | 'PROF';
export type FacultyDesignation = 'ASSISTANT_PROFESSOR' | 'ASSOCIATE_PROFESSOR' | 'HOD' | 'DEAN';

/** What kind of post it is. The topic is the separate `category`. */
export type PostType =
  | 'POST'
  | 'POLL'
  | 'QUIZ'
  | 'ANNOUNCEMENT'
  | 'IMAGE'
  | 'MEETUP'
  | 'CONFESSION'
  | 'TEAM'
  | 'HACKATHON';

/** The two halves of the home page. */
export type PostSection = 'UNILIFE' | 'UNILEARN';
export type PostStatus = 'OPEN' | 'CLOSED';
export type ImageAspect = '1:1' | '4:5';
export type MeetupCategory = 'SPORTS' | 'STUDY' | 'FOOD' | 'GAMING' | 'TRIP' | 'OTHER';
export type HackathonMode = 'ONLINE' | 'OFFLINE';
export type JoinRequestStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN';

/** UniLearn department filter: the viewer's own, every department, or one department id. */
export type DepartmentFilter = 'mine' | 'all' | string;
export type AnnouncementAudience = 'ALL' | 'DEPARTMENT';

export type PostCategory =
  | 'DSA'
  | 'WEBDEV'
  | 'APPDEV'
  | 'AIML'
  | 'CYBERSECURITY'
  | 'CLOUD'
  | 'RESEARCH'
  | 'PLACEMENTS'
  | 'HACKATHONS'
  | 'PROJECTS'
  | 'ACADEMICS'
  | 'EVENTS'
  | 'GENERAL';

export interface UniversityRef {
  id: string;
  name?: string;
  shortName?: string;
}

export interface BranchRef {
  id: string;
  name: string;
  shortName: string;
}

export interface DepartmentRef {
  id: string;
  name?: string;
  shortName: string;
  /** Present on the registration list. Empty when the department has no branches. */
  branches?: BranchRef[];
}

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  role: UserRole;
  verificationStatus: VerificationStatus;
  /** The signed-in user is a platform admin (hardcoded by email on the server). */
  isAdmin?: boolean;
  graduationYear: number | null;
  authProviders: AuthProvider[];
  /** YYYY-MM-DD. Private: only ever sent to the account itself. */
  dateOfBirth: string | null;
  /** Private: only ever sent to the account itself. */
  gender: Gender | null;
  /** Students only. */
  branch: BranchRef | null;
  /** Faculty only. */
  namePrefix: NamePrefix | null;
  designation: FacultyDesignation | null;
  profileCompletedAt: string | null;
  /** False until profile setup is saved (and a photo exists, when uploads are available). */
  profileComplete: boolean;
  createdAt: string;
  university: UniversityRef;
  department: DepartmentRef | null;
}

/** The trimmed author shape embedded in posts and comments. */
export interface PostAuthor {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  role: UserRole;
  verificationStatus: VerificationStatus;
  /** Platform admin (server-side, hardcoded by email). Shown with the golden Admin badge. */
  isAdmin?: boolean;
  namePrefix: NamePrefix | null;
  designation: FacultyDesignation | null;
  department: Pick<DepartmentRef, 'id' | 'shortName'> | null;
}

export interface PostOption {
  id: string;
  text: string;
  position: number;
  /** null until results are visible to the viewer. */
  voteCount: number | null;
}

export interface PollState {
  options: PostOption[];
  totalVotes: number;
  myVoteOptionId: string | null;
  /** True once the viewer voted (or wrote the poll). */
  resultsVisible: boolean;
}

export interface QuizState {
  options: PostOption[];
  totalAnswers: number;
  myAnswer: { optionId: string; isCorrect: boolean } | null;
  resultsVisible: boolean;
  /** Only sent after the viewer answered, or to the quiz's author. */
  correctOptionId: string | null;
}

export interface Post {
  id: string;
  type: PostType;
  category: PostCategory;
  title: string | null;
  content: string;
  tags: string[];
  likeCount: number;
  uprankCount: number;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
  /** Null for anonymous confessions - the server never sends who wrote them. */
  author: PostAuthor | null;
  /** Absent only from servers older than sections. */
  section?: PostSection;
  anonymous?: boolean;
  /** UniLearn: the author's department when they posted. */
  department?: { id: string; name: string; shortName: string } | null;
  status?: PostStatus;
  eventAt?: string | null;
  /** A meetup whose time has passed. */
  expired?: boolean;
  details?: PostDetails | null;
  image?: PostImage | null;
  participation?: Participation | null;
  joinRequests?: { mine: { id: string; status: JoinRequestStatus } | null; pendingCount: number | null } | null;
  /** Announcements only. */
  audience: AnnouncementAudience | null;
  audienceDepartment: { id: string; name: string; shortName: string } | null;
  /** What the signed-in viewer has done to this post. */
  viewer: { liked: boolean; upranked: boolean; isAuthor: boolean };
  poll: PollState | null;
  quiz: QuizState | null;
  /**
   * Removed by an admin: a "Deleted by Admin" tombstone. The server withholds the content
   * (text, photo, options...) and refuses any interaction with it.
   */
  removedByAdmin?: boolean;
}

export interface PostImage {
  url: string;
  width: number;
  height: number;
  aspect: ImageAspect;
}

/** Type-specific fields; which ones are present depends on the post type. */
export interface PostDetails {
  meetupCategory?: MeetupCategory;
  location?: string | null;
  skills?: string[];
  mode?: HackathonMode;
  currentMembers?: number;
  teamSizeCap?: number;
  rolesNeeded?: string[];
}

export interface Participation {
  count: number;
  spotsTotal: number | null;
  spotsLeft: number | null;
  joined: boolean;
  /** Can still be joined: open, not expired, not full. */
  open: boolean;
  preview: Participant[];
}

export interface JoinRequest {
  id: string;
  postId: string;
  message: string;
  skills: string[];
  status: JoinRequestStatus;
  createdAt: string;
  respondedAt: string | null;
  applicant: PostAuthor;
}

export type CreatePostInput =
  | { type: 'POST'; section: PostSection; category: PostCategory; title?: string; content: string; tags?: string[] }
  | { type: 'IMAGE'; category: PostCategory; content: string; image: { publicId: string; aspect: ImageAspect } }
  | {
      type: 'MEETUP';
      category: PostCategory;
      title: string;
      content: string;
      meetupCategory: MeetupCategory;
      location?: string;
      eventAt?: string;
      spots?: number;
    }
  | { type: 'CONFESSION'; category: PostCategory; content: string }
  | {
      type: 'TEAM';
      category: PostCategory;
      title: string;
      content: string;
      skills: string[];
      spots: number;
      eventAt?: string;
      tags?: string[];
    }
  | {
      type: 'HACKATHON';
      category: PostCategory;
      title: string;
      content: string;
      eventAt: string;
      mode: HackathonMode;
      currentMembers: number;
      teamSizeCap: number;
      rolesNeeded: string[];
      skills: string[];
      tags?: string[];
    }
  | { type: 'POLL'; category: PostCategory; title?: string; content: string; options: string[]; tags?: string[] }
  | {
      type: 'QUIZ';
      category: PostCategory;
      title?: string;
      content: string;
      options: string[];
      correctOptionIndex: number;
      tags?: string[];
    }
  | {
      type: 'ANNOUNCEMENT';
      category: PostCategory;
      title?: string;
      content: string;
      audience: AnnouncementAudience;
      tags?: string[];
    };

export interface ActivityNotification {
  id: string;
  type: 'ANNOUNCEMENT' | 'JOIN_REQUEST' | 'JOIN_ACCEPTED';
  createdAt: string;
  readAt: string | null;
  actor: PostAuthor | null;
  post: {
    id: string;
    type: PostType;
    title: string | null;
    excerpt: string;
    audience: AnnouncementAudience | null;
    audienceDepartment: { id: string; name: string; shortName: string } | null;
  };
}

export interface Comment {
  id: string;
  postId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  /** Null on a confession: `anonymous` carries the per-post alias instead. */
  author: PostAuthor | null;
  anonymous?: { alias: string; isPostAuthor: boolean } | null;
  isMine?: boolean;
}

export interface University {
  id: string;
  name: string;
  shortName: string;
  emailDomains: string[];
  facultyEmailDomains: string[];
  city: string | null;
  state: string | null;
  country: string;
  isPlaceholder: boolean;
  departments?: DepartmentRef[];
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  refreshTokenExpiresAt: string;
}

export interface AuthSession {
  user: CurrentUser;
  tokens: SessionTokens;
}

export interface OtpRequestResult {
  email: string;
  purpose: 'SIGNUP' | 'LOGIN';
  expiresAt: string;
  resendAfterSeconds: number;
  isNewAccount: boolean;
  /** Only present while the server runs with OTP_EXPOSE_IN_RESPONSE=true. */
  devCode?: string;
}

export interface AuthConfig {
  googleAuthEnabled: boolean;
  otpLength: number;
  otpTtlMinutes: number;
  otpResendCooldownSeconds: number;
  otpExposedInResponse: boolean;
  /** False until the server has Cloudinary credentials. */
  photoUploadsEnabled: boolean;
  photoMaxBytes: number;
}

/** A signed, single-use permission to upload one profile photo straight to Cloudinary. */
export interface PhotoUploadTicket {
  uploadUrl: string;
  fields: Record<string, string>;
  publicId: string;
  maxBytes: number;
  allowedFormats: string[];
  expiresAt: string;
}

/**
 * Student: fullName, departmentId, branchId (when the department has branches), gender.
 * Faculty: fullName, namePrefix, departmentId, designation, gender.
 */
export interface SaveProfileInput {
  /** Sent as a confirmation; the server decides the role from the verified email domain. */
  role?: ProfileRole;
  fullName: string;
  /** Optional (Edit Profile). Omit to leave unchanged, null to clear. */
  dateOfBirth?: string | null;
  departmentId: string | null;
  branchId?: string | null;
  namePrefix?: NamePrefix | null;
  designation?: FacultyDesignation | null;
  gender: Gender;
  photoPublicId?: string;
}

export interface Paginated<T> {
  data: T[];
  pagination: {
    nextCursor: string | null;
    hasMore: boolean;
  };
}

// ------------------------------------------------------------------------------ people

/** Another member as the API shows them - never their email address. */
export interface UserCard {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  role: UserRole;
  verificationStatus: VerificationStatus;
  /** Platform admin (server-side, hardcoded by email). Shown with the golden Admin badge. */
  isAdmin?: boolean;
  graduationYear: number | null;
  branch: BranchRef | null;
  namePrefix: NamePrefix | null;
  designation: FacultyDesignation | null;
  university: UniversityRef;
  department: DepartmentRef | null;
}

export interface UserProfile extends UserCard {
  bio: string | null;
  createdAt: string;
}

/** The minimal identity next to a chat message, request, or member row. */
export interface Participant {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  role: UserRole;
  verificationStatus: VerificationStatus;
  /** Platform admin (server-side, hardcoded by email). Shown with the golden Admin badge. */
  isAdmin?: boolean;
}

export type MessageRequestStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

export interface MessageRequest {
  id: string;
  status: MessageRequestStatus;
  initialMessage: string;
  conversationId: string | null;
  createdAt: string;
  respondedAt: string | null;
  sender: Participant;
  receiver: Participant;
}

/** Where the viewer stands with another user; drives the profile's Message button. */
export type Relationship =
  | { status: 'self' }
  | { status: 'conversation'; conversationId: string }
  | { status: 'request_sent'; requestId: string }
  | { status: 'request_received'; requestId: string; request: MessageRequest }
  | { status: 'request_declined'; retryAfter: string }
  | { status: 'none' };

export interface UserProfileResponse {
  user: UserProfile;
  relationship: Relationship;
  canMessage: boolean;
}

// ------------------------------------------------------------------------------- chat

export type ConversationType = 'DIRECT' | 'GROUP';
export type ConversationRole = 'OWNER' | 'MEMBER';

export interface ChatMessage {
  id: string;
  conversationId: string;
  content: string;
  createdAt: string;
  sender: Participant;
}

export interface ConversationSummary {
  id: string;
  type: ConversationType;
  /** Group name; null for direct chats, which are shown as `otherUser`. */
  name: string | null;
  createdById: string | null;
  createdAt: string;
  lastActivityAt: string;
  memberCount: number;
  myRole: ConversationRole;
  otherUser: Participant | null;
  lastMessage: {
    id: string;
    content: string;
    createdAt: string;
    senderId: string;
    senderName: string;
  } | null;
  unreadCount: number;
}

export interface ConversationMemberInfo {
  user: Participant;
  role: ConversationRole;
  joinedAt: string;
}

export interface ConversationDetail extends ConversationSummary {
  members: ConversationMemberInfo[];
}

export type CreateRequestResult =
  | { outcome: 'conversation_exists'; conversationId: string }
  | { outcome: 'request_sent'; request: MessageRequest }
  | { outcome: 'request_pending'; request: MessageRequest }
  | { outcome: 'incoming_request'; request: MessageRequest };

/** Frames pushed by the server over the realtime socket. */
export type RealtimeEvent =
  | { type: 'message.created'; conversationId: string; message: ChatMessage; clientId?: string }
  | { type: 'message.deleted'; conversationId: string; messageId: string }
  | { type: 'conversation.updated'; conversationId: string }
  | { type: 'conversation.removed'; conversationId: string }
  | { type: 'request.created'; request: MessageRequest }
  | {
      type: 'request.updated';
      requestId: string;
      status: MessageRequestStatus;
      conversationId: string | null;
    }
  | { type: 'notification.created'; notificationType: 'ANNOUNCEMENT'; postId: string };
