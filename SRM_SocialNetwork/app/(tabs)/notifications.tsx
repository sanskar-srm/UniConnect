import { useFocusEffect, useRouter } from 'expo-router';
import { BellOff, Megaphone, MessageSquare, UserCheck, UserPlus } from 'lucide-react-native';
import React, { useCallback } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { FacultyBadge } from '../../components/FacultyBadge';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { ErrorState } from '../../components/StateViews';
import { COLORS, FONTS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useNavbarScroll } from '../../context/ScrollContext';
import { useFeed } from '../../hooks/useFeed';
import { useMarkNotificationsRead, useNotifications, useUnreadNotificationCount } from '../../hooks/useNotifications';
import { audienceLabel, displayName, timeAgo } from '../../lib/format';
import type { ActivityNotification } from '../../types';

/** How each kind of Activity row is marked. */
const NOTIFICATION_KIND: Record<
  ActivityNotification['type'],
  { icon: React.ComponentType<{ size: number; color: string }>; color: string }
> = {
  ANNOUNCEMENT: { icon: Megaphone, color: COLORS.facultyBlue },
  JOIN_REQUEST: { icon: UserPlus, color: COLORS.unilearn },
  JOIN_ACCEPTED: { icon: UserCheck, color: COLORS.successGreen },
};

/**
 * Activity: notifications the server wrote for this account (faculty announcements, sent to
 * their audience when posted), then discussion on the account's own posts. Nothing here is
 * invented; opening the tab marks notifications read, and unread rows stay highlighted for
 * this visit.
 */
export default function ActivityScreen() {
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
      <TouchableOpacity
        style={[styles.row, !item.readAt && styles.rowUnread]}
        activeOpacity={0.85}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${actor ? displayName(actor) : 'Someone'} ${action}${item.readAt ? '' : ', unread'}`}
      >
        <View style={styles.avatarWrap}>
          {actor ? (
            <Avatar name={actor.fullName} uri={actor.avatarUrl} size={38} role={actor.role} />
          ) : (
            <View style={styles.rowIcon}>
              <KindIcon size={16} color={kind.color} />
            </View>
          )}
          <View style={[styles.kindBadge, { backgroundColor: kind.color }]}>
            <KindIcon size={10} color={COLORS.whiteText} />
          </View>
        </View>

        <View style={{ flex: 1 }}>
          <View style={styles.titleRow}>
            <Text style={styles.rowTitle} numberOfLines={1}>
              {actor ? displayName(actor) : item.type === 'ANNOUNCEMENT' ? 'A faculty member' : 'Someone'}
            </Text>
            {actor ? <FacultyBadge role={actor.role} /> : null}
          </View>
          <Text style={styles.rowAction}>{action}</Text>
          {item.post.title ? (
            <Text style={styles.rowHeadline} numberOfLines={1}>
              {item.post.title}
            </Text>
          ) : null}
          <Text style={styles.rowBody} numberOfLines={2}>
            {item.post.excerpt}
          </Text>
          <Text style={styles.rowTime}>{timeAgo(item.createdAt)}</Text>
        </View>
        {!item.readAt ? <View style={styles.unreadDot} /> : null}
      </TouchableOpacity>
    );
  };

  const header = (
    <Text style={styles.sectionTitle}>Announcements and teams</Text>
  );

  const footer = (
    <View>
      {notificationsQuery.isFetchingNextPage ? (
        <ActivityIndicator style={{ marginVertical: 14 }} color={COLORS.accentOrange} />
      ) : null}

      <Text style={[styles.sectionTitle, { marginTop: 18 }]}>Replies on your posts</Text>
      {discussed.length > 0 ? (
        discussed.map((post) => (
          <TouchableOpacity
            key={post.id}
            style={styles.row}
            activeOpacity={0.85}
            onPress={() => openPost(post.id)}
          >
            <View style={styles.rowIcon}>
              <MessageSquare size={16} color={COLORS.primaryBrown} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>
                {post.commentCount} {post.commentCount === 1 ? 'reply' : 'replies'} on your post
              </Text>
              <Text style={styles.rowBody} numberOfLines={2}>
                {post.title ?? post.content}
              </Text>
              <Text style={styles.rowTime}>{timeAgo(post.updatedAt)}</Text>
            </View>
          </TouchableOpacity>
        ))
      ) : (
        <Text style={styles.emptyLine}>
          {repliesLoading ? 'Loading...' : 'When someone comments on your posts, it shows up here.'}
        </Text>
      )}

      <View style={styles.noticeCard}>
        <Text style={styles.noticeTitle}>Not built yet</Text>
        <Text style={styles.noticeBody}>
          Push notifications (alerts while the app is closed), mentions and follow requests are
          not part of this build. Announcements arrive here while the app is open. Messages and
          message requests live in Chats.
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingWrapper>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Activity</Text>
          <Text style={styles.headerSubtitle}>Announcements for you, and discussion on your posts</Text>
        </View>

        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={renderNotification}
          onScroll={onScrollHandler}
          scrollEventThrottle={16}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={notificationsQuery.isRefetching && !notificationsQuery.isFetchingNextPage}
              onRefresh={() => {
                void notificationsQuery.refetch();
                void refetchReplies();
              }}
              tintColor={COLORS.accentOrange}
              colors={[COLORS.accentOrange]}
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
              <ActivityIndicator style={{ marginVertical: 18 }} color={COLORS.accentOrange} />
            ) : notificationsQuery.isError ? (
              <ErrorState error={notificationsQuery.error} onRetry={() => void notificationsQuery.refetch()} />
            ) : (
              <View style={styles.empty}>
                <BellOff size={26} color={COLORS.mutedText} />
                <Text style={styles.emptyText}>
                  No announcements yet. When faculty post one for you, it shows up here.
                </Text>
              </View>
            )
          }
          ListFooterComponent={footer}
        />
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF7F2' },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.lightBeige,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderBeige,
  },
  headerTitle: { fontSize: 18, fontWeight: FONTS.bold as any, color: COLORS.primaryDark },
  headerSubtitle: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 2 },
  content: { padding: 16, paddingBottom: 110 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: FONTS.bold as any,
    color: COLORS.mutedText,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 14,
    marginBottom: 10,
  },
  rowUnread: { borderColor: COLORS.facultyBlueBorder, backgroundColor: COLORS.facultyBlueSoft },
  avatarWrap: { marginRight: 12, position: 'relative' },
  kindBadge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.facultyBlue,
    borderWidth: 2,
    borderColor: COLORS.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.lightBeige,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  rowTitle: { fontSize: 13.5, fontWeight: FONTS.bold as any, color: COLORS.darkText, flexShrink: 1 },
  rowAction: { fontSize: 12.5, color: COLORS.secondaryText, marginTop: 1 },
  rowHeadline: { fontSize: 13, fontWeight: FONTS.semibold as any, color: COLORS.darkText, marginTop: 5 },
  rowBody: { fontSize: 12.5, color: COLORS.secondaryText, marginTop: 3, lineHeight: 18 },
  rowTime: { fontSize: 11, color: COLORS.mutedText, marginTop: 5 },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.facultyBlue,
    marginLeft: 8,
    marginTop: 4,
  },
  empty: { alignItems: 'center', paddingVertical: 22 },
  emptyText: {
    fontSize: 12.5,
    color: COLORS.mutedText,
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 24,
    lineHeight: 18,
  },
  emptyLine: { fontSize: 12.5, color: COLORS.mutedText, lineHeight: 18, marginBottom: 6 },
  noticeCard: {
    marginTop: 18,
    backgroundColor: COLORS.subCardBackground,
    borderWidth: 1,
    borderColor: '#F5DCA8',
    borderRadius: 14,
    padding: 14,
  },
  noticeTitle: {
    fontSize: 11,
    fontWeight: FONTS.bold as any,
    color: COLORS.grantText,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  noticeBody: { fontSize: 12, color: COLORS.grantText, marginTop: 6, lineHeight: 17 },
});
