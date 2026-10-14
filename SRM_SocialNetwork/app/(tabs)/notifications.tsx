import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowUpCircle,
  BellOff,
  BellRing,
  CircleSlash,
  DoorOpen,
  MessageCircle,
  PartyPopper,
  ShieldX,
  Vote,
  Check,
  Heart,
  Megaphone,
  MessageSquare,
  Timer,
  Trash2,
  UserCheck,
  UserPlus,
  UsersRound,
  X,
} from 'lucide-react-native';
import { FlashList } from '@shopify/flash-list';
import React, { useCallback } from 'react';
import { Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Avatar } from '../../components/Avatar';
import { FacultyBadge } from '../../components/FacultyBadge';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { LoadMoreRowSkeleton, NotificationsSkeleton } from '../../components/ListSkeletons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { usePush } from '../../context/PushContext';
import { useNavbarScroll } from '../../context/ScrollContext';
import { useAnswerConnection, useConnectionRequests } from '../../hooks/useConnections';
import { useFeed } from '../../hooks/useFeed';
import { useMarkNotificationsRead, useNotifications, useUnreadNotificationCount } from '../../hooks/useNotifications';
import { useManualRefresh } from '../../hooks/useManualRefresh';
import { ApiError } from '../../lib/api';
import { audienceLabel, clockTime, displayName, firstName, timeAgo } from '../../lib/format';
import { toast } from '../../lib/toast';
import type { ActivityNotification, IncomingConnectionRequest, NotificationType, PostType } from '../../types';
import { useTheme } from '../../theme';

type Tone = 'faculty' | 'unilearn' | 'success' | 'brand' | 'like' | 'noticeForeground' | 'mutedForeground' | 'destructive';

/** How each kind of Activity row is marked. */
const NOTIFICATION_KIND: Record<NotificationType, { icon: React.ComponentType<{ size: number; color: string }>; tone: Tone }> = {
  ANNOUNCEMENT: { icon: Megaphone, tone: 'faculty' },
  JOIN_REQUEST: { icon: UserPlus, tone: 'unilearn' },
  JOIN_ACCEPTED: { icon: UserCheck, tone: 'success' },
  CONNECTION_REQUEST: { icon: UserPlus, tone: 'brand' },
  CONNECTION_ACCEPTED: { icon: UserCheck, tone: 'success' },
  POST_LIKED: { icon: Heart, tone: 'like' },
  TEAM_FULL: { icon: UsersRound, tone: 'unilearn' },
  POST_EXPIRING: { icon: Timer, tone: 'noticeForeground' },
  POST_EXPIRED: { icon: Trash2, tone: 'mutedForeground' },
  POST_COMMENTED: { icon: MessageCircle, tone: 'brand' },
  DISCUSSION_REPLY: { icon: MessageSquare, tone: 'brand' },
  POST_UPRANKED: { icon: ArrowUpCircle, tone: 'success' },
  POLL_VOTED: { icon: Vote, tone: 'unilearn' },
  MEETUP_JOINED: { icon: PartyPopper, tone: 'success' },
  JOIN_DECLINED: { icon: CircleSlash, tone: 'mutedForeground' },
  TEAM_MEMBER_LEFT: { icon: DoorOpen, tone: 'noticeForeground' },
  POST_REMOVED: { icon: ShieldX, tone: 'destructive' },
};

const ROW = 'bg-card border-border active:bg-secondary/60 mb-2.5 flex-row rounded-2xl border p-3.5 shadow-sm shadow-black/5';

function SectionTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Text className={cn('text-muted-foreground mb-2.5 text-[11px] font-bold uppercase tracking-[0.8px]', className)}>
      {children}
    </Text>
  );
}

function teamNoun(type: PostType | undefined): string {
  return type === 'HACKATHON' ? 'hackathon team' : 'team';
}

function postNoun(type: PostType | undefined): string {
  switch (type) {
    case 'POLL':
      return 'poll';
    case 'QUIZ':
      return 'quiz';
    case 'MEETUP':
      return 'event';
    case 'TEAM':
    case 'HACKATHON':
      return 'team post';
    case 'IMAGE':
      return 'photo';
    case 'CONFESSION':
      return 'confession';
    default:
      return 'post';
  }
}

/** The sentence after the actor's name (or on its own, for system rows without an actor). */
function describe(item: ActivityNotification): string {
  const post = item.post;
  const removalAt = post?.autoDeleteAt ? clockTime(post.autoDeleteAt) : null;
  switch (item.type) {
    case 'JOIN_REQUEST':
      return `asked to join your ${teamNoun(post?.type)}`;
    case 'JOIN_ACCEPTED':
      return `added you to the ${teamNoun(post?.type)}`;
    case 'CONNECTION_REQUEST':
      return item.connection?.status === 'ACCEPTED' ? 'is now connected with you' : 'wants to connect with you';
    case 'CONNECTION_ACCEPTED':
      return 'accepted your connection request';
    case 'POST_LIKED':
      return `liked your ${postNoun(post?.type)}`;
    case 'TEAM_FULL':
      return `took the last place - your ${teamNoun(post?.type)} is full and the form is closed.${
        removalAt ? ` The post will be removed at ${removalAt} unless someone leaves.` : ''
      }`;
    case 'POST_EXPIRING':
      if (post?.type === 'MEETUP') return `Your event has started. The post will be removed${removalAt ? ` at ${removalAt}` : ' soon'}.`;
      if (post?.type === 'POLL' || post?.type === 'QUIZ') {
        return `Your ${postNoun(post.type)} has ended - final results are up until${removalAt ? ` ${removalAt}` : ' it is removed'}.`;
      }
      return `Your full ${teamNoun(post?.type)} will be removed${removalAt ? ` at ${removalAt}` : ' soon'} unless someone leaves.`;
    case 'POST_EXPIRED':
      return `Your ${postNoun(post?.type)} was removed automatically.`;
    case 'POST_COMMENTED':
      return `commented on your ${postNoun(post?.type)}`;
    case 'DISCUSSION_REPLY':
      return `also commented on a ${postNoun(post?.type)} you commented on`;
    case 'POST_UPRANKED':
      return `up-ranked your ${postNoun(post?.type)}`;
    case 'POLL_VOTED':
      return post?.type === 'QUIZ' ? 'answered your quiz' : 'voted on your poll';
    case 'MEETUP_JOINED':
      return 'is in for your event';
    case 'JOIN_DECLINED':
      return `declined your request to join the ${teamNoun(post?.type)}`;
    case 'TEAM_MEMBER_LEFT':
      return `left your ${teamNoun(post?.type)} - a place is open again`;
    case 'POST_REMOVED':
      return `Your ${postNoun(post?.type)} was removed by an admin for breaking the community rules.`;
    default: {
      const audience = post?.audience ? audienceLabel(post.audience, post.audienceDepartment?.name).toLowerCase() : null;
      return `posted an announcement${audience ? ` for ${audience}` : ''}`;
    }
  }
}

/** Rows written by the system (expiry) have no actor; their sentence stands on its own. */
const SYSTEM_TYPES: NotificationType[] = ['POST_EXPIRING', 'POST_EXPIRED', 'POST_REMOVED'];

/**
 * Activity: connection requests waiting for an answer, then notifications the server wrote for
 * this account (announcements, team requests, connections, likes, and posts that are about to
 * be or were removed automatically), then discussion on the account's own posts. Nothing here
 * is invented; opening the tab marks notifications read, and unread rows stay highlighted for
 * this visit.
 */
/** Room for the floating tab bar at the bottom. */
const LIST_PADDING = { padding: 16, paddingBottom: 110 };

/**
 * The pre-permission explainer on Activity: a fallback for anyone who has not answered the
 * one-time prompt shown after sign-in (PushProvider). "Turn on" opens the system dialog; "Not
 * now" hides it for good (Settings -> Notifications can still turn them on).
 */
function PushPrimer() {
  const { colors } = useTheme();
  const { permission, primerDismissed, dismissPrimer, enable } = usePush();
  if (permission !== 'undetermined' || primerDismissed) return null;

  return (
    <View className="bg-brand-soft border-border mb-4 rounded-2xl border p-3.5">
      <View className="flex-row items-start gap-3">
        <View className="bg-card h-[34px] w-[34px] items-center justify-center rounded-full">
          <BellRing size={17} color={colors.brand} />
        </View>
        <View className="flex-1">
          <Text className="text-[13.5px] font-bold">Know when someone reaches out</Text>
          <Text className="mt-1 text-[12.5px] leading-[18px] text-subtle">
            Get a notification for new messages, connection requests and faculty announcements - even when UniConnect
            is closed. You can turn them off any time in Settings.
          </Text>
        </View>
      </View>
      <View className="mt-3 flex-row gap-2">
        <Button
          size="sm"
          className="flex-1 rounded-xl"
          onPress={async () => {
            const result = await enable();
            if (result !== 'undetermined') dismissPrimer();
            if (result === 'granted') toast.success('Notifications on');
          }}
        >
          <Text className="font-semibold">Turn on</Text>
        </Button>
        <Button size="sm" variant="ghost" className="flex-1 rounded-xl" onPress={dismissPrimer}>
          <Text className="text-muted-foreground font-semibold">Not now</Text>
        </Button>
      </View>
    </View>
  );
}

export default function ActivityScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { onScrollHandler } = useNavbarScroll();

  const notificationsQuery = useNotifications();
  const unread = useUnreadNotificationCount();
  const markRead = useMarkNotificationsRead();
  const requestsQuery = useConnectionRequests();
  const { notifications } = notificationsQuery;
  const requests = requestsQuery.data ?? [];

  const { posts, isLoading: repliesLoading, refetch: refetchReplies } = useFeed({
    authorId: user?.id ?? null,
    section: 'ALL',
    live: false,
  });
  const discussed = posts.filter((post) => post.commentCount > 0);
  const pullToRefresh = useManualRefresh(() =>
    Promise.all([notificationsQuery.refetch(), refetchReplies(), requestsQuery.refetch()]),
  );

  const unreadCount = unread.data ?? 0;
  const markReadNow = markRead.mutate;
  // Mark read only once the list is on screen, so the rows that were new keep their
  // highlight for this visit (they arrived with readAt still empty).
  const listReady = notificationsQuery.isSuccess && !notificationsQuery.isFetching;
  useFocusEffect(
    useCallback(() => {
      if (unreadCount > 0 && listReady) markReadNow();
    }, [unreadCount, listReady, markReadNow]),
  );

  const openPost = (postId: string) => router.push({ pathname: '/comments', params: { postId } });
  const openProfile = (userId: string) =>
    userId === user?.id ? router.push('/(tabs)/profile') : router.push({ pathname: '/user/[id]', params: { id: userId } });

  const renderNotification = ({ item }: { item: ActivityNotification }) => {
    const actor = SYSTEM_TYPES.includes(item.type) ? null : item.actor;
    const kind = NOTIFICATION_KIND[item.type] ?? NOTIFICATION_KIND.ANNOUNCEMENT;
    const KindIcon = kind.icon;
    const action = describe(item);
    const post = item.post;

    // Join requests open the author's inbox; connection rows open the person; a removed post has
    // nothing to open; everything else opens its post.
    const open =
      item.type === 'JOIN_REQUEST' && post
        ? () => router.push({ pathname: '/join-requests/[postId]', params: { postId: post.id } })
        : (item.type === 'CONNECTION_REQUEST' || item.type === 'CONNECTION_ACCEPTED') && item.actor
          ? () => openProfile(item.actor!.id)
          : post && !post.deleted
            ? () => openPost(post.id)
            : undefined;

    return (
      <PressableScale
        className={cn(ROW, !item.readAt && 'border-faculty-border bg-faculty-soft')}
        onPress={open}
        disabled={!open}
        scaleTo={0.985}
        accessibilityRole={open ? 'button' : 'text'}
        accessibilityLabel={`${actor ? `${displayName(actor)} ` : ''}${action}${item.readAt ? '' : ', unread'}`}
      >
        <Pressable
          className="relative mr-3"
          onPress={actor ? () => openProfile(actor.id) : undefined}
          disabled={!actor}
          accessibilityRole={actor ? 'link' : undefined}
          accessibilityLabel={actor ? `Open ${displayName(actor)}'s profile` : undefined}
        >
          {actor ? (
            <Avatar name={actor.fullName} uri={actor.avatarUrl} size={38} role={actor.role} admin={actor.isAdmin} />
          ) : (
            <View className="bg-secondary h-[38px] w-[38px] items-center justify-center rounded-full">
              <KindIcon size={17} color={colors[kind.tone]} />
            </View>
          )}
          <View
            className="absolute -bottom-[3px] -right-[3px] h-[18px] w-[18px] items-center justify-center border-card rounded-full border-2"
            style={{ backgroundColor: colors[kind.tone] }}
          >
            <KindIcon size={10} color={colors.onAccent} />
          </View>
        </Pressable>

        <View className="flex-1">
          {actor ? (
            <View className="flex-row items-center">
              <Text className="shrink text-[13.5px] font-bold" numberOfLines={1}>
                {displayName(actor)}
              </Text>
              <FacultyBadge role={actor.role} />
            </View>
          ) : item.type === 'ANNOUNCEMENT' ? (
            <Text className="text-[13.5px] font-bold">A faculty member</Text>
          ) : !SYSTEM_TYPES.includes(item.type) ? (
            // Rows about a confession never name the other person.
            <Text className="text-[13.5px] font-bold">Someone</Text>
          ) : null}
          <Text className={cn('text-[12.5px] text-subtle', actor && 'mt-px')}>{action}</Text>
          {post?.title ? (
            <Text className="mt-1 text-[13px] font-semibold" numberOfLines={1}>
              {post.title}
            </Text>
          ) : null}
          {post?.excerpt ? (
            <Text className="mt-0.5 text-[12.5px] leading-[18px] text-subtle" numberOfLines={2}>
              {post.excerpt}
            </Text>
          ) : null}
          <Text className="text-muted-foreground mt-1 text-[11px]">{timeAgo(item.createdAt)}</Text>
        </View>
        {!item.readAt ? <View className="bg-faculty ml-2 mt-1 h-[9px] w-[9px] rounded-full" /> : null}
      </PressableScale>
    );
  };

  const header = (
    <View>
      <PushPrimer />
      {requests.length > 0 ? (
        <>
          <SectionTitle>Connection requests</SectionTitle>
          {requests.map((request) => (
            <ConnectionRequestRow key={request.id} request={request} onOpen={() => openProfile(request.requester.id)} />
          ))}
          <View className="h-3" />
        </>
      ) : null}
      <SectionTitle>Notifications</SectionTitle>
    </View>
  );

  const footer = (
    <View>
      {notificationsQuery.isFetchingNextPage ? <LoadMoreRowSkeleton card /> : null}

      <SectionTitle className="mt-4">Replies on your posts</SectionTitle>
      {discussed.length > 0 ? (
        discussed.map((post) => (
          <Pressable key={post.id} className={ROW} onPress={() => openPost(post.id)}>
            <View className="bg-secondary mr-3 h-[34px] w-[34px] items-center justify-center rounded-full">
              <MessageSquare size={16} color={colors.primary} />
            </View>
            <View className="flex-1">
              <Text className="text-[13.5px] font-bold">
                {post.commentCount} {post.commentCount === 1 ? 'reply' : 'replies'} on your post
              </Text>
              <Text className="mt-0.5 text-[12.5px] leading-[18px] text-subtle" numberOfLines={2}>
                {post.title ?? post.content}
              </Text>
              <Text className="text-muted-foreground mt-1 text-[11px]">{timeAgo(post.updatedAt)}</Text>
            </View>
          </Pressable>
        ))
      ) : repliesLoading ? (
        <NotificationsSkeleton count={2} />
      ) : (
        <Text className="text-muted-foreground mb-1.5 text-[12.5px] leading-[18px]">
          When someone comments on your posts, it shows up here.
        </Text>
      )}

      <View className="mt-4 rounded-2xl border border-notice-border bg-notice p-3.5">
        <Text className="text-[11px] font-bold uppercase tracking-[0.6px] text-notice-foreground">Not built yet</Text>
        <Text className="mt-1.5 text-xs leading-[17px] text-notice-foreground">
          Mentions are not part of this build. Messages and message requests live in Chats; choose which push
          notifications you get in Settings → Notifications.
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView className="bg-background flex-1">
      <KeyboardAvoidingWrapper>
        <View className="bg-background border-border/70 border-b px-4 pb-3 pt-2">
          <Text accessibilityRole="header" className="text-foreground text-[26px] font-extrabold tracking-tight">
            Activity
          </Text>
          <Text className="text-muted-foreground mt-0.5 text-[11.5px]">
            Connection requests, likes, announcements and your posts
          </Text>
        </View>

        <FlashList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={renderNotification}
          onScroll={onScrollHandler}
          scrollEventThrottle={16}
          contentContainerStyle={LIST_PADDING}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={pullToRefresh.refreshing}
              onRefresh={pullToRefresh.onRefresh}
              tintColor={colors.brand}
              colors={[colors.brand]}
            />
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (notificationsQuery.hasNextPage && !notificationsQuery.isFetchingNextPage) {
              void notificationsQuery.fetchNextPage();
            }
          }}
          ListHeaderComponent={header}
          ListEmptyComponent={
            notificationsQuery.isLoading ? (
              <NotificationsSkeleton count={3} />
            ) : notificationsQuery.isError ? (
              <ErrorState error={notificationsQuery.error} onRetry={() => void notificationsQuery.refetch()} />
            ) : (
              <EmptyState
                icon={<BellOff size={26} color={colors.mutedForeground} />}
                title="Nothing new yet"
                subtitle="Connection requests, likes on your posts and announcements show up here."
              />
            )
          }
          ListFooterComponent={footer}
        />
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

/** One request waiting for an answer: who, and Accept / Reject right there. */
function ConnectionRequestRow({ request, onOpen }: { request: IncomingConnectionRequest; onOpen: () => void }) {
  const { colors } = useTheme();
  const answer = useAnswerConnection();
  const person = request.requester;
  const name = firstName(person.fullName);
  const respond = (accept: boolean) =>
    answer.mutate(
      { connectionId: request.id, accept, userId: person.id },
      {
        onSuccess: () => {
          if (accept) toast.success(`You and ${name} are now connected`);
        },
        onError: (error) =>
          toast.error(error instanceof ApiError ? error.message : 'Could not answer the request.'),
      },
    );
  const busy = answer.isPending;

  return (
    <View className="bg-card border-brand/30 mb-2.5 rounded-2xl border p-3.5">
      <Pressable
        className="flex-row items-center"
        onPress={onOpen}
        accessibilityRole="link"
        accessibilityLabel={`Open ${displayName(person)}'s profile`}
      >
        <Avatar name={person.fullName} uri={person.avatarUrl} size={40} role={person.role} admin={person.isAdmin} />
        <View className="ml-3 flex-1">
          <View className="flex-row items-center">
            <Text className="shrink text-[13.5px] font-bold" numberOfLines={1}>
              {displayName(person)}
            </Text>
            <FacultyBadge role={person.role} />
          </View>
          <Text className="text-muted-foreground mt-px text-[11.5px]" numberOfLines={1}>
            {[person.department?.shortName, person.branch?.name].filter(Boolean).join(' • ') || 'Wants to connect'} •{' '}
            {timeAgo(request.createdAt)}
          </Text>
        </View>
      </Pressable>
      <View className="mt-3 flex-row gap-2.5">
        <Button
          variant="secondary"
          size="sm"
          className="border-border h-9 flex-1 rounded-xl border"
          disabled={busy}
          loading={busy && answer.variables?.accept === false}
          onPress={() => respond(false)}
          accessibilityLabel={`Reject ${name}'s connection request`}
        >
          <X size={14} color={colors.subtleForeground} />
          <Text className="text-[12.5px] font-bold text-subtle">Reject</Text>
        </Button>
        <Button
          variant="brand"
          size="sm"
          className="h-9 flex-1 rounded-xl"
          disabled={busy}
          loading={busy && answer.variables?.accept === true}
          onPress={() => respond(true)}
          accessibilityLabel={`Accept ${name}'s connection request`}
        >
          <Check size={14} color={colors.onAccent} />
          <Text className="text-on-accent text-[12.5px] font-bold">Accept</Text>
        </Button>
      </View>
    </View>
  );
}
