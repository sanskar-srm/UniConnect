import { API_URL } from './config';
import { tokenStorage } from './storage';
import type {
  ActivityNotification,
  AuthConfig,
  AuthSession,
  ChatMessage,
  Comment,
  ConnectionState,
  ConnectionSummary,
  ConnectOutcome,
  ConsentInput,
  DeletionRequest,
  ConversationDetail,
  ConversationSummary,
  CreatePostInput,
  CreateRequestResult,
  CurrentUser,
  DepartmentFilter,
  DepartmentRef,
  FeedFrom,
  ImageAspect,
  IncomingConnectionRequest,
  AcademicFilter,
  JoinRequest,
  LibraryDocument,
  LibraryKind,
  LibraryMeta,
  LibraryPage,
  LibraryRating,
  LibrarySource,
  LibraryUploadInput,
  SemesterFilter,
  MessageRequest,
  NotificationPreferences,
  OtpRequestResult,
  Paginated,
  PhotoUploadTicket,
  Post,
  PostCategory,
  PostSection,
  PostType,
  ReauthCodeResult,
  SaveProfileInput,
  SessionTokens,
  University,
  UserCard,
  UserProfileResponse,
} from '../types';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  /** From the Retry-After header of a 429: how long the server wants the client to wait. */
  readonly retryAfterSeconds?: number;

  constructor(status: number, code: string, message: string, details?: unknown, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    if (retryAfterSeconds !== undefined) this.retryAfterSeconds = retryAfterSeconds;
  }

  get isNetworkError() {
    return this.status === 0;
  }

  get isUnverified() {
    return this.status === 403;
  }
}

type SessionExpiredHandler = () => void;

let onSessionExpired: SessionExpiredHandler | null = null;

export function setSessionExpiredHandler(handler: SessionExpiredHandler | null) {
  onSessionExpired = handler;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Set false for the public endpoints (auth, universities, categories). */
  auth?: boolean;
  signal?: AbortSignal;
}

async function parseResponse(response: Response): Promise<any> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

/**
 * Only one refresh may be in flight at a time. Without this, a screen firing three
 * parallel queries on a stale access token would burn the refresh token twice and trip
 * the server's token-reuse detection, logging the user out for no reason.
 */
let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const stored = await tokenStorage.read();
    if (!stored) return null;

    try {
      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: stored.refreshToken }),
      });

      if (!response.ok) {
        await tokenStorage.clear();
        onSessionExpired?.();
        return null;
      }

      const payload = await parseResponse(response);
      const tokens = payload?.data?.tokens as SessionTokens | undefined;
      if (!tokens) {
        await tokenStorage.clear();
        onSessionExpired?.();
        return null;
      }

      await tokenStorage.save({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      });
      return tokens.accessToken;
    } catch {
      // Network failure: keep the tokens, the session may still be valid once back online.
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/**
 * For callers outside `request()` - the realtime socket - that need a token to present.
 * `forceRefresh` goes through the same single-flight refresh, so it can never race the
 * HTTP client into tripping refresh-token reuse detection.
 */
export async function getAccessToken(forceRefresh = false): Promise<string | null> {
  if (forceRefresh) return refreshAccessToken();
  const stored = await tokenStorage.read();
  return stored?.accessToken ?? null;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, signal } = options;

  const send = async (accessToken: string | null): Promise<Response> => {
    return fetch(`${API_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(signal ? { signal } : {}),
    });
  };

  let accessToken: string | null = null;
  if (auth) {
    const stored = await tokenStorage.read();
    accessToken = stored?.accessToken ?? null;
  }

  let response: Response;
  try {
    response = await send(accessToken);
  } catch (error) {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      `Cannot reach the server at ${API_URL}. Is the backend running?`,
      error,
    );
  }

  // Silent refresh: one retry, then give up and let the session expire.
  if (response.status === 401 && auth && accessToken) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      try {
        response = await send(refreshed);
      } catch (error) {
        throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server.', error);
      }
    } else {
      onSessionExpired?.();
    }
  }

  const payload = await parseResponse(response);

  if (!response.ok) {
    const error = payload?.error ?? {};
    const retryAfter = Number(response.headers.get('retry-after'));
    throw new ApiError(
      response.status,
      error.code ?? 'UNKNOWN',
      error.message ?? `Request failed with status ${response.status}`,
      error.details,
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
    );
  }

  return payload as T;
}

interface Envelope<T> {
  data: T;
}

export const api = {
  // ---------------------------------------------------------------- auth
  async getAuthConfig(): Promise<AuthConfig> {
    const res = await request<Envelope<AuthConfig>>('/auth/config', { auth: false });
    return res.data;
  },

  /** Only university addresses get a code; the server says which domains it accepts. */
  async requestOtp(input: { email: string }): Promise<OtpRequestResult> {
    const res = await request<Envelope<OtpRequestResult>>('/auth/otp/request', {
      method: 'POST',
      body: input,
      auth: false,
    });
    return res.data;
  },

  /** `consent`: what the user ticked on the sign-in screen; recorded once the code is accepted. */
  async verifyOtp(email: string, code: string, consent?: ConsentInput): Promise<AuthSession> {
    const res = await request<Envelope<AuthSession>>('/auth/otp/verify', {
      method: 'POST',
      body: { email, code, ...(consent ? { consent } : {}) },
      auth: false,
    });
    return res.data;
  },

  async loginWithGoogle(idToken: string, consent?: ConsentInput): Promise<AuthSession> {
    const res = await request<Envelope<AuthSession>>('/auth/google', {
      method: 'POST',
      body: { idToken, ...(consent ? { consent } : {}) },
      auth: false,
    });
    return res.data;
  },

  async me(): Promise<CurrentUser> {
    const res = await request<Envelope<{ user: CurrentUser }>>('/auth/me');
    return res.data.user;
  },

  async logout(refreshToken: string): Promise<void> {
    await request('/auth/logout', { method: 'POST', body: { refreshToken }, auth: false });
  },

  // ---------------------------------------------------------------- feed
  /** `sort`: ranked (upranks lift posts - the home feed) or latest (profiles). */
  async listPosts(params: {
    limit?: number;
    cursor?: string | null;
    category?: PostCategory | null;
    type?: PostType | null;
    authorId?: string | null;
    sort?: 'ranked' | 'latest';
    /** A home-page half, or ALL (both halves, every type - profiles). */
    section?: PostSection | 'ALL' | null;
    /** UniLearn only: 'mine', 'all' or a department id. */
    department?: DepartmentFilter | null;
    /** 'connections': only posts by the viewer's connections. */
    from?: FeedFrom | null;
  } = {}): Promise<Paginated<Post>> {
    const search = new URLSearchParams();
    if (params.limit) search.set('limit', String(params.limit));
    if (params.cursor) search.set('cursor', params.cursor);
    if (params.category) search.set('category', params.category);
    if (params.type) search.set('type', params.type);
    if (params.authorId) search.set('authorId', params.authorId);
    if (params.sort) search.set('sort', params.sort);
    if (params.section) search.set('section', params.section);
    if (params.department) search.set('department', params.department);
    if (params.from && params.from !== 'everyone') search.set('from', params.from);

    const qs = search.toString();
    return request<Paginated<Post>>(`/posts${qs ? `?${qs}` : ''}`);
  },

  async getPost(id: string): Promise<Post> {
    const res = await request<Envelope<Post>>(`/posts/${id}`);
    return res.data;
  },

  async createPost(input: CreatePostInput): Promise<Post> {
    const res = await request<Envelope<Post>>('/posts', { method: 'POST', body: input });
    return res.data;
  },

  /** Idempotent: PUT sets, DELETE clears. Returns the server's count. */
  async setLike(postId: string, liked: boolean): Promise<{ postId: string; liked: boolean; likeCount: number }> {
    const res = await request<Envelope<{ postId: string; liked: boolean; likeCount: number }>>(
      `/posts/${postId}/like`,
      { method: liked ? 'PUT' : 'DELETE' },
    );
    return res.data;
  },

  async setUprank(
    postId: string,
    upranked: boolean,
  ): Promise<{ postId: string; upranked: boolean; uprankCount: number }> {
    const res = await request<Envelope<{ postId: string; upranked: boolean; uprankCount: number }>>(
      `/posts/${postId}/uprank`,
      { method: upranked ? 'PUT' : 'DELETE' },
    );
    return res.data;
  },

  /** Returns the post with results now visible. */
  async votePoll(postId: string, optionId: string): Promise<Post> {
    const res = await request<Envelope<Post>>(`/posts/${postId}/vote`, { method: 'POST', body: { optionId } });
    return res.data;
  },

  /** Returns the post with the verdict and the correct option. */
  async answerQuiz(postId: string, optionId: string): Promise<Post> {
    const res = await request<Envelope<Post>>(`/posts/${postId}/answer`, { method: 'POST', body: { optionId } });
    return res.data;
  },

  /** Signed permission to upload one UniLife photo; Cloudinary crops it to `aspect` on arrival. */
  async createPostImageTicket(aspect: ImageAspect): Promise<PhotoUploadTicket> {
    const res = await request<Envelope<PhotoUploadTicket>>('/posts/image-upload', {
      method: 'POST',
      body: { aspect },
    });
    return res.data;
  },

  /** Meetup "I'm in": idempotent, PUT joins and DELETE leaves. Returns the updated post. */
  async setParticipation(postId: string, joined: boolean): Promise<Post> {
    const res = await request<Envelope<Post>>(`/posts/${postId}/participation`, {
      method: joined ? 'PUT' : 'DELETE',
    });
    return res.data;
  },

  async closePost(postId: string): Promise<Post> {
    const res = await request<Envelope<Post>>(`/posts/${postId}/close`, { method: 'POST' });
    return res.data;
  },

  async requestToJoin(postId: string, input: { message: string; skills: string[] }): Promise<Post> {
    const res = await request<Envelope<Post>>(`/posts/${postId}/join-requests`, { method: 'POST', body: input });
    return res.data;
  },

  async withdrawJoinRequest(postId: string): Promise<Post> {
    const res = await request<Envelope<Post>>(`/posts/${postId}/join-requests/mine`, { method: 'DELETE' });
    return res.data;
  },

  /** The author's list for one post. */
  async listJoinRequests(postId: string): Promise<JoinRequest[]> {
    const res = await request<Envelope<JoinRequest[]>>(`/posts/${postId}/join-requests`);
    return res.data;
  },

  async answerJoinRequest(
    requestId: string,
    accept: boolean,
  ): Promise<{ requests: JoinRequest[]; post: Post }> {
    const res = await request<Envelope<{ requests: JoinRequest[]; post: Post }>>(
      `/join-requests/${requestId}/${accept ? 'accept' : 'decline'}`,
      { method: 'POST' },
    );
    return res.data;
  },

  // -------------------------------------------------------- notifications
  async listNotifications(params: { cursor?: string | null; limit?: number } = {}): Promise<
    Paginated<ActivityNotification>
  > {
    // scope=everything: this build words every kind of row (connections, comments, upranks,
    // votes, meetup joins, declined requests, members leaving, admin removal).
    const search = new URLSearchParams({ scope: 'everything' });
    if (params.limit) search.set('limit', String(params.limit));
    if (params.cursor) search.set('cursor', params.cursor);
    return request<Paginated<ActivityNotification>>(`/notifications?${search.toString()}`);
  },

  async unreadNotificationCount(): Promise<number> {
    const res = await request<Envelope<{ count: number }>>('/notifications/unread-count?scope=everything');
    return res.data.count;
  },

  async markNotificationsRead(): Promise<void> {
    await request('/notifications/read', { method: 'POST' });
  },

  async deletePost(id: string): Promise<void> {
    await request(`/posts/${id}`, { method: 'DELETE' });
  },

  // ------------------------------------------------------------ comments
  async listComments(
    postId: string,
    params: { limit?: number; cursor?: string | null } = {},
  ): Promise<Paginated<Comment>> {
    const search = new URLSearchParams();
    if (params.limit) search.set('limit', String(params.limit));
    if (params.cursor) search.set('cursor', params.cursor);

    const qs = search.toString();
    return request<Paginated<Comment>>(`/posts/${postId}/comments${qs ? `?${qs}` : ''}`);
  },

  async createComment(postId: string, content: string): Promise<Comment> {
    const res = await request<Envelope<Comment>>(`/posts/${postId}/comments`, {
      method: 'POST',
      body: { content },
    });
    return res.data;
  },

  async deleteComment(commentId: string): Promise<void> {
    await request(`/comments/${commentId}`, { method: 'DELETE' });
  },

  // -------------------------------------------------------------- profile
  /** Signed permission to upload one photo to Cloudinary. 503 until the server is configured. */
  async createPhotoUploadTicket(): Promise<PhotoUploadTicket> {
    const res = await request<Envelope<PhotoUploadTicket>>('/users/me/photo-upload', { method: 'POST' });
    return res.data;
  },

  /** Always the signed-in account's own profile - there is no way to name another user. */
  async saveProfile(input: SaveProfileInput): Promise<CurrentUser> {
    const res = await request<Envelope<{ user: CurrentUser }>>('/users/me/profile', {
      method: 'PUT',
      body: input,
    });
    return res.data.user;
  },

  // ------------------------------------------------------- consent + privacy
  /** The consent screen. Returns the user with `consent.required` false on success. */
  async acceptConsent(input: ConsentInput): Promise<CurrentUser> {
    const res = await request<Envelope<{ user: CurrentUser }>>('/users/me/consent', { method: 'POST', body: input });
    return res.data.user;
  },

  async getDeletionRequest(): Promise<DeletionRequest | null> {
    const res = await request<Envelope<{ request: DeletionRequest | null }>>('/users/me/deletion-request');
    return res.data.request;
  },

  /** Re-authentication: emails a code to the account's own address. */
  async sendDeletionCode(): Promise<ReauthCodeResult> {
    const res = await request<Envelope<ReauthCodeResult>>('/users/me/deletion-request/code', { method: 'POST' });
    return res.data;
  },

  async createDeletionRequest(input: { code: string; reason?: string }): Promise<DeletionRequest> {
    const res = await request<Envelope<{ request: DeletionRequest }>>('/users/me/deletion-request', {
      method: 'POST',
      body: input,
    });
    return res.data.request;
  },

  async cancelDeletionRequest(): Promise<DeletionRequest> {
    const res = await request<Envelope<{ request: DeletionRequest }>>('/users/me/deletion-request', {
      method: 'DELETE',
    });
    return res.data.request;
  },

  // ---------------------------------------------------------- notifications
  /** Idempotent on the server. `previousToken` is removed in the same call (token rotation);
   *  `notificationsEnabled` sets every notification category with the same request. */
  async registerPushToken(input: {
    token: string;
    platform: 'IOS' | 'ANDROID';
    appVersion?: string;
    previousToken?: string;
    notificationsEnabled?: boolean;
  }): Promise<void> {
    await request('/users/me/push-tokens', { method: 'PUT', body: input });
  },

  async removePushToken(token: string): Promise<void> {
    await request('/users/me/push-tokens', { method: 'DELETE', body: { token } });
  },

  async getNotificationPreferences(): Promise<NotificationPreferences> {
    const res = await request<Envelope<{ preferences: NotificationPreferences }>>('/users/me/notification-preferences');
    return res.data.preferences;
  },

  async updateNotificationPreferences(changes: Partial<NotificationPreferences>): Promise<NotificationPreferences> {
    const res = await request<Envelope<{ preferences: NotificationPreferences }>>('/users/me/notification-preferences', {
      method: 'PUT',
      body: changes,
    });
    return res.data.preferences;
  },

  // --------------------------------------------------------------- people
  async searchUsers(q: string, options: { limit?: number; signal?: AbortSignal } = {}): Promise<UserCard[]> {
    const search = new URLSearchParams({ q });
    if (options.limit) search.set('limit', String(options.limit));
    const res = await request<Envelope<UserCard[]>>(`/users/search?${search.toString()}`, {
      ...(options.signal ? { signal: options.signal } : {}),
    });
    return res.data;
  },

  async getUserProfile(id: string): Promise<UserProfileResponse> {
    const res = await request<Envelope<UserProfileResponse>>(`/users/${id}`);
    return res.data;
  },

  // ----------------------------------------------------------- connections
  /** Connect: sends a request, or accepts theirs if they asked first. */
  async connect(userId: string): Promise<{ outcome: ConnectOutcome; connection: ConnectionState }> {
    const res = await request<Envelope<{ outcome: ConnectOutcome; connection: ConnectionState }>>('/connections', {
      method: 'POST',
      body: { userId },
    });
    return res.data;
  },

  async acceptConnection(connectionId: string): Promise<{ connection: ConnectionState }> {
    const res = await request<Envelope<{ connection: ConnectionState }>>(`/connections/${connectionId}/accept`, {
      method: 'POST',
    });
    return res.data;
  },

  async rejectConnection(connectionId: string): Promise<{ connection: ConnectionState }> {
    const res = await request<Envelope<{ connection: ConnectionState }>>(`/connections/${connectionId}/reject`, {
      method: 'POST',
    });
    return res.data;
  },

  /** Cancels your pending request, or removes a connection. */
  async deleteConnection(connectionId: string): Promise<void> {
    await request(`/connections/${connectionId}`, { method: 'DELETE' });
  },

  async listConnectionRequests(): Promise<IncomingConnectionRequest[]> {
    const res = await request<Envelope<IncomingConnectionRequest[]>>('/connections/requests');
    return res.data;
  },

  async connectionSummary(): Promise<ConnectionSummary> {
    const res = await request<Envelope<ConnectionSummary>>('/connections/summary');
    return res.data;
  },

  /** Only the people both of you are connected to. */
  async mutualConnections(userId: string, limit = 50): Promise<{ count: number; users: UserCard[] }> {
    const res = await request<Envelope<{ count: number; users: UserCard[] }>>(
      `/users/${userId}/mutual-connections?limit=${limit}`,
    );
    return res.data;
  },

  // ----------------------------------------------------------------- chat
  async listConversations(params: { cursor?: string | null; limit?: number } = {}): Promise<
    Paginated<ConversationSummary>
  > {
    const search = new URLSearchParams();
    if (params.limit) search.set('limit', String(params.limit));
    if (params.cursor) search.set('cursor', params.cursor);
    const qs = search.toString();
    return request<Paginated<ConversationSummary>>(`/conversations${qs ? `?${qs}` : ''}`);
  },

  async getConversation(id: string): Promise<ConversationDetail> {
    const res = await request<Envelope<ConversationDetail>>(`/conversations/${id}`);
    return res.data;
  },

  /** Newest first - the chat screen renders an inverted list. */
  async listMessages(
    conversationId: string,
    params: { cursor?: string | null; limit?: number } = {},
  ): Promise<Paginated<ChatMessage>> {
    const search = new URLSearchParams();
    if (params.limit) search.set('limit', String(params.limit));
    if (params.cursor) search.set('cursor', params.cursor);
    const qs = search.toString();
    return request<Paginated<ChatMessage>>(`/conversations/${conversationId}/messages${qs ? `?${qs}` : ''}`);
  },

  async sendMessage(conversationId: string, content: string, clientId: string): Promise<ChatMessage> {
    const res = await request<Envelope<ChatMessage>>(`/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: { content, clientId },
    });
    return res.data;
  },

  async markConversationRead(conversationId: string): Promise<void> {
    await request(`/conversations/${conversationId}/read`, { method: 'POST' });
  },

  async createGroup(input: { name: string; memberIds: string[] }): Promise<ConversationDetail> {
    const res = await request<Envelope<ConversationDetail>>('/conversations/groups', {
      method: 'POST',
      body: input,
    });
    return res.data;
  },

  async addGroupMembers(conversationId: string, userIds: string[]): Promise<ConversationDetail> {
    const res = await request<Envelope<ConversationDetail>>(`/conversations/${conversationId}/members`, {
      method: 'POST',
      body: { userIds },
    });
    return res.data;
  },

  /** Deletes one message for everyone (your own; a group owner: any in the group). */
  async deleteMessage(conversationId: string, messageId: string): Promise<void> {
    await request(`/conversations/${conversationId}/messages/${messageId}`, { method: 'DELETE' });
  },

  /** Deletes the chat for everyone (a group: owner only). */
  async deleteConversation(conversationId: string): Promise<void> {
    await request(`/conversations/${conversationId}`, { method: 'DELETE' });
  },

  async leaveGroup(conversationId: string): Promise<void> {
    await request(`/conversations/${conversationId}/members/me`, { method: 'DELETE' });
  },

  // ------------------------------------------------------ message requests
  async listMessageRequests(box: 'incoming' | 'outgoing'): Promise<MessageRequest[]> {
    const res = await request<Envelope<MessageRequest[]>>(`/message-requests?box=${box}`);
    return res.data;
  },

  async createMessageRequest(receiverId: string, message: string): Promise<CreateRequestResult> {
    const res = await request<Envelope<CreateRequestResult>>('/message-requests', {
      method: 'POST',
      body: { receiverId, message },
    });
    return res.data;
  },

  async acceptMessageRequest(requestId: string): Promise<{ conversationId: string }> {
    const res = await request<Envelope<{ conversationId: string }>>(`/message-requests/${requestId}/accept`, {
      method: 'POST',
    });
    return res.data;
  },

  async rejectMessageRequest(requestId: string): Promise<void> {
    await request(`/message-requests/${requestId}/reject`, { method: 'POST' });
  },


  // -------------------------------------------------------- UniLearn library
  /**
   * Notes and past year papers, from the read-only Exclutch archive and from members' own
   * uploads, in one list.
   *
   * Every filter may be a value or 'unlabelled' - the documents that name no semester,
   * department or course (the archive has none of those fields; see the server's library
   * service).
   */
  async listLibrary(params: {
    kind: LibraryKind;
    semester?: SemesterFilter;
    department?: AcademicFilter;
    course?: AcademicFilter;
    q?: string | null;
    limit?: number;
    cursor?: string | null;
  }): Promise<LibraryPage> {
    const search = new URLSearchParams({ kind: params.kind });
    if (params.semester !== null && params.semester !== undefined) search.set('semester', String(params.semester));
    if (params.department !== null && params.department !== undefined) search.set('department', params.department);
    if (params.course !== null && params.course !== undefined) search.set('course', params.course);
    if (params.q) search.set('q', params.q);
    if (params.limit) search.set('limit', String(params.limit));
    if (params.cursor) search.set('cursor', params.cursor);

    return request<LibraryPage>(`/library?${search.toString()}`);
  },

  /** What the filter sheet offers, and whether this server can take an upload at all. */
  /** Everything you have shared, both kinds, newest first - "Your uploads" on your profile. */
  async listMyLibraryUploads(): Promise<LibraryDocument[]> {
    const res = await request<Envelope<LibraryDocument[]>>('/library/uploads/mine');
    return res.data;
  },

  async getLibraryMeta(): Promise<LibraryMeta> {
    const res = await request<Envelope<LibraryMeta>>('/library/meta');
    return res.data;
  },

  /**
   * Step one of an upload: a Google Drive session to send the PDF straight to. The bytes never
   * pass through the API - see `lib/libraryUpload.ts`.
   */
  async createLibraryUploadTicket(input: { fileName: string; sizeBytes?: number }): Promise<{ uploadUrl: string }> {
    const res = await request<Envelope<{ uploadUrl: string }>>('/library/uploads/ticket', {
      method: 'POST',
      body: input,
    });
    return res.data;
  },

  /** Step two: the document that describes the PDF now sitting in Drive. */
  async createLibraryUpload(input: LibraryUploadInput): Promise<{ id: string }> {
    const res = await request<Envelope<{ id: string }>>('/library/uploads', { method: 'POST', body: input });
    return res.data;
  },

  /** Vouching for someone else's upload. The uploader's own is refused by the server. */
  async verifyLibraryUpload(id: string): Promise<{ verifications: number; verified: boolean }> {
    const res = await request<Envelope<{ verifications: number; verified: boolean }>>(
      `/library/uploads/${id}/verify`,
      { method: 'POST' },
    );
    return res.data;
  },

  async deleteLibraryUpload(id: string): Promise<void> {
    await request(`/library/uploads/${id}`, { method: 'DELETE' });
  },

  /**
   * One document, by the pair a shared link carries. This is what a tapped share link opens,
   * and the only way the app can show a document it did not already have in a list.
   */
  async getLibraryDocument(source: LibrarySource, id: string): Promise<LibraryDocument> {
    const res = await request<Envelope<LibraryDocument>>(`/library/documents/${source}/${encodeURIComponent(id)}`);
    return res.data;
  },

  /** Rating a document 1-5. Rating again replaces your own star rather than adding another. */
  async rateLibraryDocument(source: LibrarySource, id: string, stars: number): Promise<LibraryRating> {
    const res = await request<Envelope<LibraryRating>>(
      `/library/documents/${source}/${encodeURIComponent(id)}/rating`,
      { method: 'PUT', body: { stars } },
    );
    return res.data;
  },

  /** Counted when a member opens an uploaded file. Failure here never matters to the caller. */
  async countLibraryDownload(id: string): Promise<void> {
    await request(`/library/uploads/${id}/downloads`, { method: 'POST' });
  },

  // ------------------------------------------------------------ reference
  async listUniversities(): Promise<University[]> {
    const res = await request<Envelope<University[]>>('/universities', { auth: false });
    return res.data;
  },

  async listDepartments(universityId: string): Promise<DepartmentRef[]> {
    const res = await request<Envelope<DepartmentRef[]>>(`/universities/${universityId}/departments`, {
      auth: false,
    });
    return res.data;
  },

  async listCategories(): Promise<PostCategory[]> {
    const res = await request<Envelope<PostCategory[]>>('/meta/categories', { auth: false });
    return res.data;
  },

  /** With a section: the types of that half of the home page. */
  async listPostTypes(section?: PostSection): Promise<PostType[]> {
    const qs = section ? `?section=${section}` : '';
    const res = await request<Envelope<PostType[]>>(`/meta/post-types${qs}`, { auth: false });
    return res.data;
  },
};
