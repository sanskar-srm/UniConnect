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
  universities: ['universities'] as const,
  feed: (category: string | null, authorId: string | null) =>
    ['feed', category ?? 'ALL', authorId ?? 'ANY'] as const,
  post: (id: string) => ['post', id] as const,
  comments: (postId: string) => ['comments', postId] as const,
};
