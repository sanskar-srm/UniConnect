import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { LIVE_REFRESH_INTERVAL_MS } from '../lib/config';
import { queryKeys } from '../lib/queryClient';
import type { ConnectionState, IncomingConnectionRequest, UserProfileResponse } from '../types';

/**
 * Connections. The server decides every state (pending, connected, the 72-hour cooldown...);
 * these hooks only send the tap and then show what the server answered. Who someone is
 * connected to is never fetched - only counts and the mutual connections with the viewer.
 */

/** Everything that shows a connection state or count is refetched after a change. */
function refreshConnectionViews(queryClient: QueryClient, userId?: string) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.connections });
  void queryClient.invalidateQueries({ queryKey: queryKeys.allNotifications });
  if (userId) void queryClient.invalidateQueries({ queryKey: queryKeys.userProfile(userId) });
  else void queryClient.invalidateQueries({ queryKey: queryKeys.userProfiles });
  // The feed's connection badge and the Connections filter depend on it too.
  void queryClient.invalidateQueries({ queryKey: ['feed'] });
}

/** Shows the server's new state on the open profile at once, before the refetch lands. */
function setProfileConnection(queryClient: QueryClient, userId: string, connection: ConnectionState) {
  queryClient.setQueryData<UserProfileResponse>(queryKeys.userProfile(userId), (profile) =>
    profile ? { ...profile, connection } : profile,
  );
}

export function useConnect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => api.connect(userId),
    onSuccess: (result, userId) => {
      setProfileConnection(queryClient, userId, result.connection);
      refreshConnectionViews(queryClient, userId);
    },
    // A cooldown or a change made elsewhere: show what the server has now.
    onError: (_error, userId) => refreshConnectionViews(queryClient, userId),
  });
}

/** `userId` is the other member, so their profile can be refreshed. */
export function useAnswerConnection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ connectionId, accept }: { connectionId: string; accept: boolean; userId: string }) =>
      accept ? api.acceptConnection(connectionId) : api.rejectConnection(connectionId),
    onSuccess: (result, { connectionId, userId }) => {
      // Answered: it leaves the Activity list now, not after the refetch.
      queryClient.setQueryData<IncomingConnectionRequest[]>(queryKeys.connectionRequests, (requests) =>
        requests?.filter((request) => request.id !== connectionId),
      );
      setProfileConnection(queryClient, userId, result.connection);
      refreshConnectionViews(queryClient, userId);
    },
    onError: (_error, { userId }) => refreshConnectionViews(queryClient, userId),
  });
}

/** Cancel your pending request, or remove a connection. */
export function useDeleteConnection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ connectionId }: { connectionId: string; userId: string }) => api.deleteConnection(connectionId),
    onSuccess: (_result, { userId }) => {
      setProfileConnection(queryClient, userId, { status: 'none' });
      refreshConnectionViews(queryClient, userId);
    },
    onError: (_error, { userId }) => refreshConnectionViews(queryClient, userId),
  });
}

/** Requests waiting for the viewer's answer (Activity). */
export function useConnectionRequests() {
  return useQuery({
    queryKey: queryKeys.connectionRequests,
    queryFn: () => api.listConnectionRequests(),
    refetchInterval: LIVE_REFRESH_INTERVAL_MS,
  });
}

/** The viewer's own connection count (capped at "100+") and pending requests. */
export function useConnectionSummary(enabled = true) {
  return useQuery({
    queryKey: queryKeys.connectionSummary,
    queryFn: () => api.connectionSummary(),
    enabled,
  });
}

export function useMutualConnections(userId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.mutualConnections(userId ?? 'none'),
    queryFn: () => api.mutualConnections(userId as string),
    enabled: Boolean(userId) && enabled,
  });
}
