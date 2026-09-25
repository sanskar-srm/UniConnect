import { useRouter } from 'expo-router';
import { GraduationCap, Menu, ShieldAlert, Sparkles } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  describeFilter,
  FeedFilterSheet,
  isFiltered,
  NO_FILTER,
  type FeedFilter,
} from '../../components/FeedFilterSheet';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { PostCard } from '../../components/PostCard';
import { SearchBar } from '../../components/SearchBar';
import { EmptyState, ErrorState, LoadingState } from '../../components/StateViews';
import { UserSearchResults } from '../../components/UserSearchResults';
import { COLORS, FONTS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useDrawer } from '../../context/DrawerContext';
import { useNavbarScroll } from '../../context/ScrollContext';
import { useDeletePost, useFeed } from '../../hooks/useFeed';
import { useCategories, usePostTypes } from '../../hooks/useMeta';
import { isVerified, verificationLabel } from '../../lib/format';
import type { Post } from '../../types';

export default function FeedScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { openDrawer } = useDrawer();
  const { onScrollHandler } = useNavbarScroll();

  // Kept while the tab is mounted, so leaving Home and coming back keeps the filter.
  const [filter, setFilter] = useState<FeedFilter>(NO_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  const [peopleQuery, setPeopleQuery] = useState('');
  const searching = peopleQuery.trim().length > 0;
  const { data: categories } = useCategories();
  const { data: postTypes } = usePostTypes();
  const deletePost = useDeletePost();
  const filtered = isFiltered(filter);

  const {
    posts,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useFeed({ category: filter.category, type: filter.type, live: true });

  const canPost = user ? isVerified(user.verificationStatus) : false;

  const handleShare = useCallback((post: Post) => {
    void Share.share({
      title: post.title ?? 'UniConnect Post',
      message: `${post.author.fullName} on UniConnect:\n\n${post.content}`,
    });
  }, []);

  const renderPost = useCallback(
    ({ item }: { item: Post }) => (
      <PostCard
        post={item}
        onComment={() =>
          router.push({
            pathname: '/comments',
            params: { postId: item.id },
          })
        }
        onPress={() =>
          router.push({
            pathname: '/comments',
            params: { postId: item.id },
          })
        }
        onShare={() => handleShare(item)}
        {...(item.author.id === user?.id
          ? {
              onDelete: () => deletePost.mutate(item.id),
              deleting: deletePost.isPending && deletePost.variables === item.id,
            }
          : {})}
      />
    ),
    [router, user?.id, handleShare, deletePost],
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingWrapper>
        <View style={styles.header}>
        <View style={styles.logoRow}>
          <View style={styles.logoBadge}>
            <GraduationCap size={20} color={COLORS.whiteText} />
          </View>
          <View>
            <Text style={styles.brandTitle}>
              Uni<Text style={styles.brandAccent}>Connect</Text>
            </Text>
            <Text style={styles.brandSubtitle}>
              {user?.university.shortName ?? 'VERIFIED ACADEMIC NETWORK'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.menuBtn}
          onPress={openDrawer}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Open navigation menu"
        >
          <Menu size={20} color={COLORS.primaryDark} strokeWidth={2.2} />
        </TouchableOpacity>
      </View>

      <View style={styles.searchWrapper}>
        <SearchBar
          value={peopleQuery}
          onChangeText={setPeopleQuery}
          placeholder="Search people by name, department, university..."
          onFilterPress={() => setFilterOpen(true)}
          isFilterActive={filtered}
        />
      </View>

      {searching ? (
        <UserSearchResults
          query={peopleQuery}
          onSelect={(person) => router.push({ pathname: '/user/[id]', params: { id: person.id } })}
          contentContainerStyle={styles.listContent}
          onScroll={onScrollHandler}
        />
      ) : (
      <>
      {user && !canPost && (
        <View style={styles.verificationBanner}>
          <ShieldAlert size={16} color={COLORS.grantText} />
          <Text style={styles.verificationText}>
            {verificationLabel(user.verificationStatus)} - you can read the feed, but posting
            needs a verified university email.
          </Text>
        </View>
      )}

      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={renderPost}
        onScroll={onScrollHandler}
        scrollEventThrottle={16}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching && !isFetchingNextPage}
            onRefresh={() => void refetch()}
            tintColor={COLORS.accentOrange}
            colors={[COLORS.accentOrange]}
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
        }}
        ListHeaderComponent={
          <View>
            <View style={styles.feedHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.feedTitle} numberOfLines={1}>
                  {filtered ? describeFilter(filter) : 'Academic feed'}
                </Text>
                {filtered ? (
                  <TouchableOpacity onPress={() => setFilter(NO_FILTER)} accessibilityRole="button">
                    <Text style={styles.clearFilter}>Clear filter</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {posts.length > 0 && (
                <Text style={styles.feedCount}>
                  {posts.length}
                  {hasNextPage ? '+' : ''} posts
                </Text>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <LoadingState label="Loading the feed..." />
          ) : isError ? (
            <ErrorState error={error} onRetry={() => void refetch()} />
          ) : (
            <EmptyState
              icon={<Sparkles size={30} color={COLORS.mutedText} />}
              title={filtered ? 'Nothing matches this filter yet' : 'The feed is empty'}
              subtitle={
                filtered
                  ? 'Try another type or topic, or clear the filter.'
                  : canPost
                    ? 'Be the first to post something for your university.'
                    : 'Posts from your university will show up here.'
              }
            />
          )
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <ActivityIndicator style={{ marginVertical: 18 }} color={COLORS.accentOrange} />
          ) : posts.length > 0 && !hasNextPage ? (
            <Text style={styles.endOfFeed}>You are all caught up</Text>
          ) : null
        }
      />
      </>
      )}
      </KeyboardAvoidingWrapper>

      <FeedFilterSheet
        visible={filterOpen}
        value={filter}
        types={postTypes ?? []}
        categories={categories ?? []}
        onApply={(next) => {
          setFilter(next);
          setFilterOpen(false);
        }}
        onClose={() => setFilterOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF7F2' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.lightBeige,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderBeige,
  },
  logoRow: { flexDirection: 'row', alignItems: 'center' },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primaryBrown,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: FONTS.bold as any,
    color: COLORS.primaryDark,
    letterSpacing: -0.5,
  },
  brandAccent: { color: COLORS.accentOrange },
  brandSubtitle: {
    fontSize: 9,
    fontWeight: FONTS.bold as any,
    color: COLORS.mutedText,
    letterSpacing: 0.8,
  },
  menuBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrapper: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: '#FAF7F2',
  },
  verificationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.subCardBackground,
    borderBottomWidth: 1,
    borderBottomColor: '#F5DCA8',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  verificationText: {
    flex: 1,
    fontSize: 11.5,
    color: COLORS.grantText,
    marginLeft: 8,
    lineHeight: 16,
  },
  listContent: { padding: 16, paddingBottom: 110 },
  clearFilter: { fontSize: 12, color: COLORS.accentOrange, fontWeight: FONTS.semibold as any, marginTop: 2 },
  feedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  feedTitle: { fontSize: 16, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  feedCount: { fontSize: 12, color: COLORS.mutedText, fontWeight: FONTS.medium as any },
  endOfFeed: {
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.mutedText,
    marginVertical: 18,
  },
});
