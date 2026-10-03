import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useCallback, useMemo } from 'react';
import { useRealtimeConnected } from '../context/RealtimeContext';
import { api } from '../lib/api';
import { outbox, removeMessage, upsertMessage, type MessagePages } from '../lib/chatCache';
import { LIVE_REFRESH_INTERVAL_MS } from '../lib/config';
import { queryKeys } from '../lib/queryClient';
import type { ChatMessage, ConversationSummary, Paginated } from '../types';

const CONVERSATIONS_PAGE = 30;
const MESSAGES_PAGE = 40;
/** Only used while the socket is down; with it up, messages arrive without polling. */
const MESSAGES_FALLBACK_POLL_MS = 10_000;

type ConversationPages = InfiniteData<Paginated<ConversationSummary>, string | null>;

function flattenUnique<T extends { id: string }>(pages: { data: T[] }[] | undefined): T[] {
  if (!pages) return [];
  const seen = new Set<string>();
  const items: T[] = [];
  for (const page of pages) {
    for (const item of page.data) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      items.push(item);
    }
  }
  return items;
}

// ------------------------------------------------------------------------ conversations

export function useConversations() {
  const connected = useRealtimeConnected();

  const query = useInfiniteQuery({
    queryKey: queryKeys.conversations,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => api.listConversations({ cursor: pageParam, limit: CONVERSATIONS_PAGE }),
    getNextPageParam: (lastPage) => lastPage.pagination.nextCursor,
    refetchInterval: connected ? false : LIVE_REFRESH_INTERVAL_MS,
  });

  const conversations = useMemo(() => flattenUnique(query.data?.pages), [query.data]);
  return { ...query, conversations };
}

export function useConversation(conversationId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.conversation(conversationId ?? 'none'),
    queryFn: () => api.getConversation(conversationId as string),
    enabled: Boolean(conversationId),
  });
}

// ----------------------------------------------------------------------------- messages

/** History newest-first, matching the inverted list the chat screen renders. */
export function useMessages(conversationId: string | undefined) {
  const connected = useRealtimeConnected();

  const query = useInfiniteQuery({
    queryKey: queryKeys.messages(conversationId ?? 'none'),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      api.listMessages(conversationId as string, { cursor: pageParam, limit: MESSAGES_PAGE }),
    getNextPageParam: (lastPage) => lastPage.pagination.nextCursor,
    enabled: Boolean(conversationId),
    refetchInterval: connected ? false : MESSAGES_FALLBACK_POLL_MS,
  });

  const messages = useMemo<ChatMessage[]>(() => flattenUnique(query.data?.pages), [query.data]);
  return { ...query, messages };
}

/**
 * Sending is optimistic: the bubble appears instantly from the outbox, then is swapped for
 * the server's copy when the HTTP response or the realtime echo arrives. A failed send
 * stays visible, marked failed, until the user retries it.
 */
export function useSendMessage(conversationId: string) {
  const queryClient = useQueryClient();

  const deliver = useCallback(
    async (clientId: string, content: string) => {
      outbox.setStatus(conversationId, clientId, 'sending');
      try {
        const message = await api.sendMessage(conversationId, content, clientId);
        queryClient.setQueryData<MessagePages>(queryKeys.messages(conversationId), (data) =>
          upsertMessage(data, message),
        );
        outbox.remove(conversationId, clientId);
        void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
      } catch (error) {
        outbox.setStatus(conversationId, clientId, 'failed');
        throw error;
      }
    },
    [conversationId, queryClient],
  );

  const send = useCallback(
    (content: string) => {
      const clientId = Crypto.randomUUID();
      outbox.add({
        clientId,
        conversationId,
        content,
        createdAt: new Date().toISOString(),
        status: 'sending',
      });
      return deliver(clientId, content);
    },
    [conversationId, deliver],
  );

  const retry = useCallback(
    (clientId: string, content: string) => deliver(clientId, content),
    [deliver],
  );

  const discard = useCallback(
    (clientId: string) => outbox.remove(conversationId, clientId),
    [conversationId],
  );

  return { send, retry, discard };
}

/** Moves the read marker and clears the inbox badge locally without waiting for a refetch. */
export function useMarkConversationRead(conversationId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.markConversationRead(conversationId as string),
    onSuccess: () => {
      queryClient.setQueryData<ConversationPages>(queryKeys.conversations, (data) =>
        data
          ? {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                data: page.data.map((row) =>
                  row.id === conversationId ? { ...row, unreadCount: 0 } : row,
                ),
              })),
            }
          : data,
      );
    },
  });
}

// ------------------------------------------------------------------------------- groups

export function useCreateGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { name: string; memberIds: string[] }) => api.createGroup(input),
    onSuccess: (conversation) => {
      queryClient.setQueryData(queryKeys.conversation(conversation.id), conversation);
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
    },
  });
}

export function useAddGroupMembers(conversationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userIds: string[]) => api.addGroupMembers(conversationId, userIds),
    onSuccess: (conversation) => {
      queryClient.setQueryData(queryKeys.conversation(conversationId), conversation);
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
    },
  });
}

/**
 * Deletes a chat for everyone (a group: owner only - the server enforces it). The other
 * members' apps drop it through the realtime `conversation.removed` event; this does the same
 * locally without waiting for the echo.
 */
/**
 * Deletes a message for everyone. It leaves the screen at once; if the server refuses, the
 * history is refetched so it comes back.
 */
export function useDeleteMessage(conversationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (messageId: string) => api.deleteMessage(conversationId, messageId),
    onMutate: (messageId) => {
      queryClient.setQueryData<MessagePages>(queryKeys.messages(conversationId), (data) =>
        removeMessage(data, messageId),
      );
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.messages(conversationId) });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
    },
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (conversationId: string) => api.deleteConversation(conversationId),
    onSuccess: (_result, conversationId) => {
      queryClient.removeQueries({ queryKey: queryKeys.conversation(conversationId) });
      queryClient.removeQueries({ queryKey: queryKeys.messages(conversationId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
      void queryClient.invalidateQueries({ queryKey: queryKeys.userProfiles });
    },
  });
}

export function useLeaveGroup(conversationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.leaveGroup(conversationId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.conversation(conversationId) });
      queryClient.removeQueries({ queryKey: queryKeys.messages(conversationId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
    },
  });
}

// ----------------------------------------------------------------------- message requests

export function useMessageRequests(box: 'incoming' | 'outgoing') {
  const connected = useRealtimeConnected();

  return useQuery({
    queryKey: queryKeys.messageRequests(box),
    queryFn: () => api.listMessageRequests(box),
    refetchInterval: connected ? false : LIVE_REFRESH_INTERVAL_MS,
  });
}

/** Everything a request can change: both boxes, profile relationship states, the inbox. */
function useInvalidateRequestState() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.allMessageRequests });
    void queryClient.invalidateQueries({ queryKey: queryKeys.userProfiles });
    void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
  }, [queryClient]);
}

export function useCreateMessageRequest() {
  const invalidate = useInvalidateRequestState();

  return useMutation({
    mutationFn: (input: { receiverId: string; message: string }) =>
      api.createMessageRequest(input.receiverId, input.message),
    onSettled: invalidate,
  });
}

export function useAcceptMessageRequest() {
  const invalidate = useInvalidateRequestState();

  return useMutation({
    mutationFn: (requestId: string) => api.acceptMessageRequest(requestId),
    onSettled: invalidate,
  });
}

export function useRejectMessageRequest() {
  const invalidate = useInvalidateRequestState();

  return useMutation({
    mutationFn: (requestId: string) => api.rejectMessageRequest(requestId),
    onSettled: invalidate,
  });
}
