import { useRouter } from 'expo-router';
import { Building2, Sparkles } from 'lucide-react-native';
import React, { useCallback } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useDeletePost, useFeed } from '../hooks/useFeed';
import { useDepartments } from '../hooks/useMeta';
import type { DepartmentFilter, Post, PostSection } from '../types';
import { describeFilter, isFiltered, type FeedFilter } from './FeedFilterSheet';
import { PostCard, shareMessage } from './PostCard';
import { FeedSkeleton, LoadMoreSkeleton } from './PostSkeletons';
import { SECTION_META, sectionPanelId } from './SectionSwitcher';
import { EmptyState, ErrorState } from './StateViews';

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
}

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
export function SectionFeed({
  section,
  active,
  filter,
  onClearFilter,
  department,
  onDepartmentChange,
  onScroll,
  canPost,
}: SectionFeedProps) {
  const router = useRouter();
  const { user } = useAuth();
  const deletePost = useDeletePost();
  const learn = section === 'UNILEARN';
  const departments = useDepartments(learn ? user?.university.id : undefined);
  const myDepartment = user?.department ?? null;
  // "My department" with no department on the profile means everything (the server agrees).
  const effectiveDepartment: DepartmentFilter = department === 'mine' && !myDepartment ? 'all' : department;

  const feed = useFeed({
    section,
    department: learn ? effectiveDepartment : null,
    category: filter.category,
    type: filter.type,
    live: active,
  });
  const { posts } = feed;
  const filtered = isFiltered(filter);

  const openPost = useCallback(
    (post: Post) => router.push({ pathname: '/comments', params: { postId: post.id } }),
    [router],
  );

  const renderPost = useCallback(
    ({ item }: { item: Post }) => (
      <PostCard
        post={item}
        onComment={() => openPost(item)}
        onPress={() => openPost(item)}
        onShare={() => void Share.share({ title: item.title ?? 'UniConnect Post', message: shareMessage(item) })}
        {...(item.viewer.isAuthor
          ? {
              onDelete: () => deletePost.mutate(item.id),
              deleting: deletePost.isPending && deletePost.variables === item.id,
            }
          : {})}
      />
    ),
    [openPost, deletePost],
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
      {learn ? (
        <View style={styles.deptBlock}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.deptRow}
            accessibilityRole="radiogroup"
            accessibilityLabel="Department filter"
          >
            {departmentChips.map((chip) => {
              const selected =
                chip.key === department || (chip.key === 'all' && department === 'mine' && !myDepartment);
              return (
                <TouchableOpacity
                  key={chip.key}
                  style={[styles.deptChip, selected && styles.deptChipOn]}
                  onPress={() => onDepartmentChange(chip.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                >
                  {chip.key === 'mine' ? (
                    <Building2 size={13} color={selected ? COLORS.whiteText : COLORS.unilearn} />
                  ) : null}
                  <Text style={[styles.deptText, selected && styles.deptTextOn]}>{chip.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          {!myDepartment ? (
            <TouchableOpacity onPress={() => router.push('/edit-profile')} accessibilityRole="link">
              <Text style={styles.deptPrompt}>
                Showing all departments. Add your department to your profile to see your own first.
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      <View style={styles.feedHeaderRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.feedTitle} numberOfLines={1}>
            {filtered ? describeFilter(filter) : learn ? departmentName : 'Across the university'}
          </Text>
          {filtered ? (
            <TouchableOpacity onPress={onClearFilter} accessibilityRole="button">
              <Text style={[styles.clearFilter, { color: SECTION_META[section].accent }]}>Clear filter</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        {posts.length > 0 ? (
          <Text style={styles.feedCount}>
            {posts.length}
            {feed.hasNextPage ? '+' : ''} posts
          </Text>
        ) : null}
      </View>
    </View>
  );

  return (
    <FlatList
      nativeID={sectionPanelId(section)}
      data={posts}
      keyExtractor={(item) => item.id}
      renderItem={renderPost}
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={feed.isRefetching && !feed.isFetchingNextPage && !feed.isLoading}
          onRefresh={() => void feed.refetch()}
          tintColor={SECTION_META[section].accent}
          colors={[SECTION_META[section].accent]}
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
            icon={<Sparkles size={30} color={COLORS.mutedText} />}
            title={filtered ? 'Nothing matches this filter yet' : EMPTY_COPY[section].title}
            subtitle={
              filtered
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
          <Text style={styles.endOfFeed}>You are all caught up</Text>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  listContent: { padding: 16, paddingTop: 12, paddingBottom: 110 },
  deptBlock: { marginBottom: 12, marginHorizontal: -16 },
  deptRow: { paddingHorizontal: 16, gap: 8 },
  deptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.unilearnBorder,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    paddingHorizontal: 12,
    minHeight: 34,
  },
  deptChipOn: { backgroundColor: COLORS.unilearn, borderColor: COLORS.unilearn },
  deptText: { fontSize: 12.5, fontWeight: FONTS.semibold as any, color: COLORS.unilearn },
  deptTextOn: { color: COLORS.whiteText },
  deptPrompt: {
    fontSize: 11.5,
    color: COLORS.unilearn,
    marginTop: 8,
    marginHorizontal: 16,
    textDecorationLine: 'underline',
  },
  feedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  feedTitle: { fontSize: 16, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  clearFilter: { fontSize: 12, fontWeight: FONTS.semibold as any, marginTop: 2 },
  feedCount: { fontSize: 12, color: COLORS.mutedText, fontWeight: FONTS.medium as any },
  endOfFeed: { textAlign: 'center', fontSize: 12, color: COLORS.mutedText, marginVertical: 18 },
});
