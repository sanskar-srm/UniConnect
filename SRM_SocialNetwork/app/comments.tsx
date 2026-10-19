import { useLocalSearchParams, useRouter } from 'expo-router';
import { MessageSquare, Send, Trash2, VenetianMask } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import { FlatList, Platform, Pressable, Share, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { AdminBadge } from '../components/AdminBadge';
import { Avatar } from '../components/Avatar';
import { FacultyBadge } from '../components/FacultyBadge';
import { ScreenHeader } from '../components/ScreenHeader';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { PostCard, shareMessage, useOpenProfile } from '../components/PostCard';
import { CommentsSkeleton, PostCardSkeleton } from '../components/PostSkeletons';
import { EmptyState, ErrorState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { useComments, useCreateComment, useDeleteComment, usePost } from '../hooks/useComments';
import { ApiError } from '../lib/api';
import { displayName, isVerified, timeAgo } from '../lib/format';
import type { Comment } from '../types';
import { useTheme } from '../theme';

function AnonAvatar({ author = false }: { author?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      className={cn(
        'h-[34px] w-[34px] items-center justify-center rounded-full',
        author ? 'bg-confession' : 'bg-confession-soft',
      )}
    >
      <VenetianMask size={17} color={author ? colors.onAccent : colors.confession} />
    </View>
  );
}

export default function CommentsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const { user } = useAuth();

  const postQuery = usePost(postId);
  const commentsQuery = useComments(postId);
  const createComment = useCreateComment(postId ?? '');
  const deleteComment = useDeleteComment(postId ?? '');

  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const composerRef = useRef<TextInput>(null);
  const openProfile = useOpenProfile();

  const post = postQuery.data;
  const canComment = user ? isVerified(user.verificationStatus) : false;

  const send = async () => {
    const content = draft.trim();
    if (!content || createComment.isPending) return;

    setError(null);
    try {
      await createComment.mutateAsync(content);
      setDraft('');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not post the comment.');
    }
  };

  // Avatar and name both open the commenter's own profile (yours opens the Profile tab).
  // On a confession there is no profile to open: everyone is a per-post alias.
  const renderComment = ({ item }: { item: Comment }) => {
    const author = item.author;
    const mine = item.isMine ?? author?.id === user?.id;
    return (
      <View className="mb-4 flex-row">
        {author ? (
          <Pressable
            onPress={() => openProfile(author.id)}
            className="active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel={`Open ${displayName(author)}'s profile`}
            hitSlop={4}
          >
            <Avatar
              name={author.fullName}
              uri={author.avatarUrl}
              preset={author.avatarPreset}
              size={34}
              role={author.role}
              admin={author.isAdmin}
            />
          </Pressable>
        ) : (
          <AnonAvatar author={item.anonymous?.isPostAuthor} />
        )}

        {/* An admin's comment gets the golden treatment: gold tint and border. */}
        <View
          className={cn(
            'ml-2.5 flex-1 rounded-2xl rounded-tl-md border p-3 shadow-sm shadow-black/5',
            author?.isAdmin ? 'bg-admin-soft border-admin-border' : 'bg-card border-border',
          )}
        >
          <View className="flex-row items-center justify-between">
            {author ? (
              <Pressable
                className="shrink flex-row items-center active:opacity-70"
                onPress={() => openProfile(author.id)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${displayName(author)}'s profile`}
              >
                <Text className="shrink text-[13px] font-bold" numberOfLines={1}>
                  {displayName(author)}
                </Text>
                <FacultyBadge role={author.role} />
                <AdminBadge isAdmin={author.isAdmin} />
              </Pressable>
            ) : (
              <Text className="shrink text-[13px] font-bold text-confession" numberOfLines={1}>
                {item.anonymous?.alias ?? 'Anonymous'}
                {mine ? <Text className="text-muted-foreground text-[11.5px] font-normal"> (you)</Text> : null}
              </Text>
            )}
            <Text className="text-muted-foreground ml-2 text-[11px]">{timeAgo(item.createdAt)}</Text>
          </View>

          <Text className="mt-1 text-[13.5px] leading-[19px] text-subtle">{item.content}</Text>

          {mine && (
            <Button
              variant="ghost"
              size="xs"
              onPress={() => deleteComment.mutate(item.id)}
              disabled={deleteComment.isPending}
              className="active:bg-destructive/10 -ml-2 mt-1 h-7 self-start"
            >
              <Trash2 size={13} color={colors.destructive} />
              <Text className="text-destructive text-[11px] font-semibold">Delete</Text>
            </Button>
          )}
        </View>
      </View>
    );
  };

  const anonymousThread = post?.anonymous === true;

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScreenHeader title={`Discussion${post ? ` (${post.commentCount})` : ''}`} onBack={() => router.back()} />

      <KeyboardAvoidingWrapper keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
        {postQuery.isLoading ? (
          <View className="p-4 pb-5">
            <PostCardSkeleton kind="text" />
            <CommentsSkeleton />
          </View>
        ) : postQuery.isError ? (
          <ErrorState error={postQuery.error} onRetry={() => void postQuery.refetch()} />
        ) : (
          <FlatList
            data={commentsQuery.comments}
            keyExtractor={(item) => item.id}
            renderItem={renderComment}
            contentContainerClassName="p-4 pb-5"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
            onEndReachedThreshold={0.4}
            onEndReached={() => {
              if (commentsQuery.hasNextPage && !commentsQuery.isFetchingNextPage) {
                void commentsQuery.fetchNextPage();
              }
            }}
            ListHeaderComponent={
              post ? (
                <PostCard
                  post={post}
                  onComment={() => composerRef.current?.focus()}
                  onShare={() =>
                    void Share.share({
                      title: post.title ?? 'UniConnect Post',
                      message: shareMessage(post),
                    })
                  }
                />
              ) : null
            }
            ListEmptyComponent={
              commentsQuery.isLoading ? (
                <CommentsSkeleton />
              ) : commentsQuery.isError ? (
                <ErrorState error={commentsQuery.error} onRetry={() => void commentsQuery.refetch()} />
              ) : (
                <EmptyState
                  icon={<MessageSquare size={28} color={colors.mutedForeground} />}
                  title="No comments yet"
                  subtitle={
                    canComment
                      ? anonymousThread
                        ? 'Replies here are anonymous too.'
                        : 'Start the discussion.'
                      : 'Verify a university email to join the discussion.'
                  }
                />
              )
            }
            ListFooterComponent={commentsQuery.isFetchingNextPage ? <CommentsSkeleton count={1} /> : null}
          />
        )}

        {error && <Text className="text-destructive px-4 pb-1.5 text-xs">{error}</Text>}

        {canComment ? (
          <View className="bg-card border-border flex-row items-end gap-2.5 border-t px-3 py-2.5">
            {anonymousThread ? (
              <AnonAvatar />
            ) : (
              <Avatar
                name={user?.fullName ?? '?'}
                uri={user?.avatarUrl}
                preset={user?.avatarPreset}
                size={34}
                role={user?.role}
              />
            )}
            <Textarea
              ref={composerRef}
              className="max-h-[110px] min-h-10 flex-1 rounded-[20px] bg-background px-3.5 text-[13.5px] shadow-none"
              style={{ paddingTop: Platform.OS === 'ios' ? 11 : 8, paddingBottom: Platform.OS === 'ios' ? 11 : 8 }}
              placeholder={anonymousThread ? 'Reply anonymously...' : 'Write a comment...'}
              placeholderTextColor={colors.mutedForeground}
              value={draft}
              onChangeText={setDraft}
              numberOfLines={5}
              maxLength={2000}
            />
            <Button
              size="icon"
              onPress={send}
              disabled={!draft.trim()}
              loading={createComment.isPending}
              accessibilityLabel="Post comment"
              className="h-10 w-10 rounded-full sm:h-10 sm:w-10"
            >
              <Send size={16} color={colors.primaryForeground} />
            </Button>
          </View>
        ) : (
          <View className="bg-card border-border border-t p-3.5">
            <Text className="text-muted-foreground text-center text-xs">
              Commenting needs a verified university email.
            </Text>
          </View>
        )}
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
