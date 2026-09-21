import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { api } from '../lib/api';
import { LIVE_REFRESH_INTERVAL_MS } from '../lib/config';
import { queryKeys } from '../lib/queryClient';
import type { Post, PostCategory } from '../types';

const PAGE_SIZE = 15;

export interface FeedFilters {
  category?: PostCategory | null;
  authorId?: string | null;
  /** Disable polling on screens that are not the live feed. */
  live?: boolean;
}

/**
 * Cursor-paginated feed. The server returns an opaque keyset cursor, so pages stay stable
 * even while new posts land at the head of the feed.
 */
export function useFeed({ category = null, authorId = null, live = true }: FeedFilters = {}) {
  const query = useInfiniteQuery({
    queryKey: queryKeys.feed(category, authorId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      api.listPosts({ limit: PAGE_SIZE, cursor: pageParam, category, authorId }),
    getNextPageParam: (lastPage) => lastPage.pagination.nextCursor,
    refetchInterval: live ? LIVE_REFRESH_INTERVAL_MS : false,
  });

  const posts = useMemo<Post[]>(
    () => query.data?.pages.flatMap((page) => page.data) ?? [],
    [query.data],
  );

  return { ...query, posts };
}

export function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      category: PostCategory;
      title?: string;
      content: string;
      tags?: string[];
    }) => api.createPost(input),
    onSuccess: () => {
      // Every category view and the profile feed can now be stale.
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postId: string) => api.deletePost(postId),
    onSuccess: (_result, postId) => {
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.removeQueries({ queryKey: queryKeys.post(postId) });
    },
  });
}
