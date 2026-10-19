import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      gcTime: 5 * 60_000,
      // Driven by AppState on native (see useReactQueryAppState), so coming back to the
      // app refetches instead of showing whatever was on screen when it was backgrounded.
      refetchOnWindowFocus: true,
      retry: (failureCount, error) => {
        // Auth/validation failures will never succeed on retry; only retry transport errors.
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
        return failureCount < 2;
      },
    },
    mutations: {
      retry: false,
    },
  },
});

export const queryKeys = {
  me: ['me'] as const,
  authConfig: ['auth-config'] as const,
  categories: ['categories'] as const,
  postTypes: ['post-types'] as const,
  sectionPostTypes: (section: string) => ['post-types', section] as const,
  universities: ['universities'] as const,
  departments: (universityId: string) => ['departments', universityId] as const,
  feed: (
    category: string | null,
    authorId: string | null,
    type: string | null = null,
    sort: 'ranked' | 'latest' = 'ranked',
    section: string | null = null,
    department: string | null = null,
    from: string | null = null,
  ) =>
    [
      'feed',
      category ?? 'ALL',
      authorId ?? 'ANY',
      type ?? 'ANY_TYPE',
      sort,
      section ?? 'LEGACY',
      department ?? 'ANY_DEPT',
      from ?? 'everyone',
    ] as const,
  post: (id: string) => ['post', id] as const,
  comments: (postId: string) => ['comments', postId] as const,
  joinRequests: (postId: string) => ['join-requests', postId] as const,
  userSearch: (q: string) => ['user-search', q] as const,
  userProfile: (id: string) => ['user-profile', id] as const,
  /** Prefix for every user profile - their relationship state changes with chat events. */
  userProfiles: ['user-profile'] as const,
  conversations: ['conversations'] as const,
  conversation: (id: string) => ['conversation', id] as const,
  messages: (conversationId: string) => ['messages', conversationId] as const,
  messageRequests: (box: 'incoming' | 'outgoing') => ['message-requests', box] as const,
  /** Prefix for both request boxes. */
  allMessageRequests: ['message-requests'] as const,
  /** Prefix for everything Activity shows. */
  allNotifications: ['notifications'] as const,
  notifications: ['notifications', 'list'] as const,
  unreadNotifications: ['notifications', 'unread'] as const,
  /** Prefix for everything about the viewer's own connections (requests, summary). */
  connections: ['connections'] as const,
  connectionRequests: ['connections', 'requests'] as const,
  connectionSummary: ['connections', 'summary'] as const,
  mutualConnections: (userId: string) => ['connections', 'mutual', userId] as const,
  /** Prefix for the whole UniLearn library (both shelves, every filter). */
  library: ['library'] as const,
  libraryDocuments: (kind: string, semester: string, department: string, course: string, q: string) =>
    ['library', kind, semester, department, course, q] as const,
  /** One document on its own, as a shared link opens it. */
  libraryDocument: (source: string, id: string) => ['library', 'document', source, id] as const,
  /** Departments, courses and whether uploading is configured. */
  libraryMeta: ['library-meta'] as const,
  /** Under the `library` prefix, so removing an upload refreshes this too. */
  libraryMyUploads: ['library', 'mine'] as const,
  deletionRequest: ['deletion-request'] as const,
  notificationPreferences: ['notification-preferences'] as const,
};
