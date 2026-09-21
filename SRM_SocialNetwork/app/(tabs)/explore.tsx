import { useRouter } from 'expo-router';
import { SearchX } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FilterChip } from '../../components/FilterChip';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { PostCard } from '../../components/PostCard';
import { SearchBar } from '../../components/SearchBar';
import { EmptyState, ErrorState, LoadingState } from '../../components/StateViews';
import { COLORS, FONTS } from '../../constants/theme';
import { useNavbarScroll } from '../../context/ScrollContext';
import { useFeed } from '../../hooks/useFeed';
import { useCategories } from '../../hooks/useMeta';
import { categoryLabel } from '../../lib/format';
import type { Post, PostCategory } from '../../types';

export default function ExploreScreen() {
  const router = useRouter();
  const { onScrollHandler } = useNavbarScroll();

  const [category, setCategory] = useState<PostCategory | null>(null);
  const [query, setQuery] = useState('');
  const { data: categories } = useCategories();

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
  } = useFeed({ category, live: false });

  // The category filter runs on the server; the text query narrows what has been loaded so
  // far. There is no full-text search endpoint yet, and the UI says so rather than pretending.
  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return posts;

    return posts.filter(
      (post) =>
        post.content.toLowerCase().includes(needle) ||
        (post.title ?? '').toLowerCase().includes(needle) ||
        post.author.fullName.toLowerCase().includes(needle) ||
        post.tags.some((tag) => tag.toLowerCase().includes(needle)),
    );
  }, [posts, query]);

  const renderPost = ({ item }: { item: Post }) => (
    <PostCard
      post={item}
      onComment={() => router.push({ pathname: '/comments', params: { postId: item.id } })}
      onPress={() => router.push({ pathname: '/comments', params: { postId: item.id } })}
      onShare={() =>
        void Share.share({ message: `${item.author.fullName} on UniConnect:\n\n${item.content}` })
      }
    />
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingWrapper>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Explore</Text>
          <Text style={styles.headerSubtitle}>Browse by category across your university</Text>
        </View>

        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          renderItem={renderPost}
          onScroll={onScrollHandler}
          scrollEventThrottle={16}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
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
              <SearchBar
                value={query}
                onChangeText={setQuery}
                placeholder="Filter the posts you have loaded..."
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.filterScroll}
                contentContainerStyle={{ paddingRight: 16 }}
              >
                <FilterChip
                  label="All"
                  isActive={category === null}
                  onPress={() => setCategory(null)}
                />
                {(categories ?? []).map((item) => (
                  <FilterChip
                    key={item}
                    label={categoryLabel(item)}
                    isActive={category === item}
                    onPress={() => setCategory(category === item ? null : item)}
                  />
                ))}
              </ScrollView>

              {query.trim().length > 0 && (
                <Text style={styles.searchNote}>
                  {results.length} match{results.length === 1 ? '' : 'es'} in {posts.length} loaded
                  post{posts.length === 1 ? '' : 's'}
                  {hasNextPage ? ' - scroll down to load and search more' : ''}
                </Text>
              )}
            </View>
          }
          ListEmptyComponent={
            isLoading ? (
              <LoadingState label="Loading posts..." />
            ) : isError ? (
              <ErrorState error={error} onRetry={() => void refetch()} />
            ) : query.trim() ? (
              <EmptyState
                icon={<SearchX size={30} color={COLORS.mutedText} />}
                title="No matches"
                subtitle="Nothing in the loaded posts matches that search."
              />
            ) : (
              <EmptyState
                title={category ? 'Nothing in this category yet' : 'Nothing to explore yet'}
                subtitle="Posts from your university will appear here."
              />
            )
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <ActivityIndicator style={{ marginVertical: 18 }} color={COLORS.accentOrange} />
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.lightBeige,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderBeige,
  },
  headerTitle: { fontSize: 18, fontWeight: FONTS.bold as any, color: COLORS.primaryDark },
  headerSubtitle: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 2 },
  listContent: { padding: 16, paddingBottom: 110 },
  filterScroll: { marginBottom: 14 },
  searchNote: {
    fontSize: 11.5,
    color: COLORS.mutedText,
    marginBottom: 12,
    lineHeight: 16,
  },
});
