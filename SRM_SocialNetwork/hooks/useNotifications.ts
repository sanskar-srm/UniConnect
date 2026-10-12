import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { api } from '../lib/api';
import { LIVE_REFRESH_INTERVAL_MS } from '../lib/config';
import { queryKeys } from '../lib/queryClient';
import type { ActivityNotification } from '../types';

const PAGE_SIZE = 25;

/**
 * The Activity tab's notifications, written by the server when the event happened (an
 * announcement notifies its audience in the same transaction as the post). Realtime nudges
 * refetch this; polling covers the time the socket is down.
 */
export function useNotifications() {
  const query = useInfiniteQuery({
    queryKey: queryKeys.notifications,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => api.listNotifications({ limit: PAGE_SIZE, cursor: pageParam }),
    getNextPageParam: (lastPage) => lastPage.pagination.nextCursor,
    refetchInterval: LIVE_REFRESH_INTERVAL_MS,
  });

  const notifications = useMemo<ActivityNotification[]>(
    () => query.data?.pages.flatMap((page) => page.data) ?? [],
    [query.data],
  );

  return { ...query, notifications };
}

export function useUnreadNotificationCount(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.unreadNotifications,
    queryFn: () => api.unreadNotificationCount(),
    refetchInterval: LIVE_REFRESH_INTERVAL_MS,
    enabled: options.enabled ?? true,
  });
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.markNotificationsRead(),
    onSuccess: () => {
      queryClient.setQueryData(queryKeys.unreadNotifications, 0);
    },
  });
}
