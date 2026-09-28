import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, MessageSquare, Send, Trash2, VenetianMask } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../components/Avatar';
import { FacultyBadge } from '../components/FacultyBadge';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { PostCard, shareMessage, useOpenProfile } from '../components/PostCard';
import { CommentsSkeleton, PostCardSkeleton } from '../components/PostSkeletons';
import { EmptyState, ErrorState } from '../components/StateViews';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import {
  useComments,
  useCreateComment,
  useDeleteComment,
  usePost,
} from '../hooks/useComments';
import { ApiError } from '../lib/api';
import { displayName, isVerified, timeAgo } from '../lib/format';
import type { Comment } from '../types';

export default function CommentsScreen() {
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
      <View style={styles.commentRow}>
        {author ? (
          <TouchableOpacity
            onPress={() => openProfile(author.id)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`Open ${displayName(author)}'s profile`}
            hitSlop={4}
          >
            <Avatar name={author.fullName} uri={author.avatarUrl} size={34} role={author.role} />
          </TouchableOpacity>
        ) : (
          <View style={[styles.anonAvatar, item.anonymous?.isPostAuthor && styles.anonAvatarAuthor]}>
            <VenetianMask size={17} color={item.anonymous?.isPostAuthor ? COLORS.whiteText : COLORS.confessionInk} />
          </View>
        )}

        <View style={styles.commentBody}>
          <View style={styles.commentHeader}>
            {author ? (
              <TouchableOpacity
                style={styles.commentAuthorRow}
                onPress={() => openProfile(author.id)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Open ${displayName(author)}'s profile`}
              >
                <Text style={styles.commentAuthor} numberOfLines={1}>
                  {displayName(author)}
                </Text>
                <FacultyBadge role={author.role} />
              </TouchableOpacity>
            ) : (
              <Text style={[styles.commentAuthor, styles.anonName]} numberOfLines={1}>
                {item.anonymous?.alias ?? 'Anonymous'}
                {mine ? <Text style={styles.anonYou}> (you)</Text> : null}
              </Text>
            )}
            <Text style={styles.commentTime}>{timeAgo(item.createdAt)}</Text>
          </View>

          <Text style={styles.commentText}>{item.content}</Text>

          {mine && (
            <TouchableOpacity
              onPress={() => deleteComment.mutate(item.id)}
              disabled={deleteComment.isPending}
              style={styles.deleteBtn}
            >
              <Trash2 size={13} color="#B23A3A" />
              <Text style={styles.deleteText}>Delete</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const anonymousThread = post?.anonymous === true;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={COLORS.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          Discussion{post ? ` (${post.commentCount})` : ''}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingWrapper
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        {postQuery.isLoading ? (
          <View style={styles.listContent}>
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
            contentContainerStyle={styles.listContent}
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
                <ErrorState
                  error={commentsQuery.error}
                  onRetry={() => void commentsQuery.refetch()}
                />
              ) : (
                <EmptyState
                  icon={<MessageSquare size={28} color={COLORS.mutedText} />}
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
            ListFooterComponent={
              commentsQuery.isFetchingNextPage ? <CommentsSkeleton count={1} /> : null
            }
          />
        )}

        {error && <Text style={styles.errorText}>{error}</Text>}

        {canComment ? (
          <View style={styles.composer}>
            {anonymousThread ? (
              <View style={styles.anonAvatar}>
                <VenetianMask size={17} color={COLORS.confessionInk} />
              </View>
            ) : (
              <Avatar name={user?.fullName ?? '?'} uri={user?.avatarUrl} size={34} role={user?.role} />
            )}
            <TextInput
              ref={composerRef}
              style={styles.composerInput}
              placeholder={anonymousThread ? 'Reply anonymously...' : 'Write a comment...'}
              placeholderTextColor={COLORS.mutedText}
              value={draft}
              onChangeText={setDraft}
              multiline
              maxLength={2000}
            />
            <TouchableOpacity
              onPress={send}
              disabled={!draft.trim() || createComment.isPending}
              style={[
                styles.sendBtn,
                (!draft.trim() || createComment.isPending) && styles.sendBtnDisabled,
              ]}
            >
              {createComment.isPending ? (
                <ActivityIndicator size="small" color={COLORS.whiteText} />
              ) : (
                <Send size={16} color={COLORS.whiteText} />
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.lockedComposer}>
            <Text style={styles.lockedText}>
              Commenting needs a verified university email.
            </Text>
          </View>
        )}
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
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  listContent: { padding: 16, paddingBottom: 20 },
  commentRow: { flexDirection: 'row', marginBottom: 16 },
  anonAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.confessionSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anonAvatarAuthor: { backgroundColor: COLORS.confessionInk },
  anonName: { color: COLORS.confessionInk, flexShrink: 1 },
  anonYou: { fontSize: 11.5, fontWeight: FONTS.regular as any, color: COLORS.mutedText },
  commentBody: {
    flex: 1,
    marginLeft: 10,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 12,
  },
  commentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  commentAuthorRow: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  commentAuthor: {
    fontSize: 13,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    flexShrink: 1,
  },
  commentTime: { fontSize: 11, color: COLORS.mutedText, marginLeft: 8 },
  commentText: { fontSize: 13.5, color: COLORS.secondaryText, lineHeight: 19, marginTop: 4 },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  deleteText: { fontSize: 11, color: '#B23A3A', marginLeft: 4, fontWeight: FONTS.semibold as any },
  errorText: {
    fontSize: 12,
    color: '#B23A3A',
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.cardBackground,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderBeige,
  },
  composerInput: {
    flex: 1,
    marginHorizontal: 10,
    maxHeight: 110,
    minHeight: 40,
    backgroundColor: '#FCFAF7',
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'ios' ? 11 : 8,
    paddingBottom: Platform.OS === 'ios' ? 11 : 8,
    fontSize: 13.5,
    color: COLORS.darkText,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryBrown,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.4 },
  lockedComposer: {
    padding: 14,
    backgroundColor: COLORS.cardBackground,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderBeige,
  },
  lockedText: { fontSize: 12, color: COLORS.mutedText, textAlign: 'center' },
});
