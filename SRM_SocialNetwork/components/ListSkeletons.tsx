import React from 'react';
import { View } from 'react-native';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { SkeletonBlock } from './Skeleton';

/**
 * Placeholders for everything that is not a post (those live in PostSkeletons.tsx): lists of
 * people and conversations, notifications, chat bubbles, profile headers and forms. Each is
 * shaped like the real row - same padding, avatar size and line count - so nothing jumps when
 * the data arrives. One SkeletonBlock pulses the whole group.
 */

// Varied widths so a list of placeholders does not look like a barcode.
const WIDTHS = ['w-3/5', 'w-2/5', 'w-1/2', 'w-2/3'] as const;

/** Conversation card (as on the Chats tab): avatar, name + time, role line, last message. */
export function ConversationListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <SkeletonBlock label="Loading conversations">
      {Array.from({ length: count }, (_, index) => (
        <View key={index} className="bg-card border-border mb-2.5 flex-row items-center rounded-2xl border p-3">
          <Skeleton className="h-[46px] w-[46px] rounded-full" />
          <View className="ml-3 flex-1">
            <View className="flex-row items-center">
              <Skeleton className={cn('h-3.5', WIDTHS[index % WIDTHS.length])} />
              <View className="flex-1" />
              <Skeleton className="h-2.5 w-9" />
            </View>
            <Skeleton className="mt-2 h-2 w-14" />
            <Skeleton className={cn('mt-2 h-3', index % 2 ? 'w-4/5' : 'w-3/5')} />
          </View>
        </View>
      ))}
    </SkeletonBlock>
  );
}

/** A person card as in search results and pickers (matches UserResultRow). */
export function UserRowsSkeleton({ count = 5, label = 'Loading people' }: { count?: number; label?: string }) {
  return (
    <SkeletonBlock label={label}>
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          className="bg-card border-border mb-2.5 flex-row items-center rounded-2xl border p-3"
        >
          <Skeleton className="h-11 w-11 rounded-full" />
          <View className="ml-3 flex-1">
            <Skeleton className={cn('h-3.5', WIDTHS[index % WIDTHS.length])} />
            <Skeleton className="mt-2 h-2.5 w-4/5" />
          </View>
          <Skeleton className="ml-2 h-4 w-4 rounded" />
        </View>
      ))}
    </SkeletonBlock>
  );
}

/**
 * A request card (message requests, join requests): sender, their message, and the
 * Reject / Accept pair on the right.
 */
export function RequestCardsSkeleton({ count = 2, label = 'Loading requests' }: { count?: number; label?: string }) {
  return (
    <SkeletonBlock label={label}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} className="bg-card border-border mb-3 rounded-2xl border p-3.5">
          <View className="flex-row items-center">
            <Skeleton className="h-11 w-11 rounded-full" />
            <View className="ml-3 flex-1">
              <Skeleton className={cn('h-3.5', WIDTHS[index % WIDTHS.length])} />
              <Skeleton className="mt-2 h-2.5 w-1/3" />
            </View>
          </View>
          <Skeleton className="mt-3.5 h-3 w-11/12" />
          <Skeleton className="mt-2 h-3 w-3/5" />
          <View className="mt-3.5 flex-row justify-end gap-2.5">
            <Skeleton className="h-9 w-[92px] rounded-lg" />
            <Skeleton className="h-9 w-[92px] rounded-lg" />
          </View>
        </View>
      ))}
    </SkeletonBlock>
  );
}

/** Notification row: icon/avatar, two lines of text, timestamp. */
export function NotificationsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <SkeletonBlock label="Loading notifications">
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          className="bg-card border-border mb-2.5 flex-row rounded-2xl border p-3.5"
        >
          <Skeleton className="h-10 w-10 rounded-full" />
          <View className="ml-3 flex-1">
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className={cn('mt-2 h-3', WIDTHS[index % WIDTHS.length])} />
            <Skeleton className="mt-2.5 h-2.5 w-14" />
          </View>
        </View>
      ))}
    </SkeletonBlock>
  );
}

/** Chat: alternating bubbles, theirs on the left (with avatars in groups), ours on the right. */
export function ChatMessagesSkeleton({ group = false }: { group?: boolean }) {
  // mine?, width class, tall?
  const bubbles: [boolean, string, boolean][] = [
    [false, 'w-3/5', false],
    [false, 'w-2/5', false],
    [true, 'w-1/2', true],
    [false, 'w-2/3', true],
    [true, 'w-2/5', false],
    [true, 'w-3/5', false],
    [false, 'w-1/2', false],
  ];
  return (
    <SkeletonBlock label="Loading messages" style={{ flex: 1, justifyContent: 'flex-end' }}>
      <View className="px-3 py-3">
        {bubbles.map(([mine, width, tall], index) => (
          <View key={index} className={cn('my-1 flex-row items-end', mine ? 'justify-end' : 'justify-start')}>
            {group && !mine ? <Skeleton className="mr-1.5 h-7 w-7 rounded-full" /> : null}
            <Skeleton
              className={cn(
                'rounded-2xl',
                width,
                tall ? 'h-14' : 'h-10',
                mine ? 'rounded-br-md' : 'rounded-bl-md',
              )}
            />
          </View>
        ))}
      </View>
    </SkeletonBlock>
  );
}

/** Chat header identity (avatar + name + subtitle) while the conversation loads. */
export function ChatHeaderSkeleton() {
  return (
    <SkeletonBlock label="Opening conversation" style={{ flex: 1, marginLeft: 12 }}>
      <View className="flex-row items-center">
        <Skeleton className="h-[38px] w-[38px] rounded-full" />
        <View className="ml-2.5 flex-1">
          <Skeleton className="h-3.5 w-2/5" />
          <Skeleton className="mt-1.5 h-2.5 w-1/4" />
        </View>
      </View>
    </SkeletonBlock>
  );
}

/**
 * Profile card (own Profile tab and other people's profiles): avatar, name, a line under it,
 * the two-column details grid. `ownActions` adds the Edit / Sign out pills on the right;
 * `messageButton` adds the full-width Message button under the card.
 */
export function ProfileCardSkeleton({
  ownActions = true,
  messageButton = false,
}: {
  ownActions?: boolean;
  messageButton?: boolean;
}) {
  return (
    <SkeletonBlock label="Loading profile">
      <View className="bg-card border-border mb-5 rounded-3xl border p-[18px]">
        <View className="flex-row items-start justify-between">
          <Skeleton className="h-[68px] w-[68px] rounded-full" />
          {ownActions ? (
            <View className="items-end gap-2">
              <Skeleton className="h-8 w-28 rounded-full" />
              <Skeleton className="h-8 w-24 rounded-full" />
            </View>
          ) : null}
        </View>
        <Skeleton className="mt-3.5 h-5 w-1/2" />
        <Skeleton className="mt-2 h-3 w-3/5" />
        <View className="bg-border/60 my-4 h-px w-full" />
        <View className="flex-row flex-wrap">
          {Array.from({ length: 6 }, (_, index) => (
            <View key={index} className="mb-3 w-1/2 pr-2">
              <Skeleton className="h-2 w-14" />
              <Skeleton className={cn('mt-1.5 h-3', index % 2 ? 'w-3/5' : 'w-4/5')} />
            </View>
          ))}
        </View>
      </View>
      {messageButton ? <Skeleton className="-mt-2 mb-5 h-12 w-full rounded-2xl" /> : null}
    </SkeletonBlock>
  );
}

/** Group info: the centred group card, the "Members" heading, then member cards. */
export function GroupInfoSkeleton() {
  return (
    <SkeletonBlock label="Loading group">
      <View className="p-4">
        <View className="bg-card border-border mb-3 items-center rounded-3xl border p-[18px]">
          <Skeleton className="h-16 w-16 rounded-full" />
          <Skeleton className="mt-3 h-5 w-2/5" />
          <Skeleton className="mt-2 h-3 w-3/5" />
        </View>
        <Skeleton className="mb-2.5 mt-2 h-4 w-20" />
        {Array.from({ length: 5 }, (_, index) => (
          <View key={index} className="bg-card border-border mb-2 flex-row items-center rounded-2xl border p-3">
            <Skeleton className="h-10 w-10 rounded-full" />
            <View className="ml-3 flex-1">
              <Skeleton className={cn('h-3.5', WIDTHS[index % WIDTHS.length])} />
              <Skeleton className="mt-1.5 h-2.5 w-1/4" />
            </View>
          </View>
        ))}
      </View>
    </SkeletonBlock>
  );
}

/** A form: label + field pairs and a submit button. */
export function FormSkeleton({ fields = 6, label = 'Loading the form' }: { fields?: number; label?: string }) {
  return (
    <SkeletonBlock label={label}>
      <View className="px-4 pt-4">
        <View className="mb-6 items-center">
          <Skeleton className="h-24 w-24 rounded-full" />
          <Skeleton className="mt-3 h-3 w-24" />
        </View>
        {Array.from({ length: fields }, (_, index) => (
          <View key={index} className="mb-4">
            <Skeleton className={cn('mb-2 h-3', index % 2 ? 'w-20' : 'w-28')} />
            <Skeleton className="h-11 w-full rounded-lg" />
          </View>
        ))}
        <Skeleton className="mt-2 h-11 w-full rounded-lg" />
      </View>
    </SkeletonBlock>
  );
}

/**
 * Library document cards (UniLearn Notes / PYQs), laid out two to a row like the real grid:
 * title, a line of detail, the semester row and the Download button along the bottom.
 * `count` is rows, not cards.
 */
export function LibraryCardsSkeleton({ count = 3, label = 'Loading documents' }: { count?: number; label?: string }) {
  return (
    <SkeletonBlock label={label}>
      {Array.from({ length: count }, (_, row) => (
        <View key={row} className="mb-3 flex-row gap-3">
          {[0, 1].map((column) => (
            <View key={column} className="bg-card border-border flex-1 rounded-2xl border p-3">
              <Skeleton className={cn('h-3', WIDTHS[(row * 2 + column) % WIDTHS.length])} />
              <Skeleton className="mt-2 h-2.5 w-11/12" />
              <Skeleton className="mt-2 h-2.5 w-2/5" />
              <Skeleton className="mt-2.5 h-2.5 w-1/2" />
              <Skeleton className="mt-3 h-8 w-full rounded-xl" />
            </View>
          ))}
        </View>
      ))}
    </SkeletonBlock>
  );
}

/**
 * "Load more" at the end of a list of rows: one slim row instead of a spinner. `card` for
 * lists whose rows are cards.
 */
export function LoadMoreRowSkeleton({ card = false }: { card?: boolean }) {
  return (
    <SkeletonBlock label="Loading more">
      <View
        className={cn(
          'flex-row items-center',
          card ? 'bg-card border-border mb-2.5 rounded-2xl border p-3' : 'px-4 py-3',
        )}
      >
        <Skeleton className="h-10 w-10 rounded-full" />
        <View className="ml-3 flex-1">
          <Skeleton className="h-3 w-2/5" />
          <Skeleton className="mt-2 h-2.5 w-3/5" />
        </View>
      </View>
    </SkeletonBlock>
  );
}
