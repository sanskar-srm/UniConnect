import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { api } from '../lib/api';
import { queryKeys } from '../lib/queryClient';
import type { Comment } from '../types';

const PAGE_SIZE = 25;
/** Discussions move faster than the feed, so they poll more often. */
const COMMENT_REFRESH_MS = 12_000;

export function usePost(postId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.post(postId ?? 'none'),
    queryFn: () => api.getPost(postId as string),
    enabled: Boolean(postId),
  });
}

export function useComments(postId: string | undefined) {
  const query = useInfiniteQuery({
    queryKey: queryKeys.comments(postId ?? 'none'),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      api.listComments(postId as string, { limit: PAGE_SIZE, cursor: pageParam }),
    getNextPageParam: (lastPage) => lastPage.pagination.nextCursor,
    enabled: Boolean(postId),
    refetchInterval: COMMENT_REFRESH_MS,
  });

  const comments = useMemo<Comment[]>(
    () => query.data?.pages.flatMap((page) => page.data) ?? [],
    [query.data],
  );

  return { ...query, comments };
}

export function useCreateComment(postId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (content: string) => api.createComment(postId, content),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.comments(postId) });
      // commentCount lives on the post, and the feed card shows it.
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(postId) });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

export function useDeleteComment(postId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) => api.deleteComment(commentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.comments(postId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(postId) });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}
