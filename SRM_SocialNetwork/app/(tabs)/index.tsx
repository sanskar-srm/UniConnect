import { useRouter } from 'expo-router';
import { GraduationCap, Plus, ShieldAlert, Sparkles } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FilterChip } from '../../components/FilterChip';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { PostCard } from '../../components/PostCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/StateViews';
import { COLORS, FONTS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useNavbarScroll } from '../../context/ScrollContext';
import { useDeletePost, useFeed } from '../../hooks/useFeed';
import { useCategories } from '../../hooks/useMeta';
import { categoryLabel, isVerified, verificationLabel } from '../../lib/format';
import type { Post, PostCategory } from '../../types';

export default function FeedScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { onScrollHandler } = useNavbarScroll();

  const [category, setCategory] = useState<PostCategory | null>(null);
  const { data: categories } = useCategories();
  const deletePost = useDeletePost();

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
  } = useFeed({ category });

  const canPost = user ? isVerified(user.verificationStatus) : false;

  const handleShare = useCallback(async (post: Post) => {
    await Share.share({
      message: `${post.author.fullName} on UniConnect:\n\n${post.content}`,
    });
  }, []);

  const renderPost = useCallback(
    ({ item }: { item: Post }) => (
      <PostCard
        post={item}
        onComment={() => router.push({ pathname: '/comments', params: { postId: item.id } })}
        onPress={() => router.push({ pathname: '/comments', params: { postId: item.id } })}
        onShare={() => void handleShare(item)}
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

        {canPost && (
          <TouchableOpacity
            style={styles.composeBtn}
            onPress={() => router.push('/create-post')}
            activeOpacity={0.85}
          >
            <Plus size={18} color={COLORS.whiteText} />
          </TouchableOpacity>
        )}
      </View>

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
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filterScroll}
              contentContainerStyle={{ paddingRight: 16 }}
            >
              <FilterChip label="All" isActive={category === null} onPress={() => setCategory(null)} />
              {(categories ?? []).map((item) => (
                <FilterChip
                  key={item}
                  label={categoryLabel(item)}
                  isActive={category === item}
                  onPress={() => setCategory(category === item ? null : item)}
                />
              ))}
            </ScrollView>

            <View style={styles.feedHeaderRow}>
              <Text style={styles.feedTitle}>
                {category ? `${categoryLabel(category)} feed` : 'Academic feed'}
              </Text>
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
              title={category ? 'Nothing in this category yet' : 'The feed is empty'}
              subtitle={
                canPost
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
      </KeyboardAvoidingWrapper>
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
  composeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryBrown,
    alignItems: 'center',
    justifyContent: 'center',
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
  filterScroll: { marginBottom: 14 },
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
