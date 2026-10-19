import { useQueries } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Building2, Pin, Sparkles } from 'lucide-react-native';
import React, { memo, useCallback, useMemo } from 'react';
import {
  FlatList,
  Platform,
  RefreshControl,
  Pressable,
  ScrollView,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useAuth } from '../context/AuthContext';
import { useAdminContent } from '../hooks/useAdminContent';
import { useDeletePost, useFeed } from '../hooks/useFeed';
import { useDepartments } from '../hooks/useMeta';
import { useManualRefresh } from '../hooks/useManualRefresh';
import { api } from '../lib/api';
import { showsIn, type AdminPromotion } from '../lib/adminContent';
import { feedRowKey, interleavePromotions, type FeedRow } from '../lib/feedRows';
import { pinnedPosts, usePinnedPostIds } from '../lib/pinnedPosts';
import { queryKeys } from '../lib/queryClient';
import { toast } from '../lib/toast';
import type { DepartmentFilter, Post, PostSection } from '../types';
import { AdminFeedHeader } from './admin/AdminFeedHeader';
import { AdminPromotionCard } from './admin/AdminBlocks';
import { describeFilter, isFiltered, type FeedFilter } from './FeedFilterSheet';
import { LibraryShelfCards } from './LibraryShelfCards';
import { FeedPostCard } from './PostCard';
import { FeedSkeleton, LoadMoreSkeleton } from './PostSkeletons';
import { sectionPanelId, useSectionMeta } from './SectionSwitcher';
import { EmptyState, ErrorState } from './StateViews';
import { useTheme } from '../theme';

interface SectionFeedProps {
  section: PostSection;
  /** Only the visible half polls for new posts. */
  active: boolean;
  filter: FeedFilter;
  onClearFilter: () => void;
  department: DepartmentFilter;
  onDepartmentChange: (department: DepartmentFilter) => void;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  canPost: boolean;
  /** Height of the controls floating over the top of the list. */
  topInset: number;
}

/** Room for the floating tab bar at the bottom. */
const FEED_PADDING = { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 110 };

const EMPTY_COPY: Record<PostSection, { title: string; subtitle: string }> = {
  UNILIFE: {
    title: 'Nothing on campus yet',
    subtitle: 'Share a photo, ask who is up for something, or post a confession.',
  },
  UNILEARN: {
    title: 'No posts here yet',
    subtitle: 'Ask a question, run a poll or quiz, or find teammates for a project.',
  },
};

/**
 * One half of the home page: its own feed (server-filtered by section, and for UniLearn by
 * department), its own scroll position and cache. Both halves stay mounted once opened, so
 * switching back keeps where you were without refetching.
 */
export const SectionFeed = memo(function SectionFeed({
  section,
  active,
  filter,
  onClearFilter,
  department,
  onDepartmentChange,
  onScroll,
  canPost,
  topInset,
}: SectionFeedProps) {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const deletePost = useDeletePost();
  const learn = section === 'UNILEARN';
  const sectionMeta = useSectionMeta(section);
  const departments = useDepartments(learn ? user?.university.id : undefined);
  const myDepartment = user?.department ?? null;
  // "My department" with no department on the profile means everything (the server agrees).
  const effectiveDepartment: DepartmentFilter = department === 'mine' && !myDepartment ? 'all' : department;

  const feed = useFeed({
    section,
    department: learn ? effectiveDepartment : null,
    category: filter.category,
    type: filter.type,
    from: filter.from,
    live: active,
  });

  // New posts by connections, pinned on top until the next pull-to-refresh. Not shown while a
  // type or topic filter narrows the feed - a pin must not break what the filter promises.
  const pinnedIds = usePinnedPostIds(section);
  const showPins = filter.type === null && filter.category === null;
  const pinnedQueries = useQueries({
    queries: (showPins ? pinnedIds : []).map((id) => ({
      queryKey: queryKeys.post(id),
      queryFn: () => api.getPost(id),
      staleTime: 60_000,
    })),
  });
  // useQueries returns a new array on every render; this key changes only when a pinned post does.
  const pinnedKey = pinnedQueries.map((query) => `${query.data?.id ?? '-'}:${query.dataUpdatedAt}`).join('|');
  const pinned = useMemo(
    () =>
      pinnedQueries.flatMap((query) =>
        query.data && !query.data.removedByAdmin && query.data.viewer.isConnection !== false ? [query.data] : [],
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pinnedKey],
  );
  const pinnedSet = useMemo(() => new Set(pinned.map((post) => post.id)), [pinned]);
  const posts = useMemo(
    () => (pinned.length > 0 ? [...pinned, ...feed.posts.filter((post) => !pinnedSet.has(post.id))] : feed.posts),
    [pinned, pinnedSet, feed.posts],
  );

  // Promotions live between the posts, in the dashboard's priority order. They are capped by
  // the dashboard's maxItems and only appear in the half of the home page it names, exactly
  // like the surfaces above the feed.
  const admin = useAdminContent();
  const promotions = useMemo(
    () =>
      showsIn(admin.config, 'promotions', section)
        ? admin.promotions.slice(0, admin.config.surfaces.promotions.maxItems)
        : [],
    [admin.config, admin.promotions, section],
  );
  const rows = useMemo(() => interleavePromotions(posts, promotions), [posts, promotions]);

  const refetchFeed = feed.refetch;
  // A manual refresh is what un-pins: the feed goes back to its normal order.
  const pullToRefresh = useManualRefresh(
    useCallback(() => {
      pinnedPosts.clear(section);
      return refetchFeed();
    }, [refetchFeed, section]),
  );
  const contentStyle = useMemo(
    () => ({ ...FEED_PADDING, paddingTop: FEED_PADDING.paddingTop + topInset }),
    [topInset],
  );
  const filtered = isFiltered(filter);

  const openPost = useCallback(
    (post: Post) => router.push({ pathname: '/comments', params: { postId: post.id } }),
    [router],
  );

  // `mutate` is stable; only the id being deleted changes, so only that card re-renders.
  const deleteMutate = deletePost.mutate;
  const removePost = useCallback(
    (postId: string) => deleteMutate(postId, { onSuccess: () => toast.success('Post deleted') }),
    [deleteMutate],
  );
  const deletingId = deletePost.isPending ? deletePost.variables : undefined;
  const renderPost = useCallback(
    ({ item }: { item: FeedRow<Post, AdminPromotion> }) => {
      if (item.kind === 'promotion') return <AdminPromotionCard promotion={item.promotion} />;
      const post = item.post;
      return (
        <>
          {pinnedSet.has(post.id) ? <PinnedLabel /> : null}
          <FeedPostCard post={post} onOpen={openPost} onDelete={removePost} deleting={post.id === deletingId} />
        </>
      );
    },
    [openPost, removePost, deletingId, pinnedSet],
  );

  const departmentChips: { key: DepartmentFilter; label: string }[] = [
    { key: 'mine', label: myDepartment ? `My department (${myDepartment.shortName})` : 'My department' },
    { key: 'all', label: 'All departments' },
    ...(departments.data ?? [])
      .filter((item) => item.id !== myDepartment?.id)
      .map((item) => ({ key: item.id, label: item.shortName })),
  ];
  const departmentName =
    effectiveDepartment === 'all'
      ? 'All departments'
      : effectiveDepartment === 'mine'
        ? (myDepartment?.name ?? 'My department')
        : (departments.data?.find((item) => item.id === effectiveDepartment)?.name ?? 'Department');

  const header = (
    <View>
      {/*
        Banners, promotions and announcements from the admin dashboard. What appears here,
        in what order, and whether anything appears at all is a dashboard setting - see
        lib/adminContent.ts. It renders nothing when there is nothing to show, which is the
        normal state rather than an error.
      */}
      <AdminFeedHeader section={section} />

      {/*
        UniLearn's library: Notes and PYQs, each opening its own screen. Above the department
        chips because material to study is what most people come to this half for.
      */}
      {learn ? <LibraryShelfCards /> : null}

      {learn ? (
        <View className="-mx-4 mb-3">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2 px-4"
            accessibilityRole="radiogroup"
            accessibilityLabel="Department filter"
          >
            {departmentChips.map((chip) => {
              const selected =
                chip.key === department || (chip.key === 'all' && department === 'mine' && !myDepartment);
              return (
                <Pressable
                  key={chip.key}
                  className={cn(
                    'min-h-[34px] flex-row items-center gap-1.5 rounded-full border px-3 active:opacity-80',
                    selected ? 'bg-unilearn border-unilearn' : 'bg-card border-unilearn-border',
                  )}
                  onPress={() => onDepartmentChange(chip.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                >
                  {chip.key === 'mine' ? (
                    <Building2 size={13} color={selected ? colors.onAccent : colors.unilearn} />
                  ) : null}
                  <Text className={cn('text-[12.5px] font-semibold', selected ? 'text-on-accent' : 'text-unilearn')}>
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {!myDepartment ? (
            <Pressable onPress={() => router.push('/edit-profile')} accessibilityRole="link">
              <Text className="text-unilearn mx-4 mt-2 text-[11.5px] underline">
                Showing all departments. Add your department to your profile.
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View className="mb-3 flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-base font-bold" numberOfLines={1}>
            {filtered ? describeFilter(filter) : learn ? departmentName : 'Across the university'}
          </Text>
          {filtered ? (
            <Pressable onPress={onClearFilter} accessibilityRole="button" className="active:opacity-70">
              <Text className="mt-0.5 text-xs font-semibold" style={{ color: sectionMeta.accent }}>
                Clear filter
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );

  return (
    <FlatList
      nativeID={sectionPanelId(section)}
      data={rows}
      keyExtractor={feedRowKey}
      renderItem={renderPost}
      // Cards vary a lot in height (photos, polls, quizzes). FlatList measures each one once
      // and keeps it, instead of re-measuring recycled cells mid-scroll, which made it jump.
      initialNumToRender={6}
      maxToRenderPerBatch={6}
      updateCellsBatchingPeriod={40}
      windowSize={11}
      removeClippedSubviews={Platform.OS === 'android'}
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={contentStyle}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={pullToRefresh.refreshing}
          onRefresh={pullToRefresh.onRefresh}
          tintColor={sectionMeta.accent}
          colors={[sectionMeta.accent]}
          // Android draws the spinner at the top edge, which is under the floating controls.
          progressViewOffset={topInset}
        />
      }
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (feed.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage();
      }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        // First load, or a new department / filter with nothing cached yet: placeholders
        // shaped like this half's cards. A cached feed shows at once instead.
        feed.isLoading ? (
          <FeedSkeleton section={section} />
        ) : feed.isError ? (
          <ErrorState error={feed.error} onRetry={() => void feed.refetch()} />
        ) : (
          <EmptyState
            icon={<Sparkles size={28} color={colors.mutedForeground} />}
            title={
              filter.from === 'connections' && filter.type === null && filter.category === null
                ? 'No posts from your connections yet'
                : filtered
                  ? 'Nothing matches this filter yet'
                  : EMPTY_COPY[section].title
            }
            subtitle={
              filter.from === 'connections'
                ? 'Connect with people from their profiles - their posts show up here.'
                : filtered
                ? 'Try another type or topic, or clear the filter.'
                : canPost
                  ? EMPTY_COPY[section].subtitle
                  : 'Posts from your university will show up here.'
            }
          />
        )
      }
      ListFooterComponent={
        feed.isFetchingNextPage ? (
          <LoadMoreSkeleton />
        ) : posts.length > 0 && !feed.hasNextPage ? (
          <Text className="text-muted-foreground my-4 text-center text-xs">You are all caught up</Text>
        ) : null
      }
    />
  );
});


/** Marks a post pinned because a connection just shared it. */
function PinnedLabel() {
  const { colors } = useTheme();
  return (
    <View className="mb-1.5 ml-1 flex-row items-center gap-1.5" accessibilityRole="text">
      <Pin size={12} color={colors.brand} />
      <Text className="text-brand text-[11.5px] font-bold">New from a connection</Text>
    </View>
  );
}
