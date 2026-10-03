import { useFocusEffect, useRouter } from 'expo-router';
import { BellOff, Megaphone, MessageSquare, UserCheck, UserPlus } from 'lucide-react-native';
import { FlashList } from '@shopify/flash-list';
import React, { useCallback } from 'react';
import { Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Avatar } from '../../components/Avatar';
import { FacultyBadge } from '../../components/FacultyBadge';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { LoadMoreRowSkeleton, NotificationsSkeleton } from '../../components/ListSkeletons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { useNavbarScroll } from '../../context/ScrollContext';
import { useFeed } from '../../hooks/useFeed';
import { useMarkNotificationsRead, useNotifications, useUnreadNotificationCount } from '../../hooks/useNotifications';
import { useManualRefresh } from '../../hooks/useManualRefresh';
import { audienceLabel, displayName, timeAgo } from '../../lib/format';
import type { ActivityNotification } from '../../types';
import { useTheme } from '../../theme';

/** How each kind of Activity row is marked. */
const NOTIFICATION_KIND: Record<
  ActivityNotification['type'],
  { icon: React.ComponentType<{ size: number; color: string }>; tone: 'faculty' | 'unilearn' | 'success' }
> = {
  ANNOUNCEMENT: { icon: Megaphone, tone: 'faculty' },
  JOIN_REQUEST: { icon: UserPlus, tone: 'unilearn' },
  JOIN_ACCEPTED: { icon: UserCheck, tone: 'success' },
};

const ROW = 'bg-card border-border active:bg-secondary/60 mb-2.5 flex-row rounded-2xl border p-3.5 shadow-sm shadow-black/5';

function SectionTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Text className={cn('text-muted-foreground mb-2.5 text-[11px] font-bold uppercase tracking-[0.8px]', className)}>
      {children}
    </Text>
  );
}

/**
 * Activity: notifications the server wrote for this account (faculty announcements, sent to
 * their audience when posted), then discussion on the account's own posts. Nothing here is
 * invented; opening the tab marks notifications read, and unread rows stay highlighted for
 * this visit.
 */
/** Room for the floating tab bar at the bottom. */
const LIST_PADDING = { padding: 16, paddingBottom: 110 };

export default function ActivityScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { onScrollHandler } = useNavbarScroll();

  const notificationsQuery = useNotifications();
  const unread = useUnreadNotificationCount();
  const markRead = useMarkNotificationsRead();
  const { notifications } = notificationsQuery;

  const { posts, isLoading: repliesLoading, refetch: refetchReplies } = useFeed({
    authorId: user?.id ?? null,
    section: 'ALL',
    live: false,
  });
  const discussed = posts.filter((post) => post.commentCount > 0);
  const pullToRefresh = useManualRefresh(() => Promise.all([notificationsQuery.refetch(), refetchReplies()]));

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

  const renderNotification = ({ item }: { item: ActivityNotification }) => {
    const actor = item.actor;
    const audience = item.post.audience
      ? audienceLabel(item.post.audience, item.post.audienceDepartment?.name).toLowerCase()
      : null;
    const kind = NOTIFICATION_KIND[item.type] ?? NOTIFICATION_KIND.ANNOUNCEMENT;
    const KindIcon = kind.icon;
    const action =
      item.type === 'JOIN_REQUEST'
        ? `asked to join your ${item.post.type === 'HACKATHON' ? 'hackathon team' : 'team'}`
        : item.type === 'JOIN_ACCEPTED'
          ? `added you to the ${item.post.type === 'HACKATHON' ? 'hackathon team' : 'team'}`
          : `posted an announcement${audience ? ` for ${audience}` : ''}`;
    // A join request opens the author's list of requests; everything else opens the post.
    const open = () =>
      item.type === 'JOIN_REQUEST'
        ? router.push({ pathname: '/join-requests/[postId]', params: { postId: item.post.id } })
        : openPost(item.post.id);
    return (
      <PressableScale
        className={cn(ROW, !item.readAt && 'border-faculty-border bg-faculty-soft')}
        onPress={open}
        scaleTo={0.985}
        accessibilityRole="button"
        accessibilityLabel={`${actor ? displayName(actor) : 'Someone'} ${action}${item.readAt ? '' : ', unread'}`}
      >
        <View className="relative mr-3">
          {actor ? (
            <Avatar name={actor.fullName} uri={actor.avatarUrl} size={38} role={actor.role} />
          ) : (
            <View className="bg-secondary h-[34px] w-[34px] items-center justify-center rounded-full">
              <KindIcon size={16} color={colors[kind.tone]} />
            </View>
          )}
          <View
            className="absolute -bottom-[3px] -right-[3px] h-[18px] w-[18px] items-center justify-center border-card rounded-full border-2"
            style={{ backgroundColor: colors[kind.tone] }}
          >
            <KindIcon size={10} color={colors.onAccent} />
          </View>
        </View>

        <View className="flex-1">
          <View className="flex-row items-center">
            <Text className="shrink text-[13.5px] font-bold" numberOfLines={1}>
              {actor ? displayName(actor) : item.type === 'ANNOUNCEMENT' ? 'A faculty member' : 'Someone'}
            </Text>
            {actor ? <FacultyBadge role={actor.role} /> : null}
          </View>
          <Text className="mt-px text-[12.5px] text-subtle">{action}</Text>
          {item.post.title ? (
            <Text className="mt-1 text-[13px] font-semibold" numberOfLines={1}>
              {item.post.title}
            </Text>
          ) : null}
          <Text className="mt-0.5 text-[12.5px] leading-[18px] text-subtle" numberOfLines={2}>
            {item.post.excerpt}
          </Text>
          <Text className="text-muted-foreground mt-1 text-[11px]">{timeAgo(item.createdAt)}</Text>
        </View>
        {!item.readAt ? <View className="bg-faculty ml-2 mt-1 h-[9px] w-[9px] rounded-full" /> : null}
      </PressableScale>
    );
  };

  const header = <SectionTitle>Announcements and teams</SectionTitle>;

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
          Push notifications (alerts while the app is closed), mentions and follow requests are
          not part of this build. Announcements arrive here while the app is open. Messages and
          message requests live in Chats.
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
            Announcements for you, and discussion on your posts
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
                title="No announcements yet"
                subtitle="When faculty post one for you, it shows up here."
              />
            )
          }
          ListFooterComponent={footer}
        />
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
