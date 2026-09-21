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

export interface DepartmentRef {
  id: string;
  name?: string;
  shortName: string;
}

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  role: UserRole;
  verificationStatus: VerificationStatus;
  graduationYear: number | null;
  authProviders: AuthProvider[];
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
  department: Pick<DepartmentRef, 'id' | 'shortName'> | null;
}

export interface Post {
  id: string;
  category: PostCategory;
  title: string | null;
  content: string;
  tags: string[];
  likeCount: number;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
  author: PostAuthor;
}

export interface Comment {
  id: string;
  postId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  author: PostAuthor;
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
}

export interface Paginated<T> {
  data: T[];
  pagination: {
    nextCursor: string | null;
    hasMore: boolean;
  };
}
