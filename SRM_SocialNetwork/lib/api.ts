import { API_URL } from './config';
import { tokenStorage } from './storage';
import type {
  AuthConfig,
  AuthSession,
  Comment,
  CurrentUser,
  OtpRequestResult,
  Paginated,
  Post,
  PostCategory,
  SessionTokens,
  University,
} from '../types';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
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
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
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
    throw new ApiError(
      response.status,
      error.code ?? 'UNKNOWN',
      error.message ?? `Request failed with status ${response.status}`,
      error.details,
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

  async requestOtp(input: {
    email: string;
    fullName?: string;
    departmentId?: string;
    graduationYear?: number;
  }): Promise<OtpRequestResult> {
    const res = await request<Envelope<OtpRequestResult>>('/auth/otp/request', {
      method: 'POST',
      body: input,
      auth: false,
    });
    return res.data;
  },

  async verifyOtp(email: string, code: string): Promise<AuthSession> {
    const res = await request<Envelope<AuthSession>>('/auth/otp/verify', {
      method: 'POST',
      body: { email, code },
      auth: false,
    });
    return res.data;
  },

  async loginWithGoogle(idToken: string): Promise<AuthSession> {
    const res = await request<Envelope<AuthSession>>('/auth/google', {
      method: 'POST',
      body: { idToken },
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
  async listPosts(params: {
    limit?: number;
    cursor?: string | null;
    category?: PostCategory | null;
    authorId?: string | null;
  } = {}): Promise<Paginated<Post>> {
    const search = new URLSearchParams();
    if (params.limit) search.set('limit', String(params.limit));
    if (params.cursor) search.set('cursor', params.cursor);
    if (params.category) search.set('category', params.category);
    if (params.authorId) search.set('authorId', params.authorId);

    const qs = search.toString();
    return request<Paginated<Post>>(`/posts${qs ? `?${qs}` : ''}`);
  },

  async getPost(id: string): Promise<Post> {
    const res = await request<Envelope<Post>>(`/posts/${id}`);
    return res.data;
  },

  async createPost(input: {
    category: PostCategory;
    title?: string;
    content: string;
    tags?: string[];
  }): Promise<Post> {
    const res = await request<Envelope<Post>>('/posts', { method: 'POST', body: input });
    return res.data;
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

  // ------------------------------------------------------------ reference
  async listUniversities(): Promise<University[]> {
    const res = await request<Envelope<University[]>>('/universities', { auth: false });
    return res.data;
  },

  async listCategories(): Promise<PostCategory[]> {
    const res = await request<Envelope<PostCategory[]>>('/meta/categories', { auth: false });
    return res.data;
  },
};
