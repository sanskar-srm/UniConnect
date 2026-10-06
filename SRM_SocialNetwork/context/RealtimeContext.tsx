import { useQueryClient } from '@tanstack/react-query';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { outbox, removeMessage, upsertMessage, type MessagePages } from '../lib/chatCache';
import { pinnedPosts } from '../lib/pinnedPosts';
import { queryKeys } from '../lib/queryClient';
import { realtime } from '../lib/realtime';
import type { RealtimeEvent } from '../types';
import { useAuth } from './AuthContext';

const RealtimeContext = createContext<{ connected: boolean }>({ connected: false });

/**
 * Owns the app's one realtime connection: open while signed in and foregrounded, closed
 * otherwise (a backgrounded app gets nothing it could render, and the OS would kill the
 * socket anyway). Events are folded into the React Query cache here, once, so screens
 * just read queries and never subscribe to the socket themselves.
 */
export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuth();
  const viewerId = user?.id ?? null;
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(realtime.isConnected);

  useEffect(() => {
    if (status !== 'signedIn') {
      realtime.stop();
      outbox.clear();
      pinnedPosts.clearAll();
      return;
    }

    // 'inactive' is transient on iOS (control centre, app switcher) - only drop on background.
    const sync = (state: string) => {
      if (state === 'active') realtime.start();
      else if (state === 'background') realtime.stop();
    };
    sync(AppState.currentState);
    const subscription = AppState.addEventListener('change', sync);

    return () => {
      subscription.remove();
      realtime.stop();
    };
  }, [status]);

  // Read inside the socket handler without re-subscribing whenever the user object changes.
  const viewerIdRef = useRef(viewerId);
  useEffect(() => {
    viewerIdRef.current = viewerId;
  }, [viewerId]);

  useEffect(() => {
    let wasConnected = realtime.isConnected;

    const offStatus = realtime.onStatus((isConnected) => {
      setConnected(isConnected);
      // Anything published while the socket was down was missed: refetch what chat shows.
      if (isConnected && !wasConnected) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
        void queryClient.invalidateQueries({ queryKey: ['messages'] });
        void queryClient.invalidateQueries({ queryKey: queryKeys.allMessageRequests });
        void queryClient.invalidateQueries({ queryKey: queryKeys.allNotifications });
        void queryClient.invalidateQueries({ queryKey: queryKeys.connections });
      }
      wasConnected = isConnected;
    });

    const offEvents = realtime.subscribe((event: RealtimeEvent) => {
      switch (event.type) {
        case 'message.created':
          queryClient.setQueryData<MessagePages>(queryKeys.messages(event.conversationId), (data) =>
            upsertMessage(data, event.message),
          );
          // Our own message echoed back from another path: it is confirmed now.
          if (event.clientId) outbox.remove(event.conversationId, event.clientId);
          void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
          break;

        case 'message.deleted':
          queryClient.setQueryData<MessagePages>(queryKeys.messages(event.conversationId), (data) =>
            removeMessage(data, event.messageId),
          );
          break;

        case 'conversation.updated':
          void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
          void queryClient.invalidateQueries({ queryKey: queryKeys.conversation(event.conversationId) });
          break;

        case 'conversation.removed':
          void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
          queryClient.removeQueries({ queryKey: queryKeys.conversation(event.conversationId) });
          queryClient.removeQueries({ queryKey: queryKeys.messages(event.conversationId) });
          break;

        case 'request.created':
        case 'request.updated':
          void queryClient.invalidateQueries({ queryKey: queryKeys.allMessageRequests });
          void queryClient.invalidateQueries({ queryKey: queryKeys.userProfiles });
          if (event.type === 'request.updated' && event.conversationId) {
            void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
          }
          break;

        case 'notification.created':
          void queryClient.invalidateQueries({ queryKey: queryKeys.allNotifications });
          // A new announcement is also a new post; a removed (expired) post leaves the feeds.
          // Likes, connection requests and the rest change nothing the feed shows.
          if (event.notificationType === 'ANNOUNCEMENT' || event.notificationType === 'POST_EXPIRED') {
            void queryClient.invalidateQueries({ queryKey: ['feed'] });
          }
          if (event.notificationType === 'TEAM_FULL' && event.postId) {
            void queryClient.invalidateQueries({ queryKey: queryKeys.post(event.postId) });
          }
          break;

        case 'connection.updated':
          // Requested, answered, cancelled or removed - by either member, on any device.
          void queryClient.invalidateQueries({ queryKey: queryKeys.connections });
          void queryClient.invalidateQueries({ queryKey: queryKeys.userProfile(event.userId) });
          void queryClient.invalidateQueries({ queryKey: queryKeys.allNotifications });
          break;

        case 'post.created':
          // A connection posted: pin it at the top of that half until the next manual refresh.
          if (event.authorId !== viewerIdRef.current) pinnedPosts.add(event.section, event.postId);
          break;
      }
    });

    return () => {
      offStatus();
      offEvents();
    };
  }, [queryClient]);

  const value = useMemo(() => ({ connected }), [connected]);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

/** False while the socket is down - chat queries fall back to polling in that case. */
export function useRealtimeConnected(): boolean {
  return useContext(RealtimeContext).connected;
}
