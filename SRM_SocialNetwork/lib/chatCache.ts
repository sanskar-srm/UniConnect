import type { InfiniteData } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import type { ChatMessage, Paginated } from '../types';

export type MessagePages = InfiniteData<Paginated<ChatMessage>, string | null>;

/**
 * Inserts a message into a conversation's cached history (newest first) unless it is
 * already there. The same message can arrive twice - once in the HTTP response to the
 * sender, once over the socket - and must appear once.
 */
export function upsertMessage(data: MessagePages | undefined, message: ChatMessage): MessagePages | undefined {
  // Not loaded yet: the conversation fetches fresh history when it is opened.
  if (!data) return data;
  if (data.pages.some((page) => page.data.some((existing) => existing.id === message.id))) return data;

  const [first, ...rest] = data.pages;
  if (!first) return data;
  return { ...data, pages: [{ ...first, data: [message, ...first.data] }, ...rest] };
}

/** Drops a deleted message from a conversation's cached history, if it is loaded. */
export function removeMessage(data: MessagePages | undefined, messageId: string): MessagePages | undefined {
  if (!data) return data;
  if (!data.pages.some((page) => page.data.some((message) => message.id === messageId))) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({ ...page, data: page.data.filter((message) => message.id !== messageId) })),
  };
}

// ----------------------------------------------------------------------------- outbox

export interface OutboxItem {
  clientId: string;
  conversationId: string;
  content: string;
  createdAt: string;
  status: 'sending' | 'failed';
}

/**
 * Messages the user has sent that the server has not confirmed yet. Kept outside the
 * React Query cache on purpose: a background refetch replaces cached pages wholesale and
 * would silently drop a message that is still sending or failed. An item leaves the
 * outbox as soon as either the HTTP response or the realtime echo (matched by clientId)
 * confirms it - whichever comes first.
 */
const EMPTY: OutboxItem[] = [];
const byConversation = new Map<string, OutboxItem[]>();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function update(conversationId: string, change: (items: OutboxItem[]) => OutboxItem[]) {
  const next = change(byConversation.get(conversationId) ?? EMPTY);
  if (next.length === 0) byConversation.delete(conversationId);
  else byConversation.set(conversationId, next);
  emit();
}

export const outbox = {
  add(item: OutboxItem) {
    update(item.conversationId, (items) => [item, ...items]);
  },

  setStatus(conversationId: string, clientId: string, status: OutboxItem['status']) {
    update(conversationId, (items) =>
      items.map((item) => (item.clientId === clientId ? { ...item, status } : item)),
    );
  },

  remove(conversationId: string, clientId: string) {
    const items = byConversation.get(conversationId);
    if (!items?.some((item) => item.clientId === clientId)) return;
    update(conversationId, (current) => current.filter((item) => item.clientId !== clientId));
  },

  /** Signing out must not leak one account's unsent messages into the next. */
  clear() {
    byConversation.clear();
    emit();
  },
};

export function useOutbox(conversationId: string): OutboxItem[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => byConversation.get(conversationId) ?? EMPTY,
  );
}
