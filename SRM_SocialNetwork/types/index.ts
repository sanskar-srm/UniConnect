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

/**
 * One of the two built-in avatars, chosen by a member who does not want to upload a photo
 * (18 Oct 2026). Never derived from `gender`, which is private to the account: the picture is
 * public, so the member picks it themselves. Absent from servers older than 18 Oct 2026.
 */
export type AvatarPreset = 'MALE' | 'FEMALE';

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
/** "Find teammate for what?" on a team post. OTHER carries the author's own words. */
export type TeamPurpose = 'RESEARCH' | 'GROUP_PROJECT' | 'HACKATHON' | 'COMPETITION' | 'STARTUP' | 'OTHER';
/** Home feed: everyone's posts (default) or only connections'. */
export type FeedFrom = 'everyone' | 'connections';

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
  /** The built-in avatar chosen instead of a photo. Mutually exclusive with avatarUrl. */
  avatarPreset?: AvatarPreset | null;
  bio: string | null;
  role: UserRole;
  verificationStatus: VerificationStatus;
  /** The signed-in user is a platform admin (hardcoded by email on the server). */
  isAdmin?: boolean;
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
  /** False until profile setup is saved. A picture is never part of it (18 Oct 2026). */
  profileComplete: boolean;
  /**
   * A student registered before date of birth became required: the app asks them to add it
   * (they are not locked out). Absent from servers older than 6 Oct 2026.
   */
  needsDateOfBirth?: boolean;
  /**
   * The account's Terms / Privacy consent against the versions in force. `required` sends the app
   * to the consent screen. Absent from servers older than 13 Oct 2026 (treated as not required).
   */
  consent?: ConsentStatus;
  createdAt: string;
  university: UniversityRef;
  department: DepartmentRef | null;
}

/** The trimmed author shape embedded in posts and comments. */
export interface PostAuthor {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  /** The built-in avatar chosen instead of a photo. Mutually exclusive with avatarUrl. */
  avatarPreset?: AvatarPreset | null;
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
  /** True once the viewer voted (or wrote the poll), and for everyone once it has closed. */
  resultsVisible: boolean;
  /** Voting has closed (expiresAt passed): final results, no more votes. */
  closed?: boolean;
}

export interface QuizState {
  options: PostOption[];
  totalAnswers: number;
  myAnswer: { optionId: string; isCorrect: boolean } | null;
  resultsVisible: boolean;
  /** Only sent after the viewer answered, to the quiz's author, or once the quiz has closed. */
  correctOptionId: string | null;
  closed?: boolean;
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
  /** A meetup whose start time has passed ("Event has started"). */
  expired?: boolean;
  /** Polls and quizzes: when voting closes (null = never). */
  expiresAt?: string | null;
  /** When the server will remove this post automatically (null = never). */
  autoDeleteAt?: string | null;
  details?: PostDetails | null;
  image?: PostImage | null;
  participation?: Participation | null;
  joinRequests?: { mine: { id: string; status: JoinRequestStatus } | null; pendingCount: number | null } | null;
  /** Announcements only. */
  audience: AnnouncementAudience | null;
  audienceDepartment: { id: string; name: string; shortName: string } | null;
  /** What the signed-in viewer has done to this post. */
  viewer: {
    liked: boolean;
    upranked: boolean;
    isAuthor: boolean;
    /** The author is one of the viewer's connections (never true on confessions). */
    isConnection?: boolean;
  };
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
  /** Team posts: what the teammate is for. */
  purpose?: TeamPurpose;
  purposeOther?: string;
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
      purpose?: TeamPurpose;
      purposeOther?: string;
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
  | {
      type: 'POLL';
      category: PostCategory;
      title?: string;
      content: string;
      options: string[];
      /** When voting closes (5 minutes to 30 days ahead). */
      expiresAt?: string;
      tags?: string[];
    }
  | {
      type: 'QUIZ';
      category: PostCategory;
      title?: string;
      content: string;
      options: string[];
      correctOptionIndex: number;
      expiresAt?: string;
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

export type NotificationType =
  | 'ANNOUNCEMENT'
  | 'JOIN_REQUEST'
  | 'JOIN_ACCEPTED'
  | 'CONNECTION_REQUEST'
  | 'CONNECTION_ACCEPTED'
  | 'POST_LIKED'
  | 'TEAM_FULL'
  | 'POST_EXPIRING'
  | 'POST_EXPIRED'
  // 13 Oct 2026 (scope=everything)
  | 'POST_COMMENTED'
  | 'DISCUSSION_REPLY'
  | 'POST_UPRANKED'
  | 'POLL_VOTED'
  | 'MEETUP_JOINED'
  | 'JOIN_DECLINED'
  | 'TEAM_MEMBER_LEFT'
  | 'POST_REMOVED';

export interface ActivityNotification {
  id: string;
  type: NotificationType;
  createdAt: string;
  readAt: string | null;
  actor: PostAuthor | null;
  /** Null for notifications about a connection. */
  post: {
    id: string;
    type: PostType;
    title: string | null;
    excerpt: string;
    audience: AnnouncementAudience | null;
    audienceDepartment: { id: string; name: string; shortName: string } | null;
    /** The post is gone (removed by its author or automatically): nothing to open. */
    deleted?: boolean;
    autoDeleteAt?: string | null;
  } | null;
  connection?: { id: string; status: ConnectionStatus } | null;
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

export interface ConsentStatus {
  required: boolean;
  current: { termsVersion: string; privacyVersion: string };
  accepted: { termsVersion: string; privacyVersion: string; acceptedAt: string } | null;
}

/** What the sign-in checkbox and the consent screen send. */
export interface ConsentInput {
  termsVersion: string;
  privacyVersion: string;
  ageConfirmed: boolean;
}

export type DeletionRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED' | 'CANCELLED';

export interface DeletionRequest {
  id: string;
  status: DeletionRequestStatus;
  reason: string | null;
  requestedAt: string;
  /** The date by which it will be processed. */
  processBy: string;
  cancelledAt: string | null;
  processedAt: string | null;
  /** Only set for a rejected request: the admin's explanation. */
  rejectionNote: string | null;
}

export interface ReauthCodeResult {
  email: string;
  expiresAt: string;
  resendAfterSeconds: number;
  devCode?: string;
}

export type NotificationCategory =
  | 'messages'
  | 'announcements'
  | 'connections'
  | 'likes'
  | 'comments'
  | 'teams'
  | 'postReminders';

export type NotificationPreferences = Record<NotificationCategory, boolean>;

export interface AuthConfig {
  googleAuthEnabled: boolean;
  otpLength: number;
  otpTtlMinutes: number;
  otpResendCooldownSeconds: number;
  otpExposedInResponse: boolean;
  /** False until the server has Cloudinary credentials. */
  photoUploadsEnabled: boolean;
  photoMaxBytes: number;
  /** Legal document versions in force (absent before 13 Oct 2026). */
  legal?: { termsVersion: string; privacyVersion: string; minimumAge: number };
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
  /** Up to 200 characters. Omit to keep, '' to clear. */
  bio?: string | null;
  photoPublicId?: string;
  /**
   * Built-in avatar. Omit to leave the current picture alone, null to clear it back to
   * initials. Never sent together with photoPublicId - the server rejects that.
   */
  avatarPreset?: AvatarPreset | null;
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
  /** The built-in avatar chosen instead of a photo. Mutually exclusive with avatarUrl. */
  avatarPreset?: AvatarPreset | null;
  role: UserRole;
  verificationStatus: VerificationStatus;
  /** Platform admin (server-side, hardcoded by email). Shown with the golden Admin badge. */
  isAdmin?: boolean;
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
  /** The built-in avatar chosen instead of a photo. Mutually exclusive with avatarUrl. */
  avatarPreset?: AvatarPreset | null;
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

export type ConnectionStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

/**
 * Where the viewer stands with another member; drives the Connect button. "unavailable" is
 * deliberately neutral (a recent request was turned down) - it carries no reason and no date.
 */
export type ConnectionState =
  | { status: 'self' }
  | { status: 'none' }
  | { status: 'outgoing'; connectionId: string }
  | { status: 'incoming'; connectionId: string }
  | { status: 'connected'; connectionId: string; since: string }
  | { status: 'unavailable' };

/** Exact up to 99; from 100 on the server sends count 100 with capped true ("100+"). */
export interface ConnectionCount {
  count: number;
  capped: boolean;
}

export interface UserProfileResponse {
  user: UserProfile;
  relationship: Relationship;
  canMessage: boolean;
  /** Absent from servers older than connections. */
  connection?: ConnectionState;
  canConnect?: boolean;
  connectionCount?: ConnectionCount;
  /** Only ever the people both of you are connected to. */
  mutualConnections?: { count: number; preview: UserCard[] };
}

export type ConnectOutcome = 'request_sent' | 'request_pending' | 'connected' | 'already_connected';

export interface IncomingConnectionRequest {
  id: string;
  createdAt: string;
  requester: UserCard;
}

export interface ConnectionSummary {
  connectionCount: ConnectionCount;
  pendingIncoming: number;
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
  | { type: 'notification.created'; notificationType: NotificationType; postId: string | null }
  /** A connection with `userId` changed (requested, answered, cancelled, removed). */
  | { type: 'connection.updated'; userId: string }
  /** A connection just posted: pin it at the top of that half's feed until the next refresh. */
  | { type: 'post.created'; postId: string; section: PostSection; authorId: string };

// ------------------------------------------------------------------- UniLearn library

/** The two shelves of UniLearn's library. */
export type LibraryKind = 'notes' | 'pyq';

/** Where a document came from: the Exclutch archive, or a member of this app. */
export type LibrarySource = 'exclutch' | 'upload';

/** Asked for as a filter: a value, exactly the documents that name none, or everything. */
export type SemesterFilter = number | 'unlabelled' | null;
export type AcademicFilter = string | 'unlabelled' | null;

/** A department or a course (branch), as the rest of the app knows them. */
export interface AcademicRef {
  id: string;
  name: string;
  shortName: string;
}

export interface LibraryDepartment extends AcademicRef {
  courses: AcademicRef[];
}

/** What the filter sheet offers, and whether this server can take an upload at all. */
export interface LibraryMeta {
  departments: LibraryDepartment[];
  uploadsEnabled: boolean;
  maxUploadBytes: number;
  /**
   * Where a shared document link points, e.g. "https://api.example.com/l". The server knows
   * its own public origin and the app does not, so Share reads it from here. Null on a server
   * with no public URL configured, and sharing then falls back to a `uniconnect://` link that
   * only works for somebody who already has the app.
   */
  shareBaseUrl: string | null;
}

/**
 * A note or a past year paper, from either source.
 *
 * `semesters` is empty for a document whose upload never named one - the archive has no
 * semester field, so a semester is whatever the uploader wrote in the text. Empty means "not
 * labelled", never semester 0, and the UI says so. `department` and `course` are null the same
 * way, and for the archive they are read out of its free-text branch.
 */
/**
 * What members think of a document, 1 to 5 stars.
 *
 * `average` is null until somebody rates it - deliberately not 0, which would read as a score
 * of zero rather than as "nobody has said yet".
 */
export interface LibraryRating {
  average: number | null;
  count: number;
  /** What you gave it, so the stars open already filled. Null if you have not rated it. */
  viewerStars: number | null;
  /** False for your own upload: a document is scored by other people, like the tick. */
  canRate: boolean;
}

export interface LibraryDocument {
  id: string;
  source: LibrarySource;
  kind: LibraryKind;
  title: string;
  description: string | null;
  subject: string | null;
  /** The raw text an archived document carries instead of a department. */
  branch: string | null;
  college: string | null;
  department: AcademicRef | null;
  course: AcademicRef | null;
  semesters: number[];
  viewUrl: string | null;
  downloadUrl: string | null;
  verified: boolean;
  /** How many members have vouched for an upload. 0 for archived documents. */
  verifications: number;
  viewerHasVerified: boolean;
  /** False for an archived document, for your own upload, and once you have vouched. */
  canVerify: boolean;
  uploader: { id: string; fullName: string } | null;
  isMine: boolean;
  /**
   * Whether you may take this document down: your own upload, or anyone's if you are an
   * admin. **Always false for an archived document** - the Exclutch collection is read-only,
   * so there is nothing to delete there even as an admin. Render the bin from this, never
   * from `isMine`, or an admin sees a button the server will refuse.
   */
  canRemove: boolean;
  views: number;
  downloads: number;
  likes: number;
  rating: LibraryRating;
  publishedAt: string | null;
}

/**
 * How many documents sit behind each filter. Facet counts: a filter is left out of its own
 * numbers and the others are applied, so they never contradict the list on screen.
 */
export interface LibraryCounts {
  total: number;
  unlabelled: number;
  /** Keys are "1" to "8". */
  bySemester: Record<string, number>;
  /** Department id -> count. */
  byDepartment: Record<string, number>;
  unlabelledDepartment: number;
  /** Course (branch) id -> count. */
  byCourse: Record<string, number>;
}

export interface LibraryPage extends Paginated<LibraryDocument> {
  counts: LibraryCounts;
}

/** What a member says about the PDF they are uploading. */
export interface LibraryUploadInput {
  driveFileId: string;
  kind: LibraryKind;
  title: string;
  description?: string;
  subject?: string;
  semester?: number;
  departmentId?: string;
  courseId?: string;
}
