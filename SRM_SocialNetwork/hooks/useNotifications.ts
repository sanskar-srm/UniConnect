import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { api } from '../lib/api';
import { LIVE_REFRESH_INTERVAL_MS } from '../lib/config';
import { queryKeys } from '../lib/queryClient';
import type { ActivityNotification } from '../types';

const PAGE_SIZE = 25;

/** Activity shows the last 7 days; the server hides and then deletes older rows too. */
export const NOTIFICATION_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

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

  // Also filtered here (against the last fetch, which polling keeps current), so a list kept
  // open or cached past the 7 days drops the old rows.
  const { data, dataUpdatedAt } = query;
  const notifications = useMemo<ActivityNotification[]>(() => {
    const cutoff = dataUpdatedAt - NOTIFICATION_RETENTION_MS;
    return (data?.pages.flatMap((page) => page.data) ?? []).filter(
      (item) => new Date(item.createdAt).getTime() >= cutoff,
    );
  }, [data, dataUpdatedAt]);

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
