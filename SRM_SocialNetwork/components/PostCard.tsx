import { useRouter } from 'expo-router';
import { ChartNoAxesColumn, ListChecks, Megaphone } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { usePostReaction } from '../hooks/useFeed';
import { audienceLabel, categoryColor, categoryLabel, isVerified } from '../lib/format';
import type { Post } from '../types';
import { AuthorHeader } from './AuthorHeader';
import { InteractionButtons } from './InteractionButtons';
import { PollBlock, QuizBlock } from './PostChoices';
import { TagPill } from './TagPill';

interface PostCardProps {
  post: Post;
  onComment: () => void;
  onShare: () => void;
  onPress?: () => void;
  onDelete?: () => void;
  deleting?: boolean;
  /** Tapping the author opens their profile. Off where the card already sits on that profile. */
  authorLink?: boolean;
}

/** Opens a member's profile; your own is the Profile tab. */
export function useOpenProfile() {
  const router = useRouter();
  const { user } = useAuth();
  return (userId: string) => {
    if (userId === user?.id) router.push('/(tabs)/profile');
    else router.push({ pathname: '/user/[id]', params: { id: userId } });
  };
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  onComment,
  onShare,
  onPress,
  onDelete,
  deleting,
  authorLink = true,
}) => {
  const { user } = useAuth();
  const openProfile = useOpenProfile();
  const toggleLike = usePostReaction('like');
  const toggleUprank = usePostReaction('uprank');
  // Reacting, voting and answering need a verified account - the server enforces the same.
  const canInteract = user ? isVerified(user.verificationStatus) : false;
  const isAnnouncement = post.type === 'ANNOUNCEMENT';

  return (
    <View style={[styles.cardContainer, isAnnouncement && styles.announcementCard]}>
      {isAnnouncement && post.audience ? (
        <View style={styles.announcementBanner}>
          <Megaphone size={14} color={COLORS.facultyBlue} />
          <Text style={styles.announcementText}>Announcement</Text>
          <Text style={styles.announcementAudience} numberOfLines={1}>
            • For {audienceLabel(post.audience, post.audienceDepartment?.name).toLowerCase()}
          </Text>
        </View>
      ) : null}

      <AuthorHeader
        author={post.author}
        createdAt={post.createdAt}
        badgeLabel={categoryLabel(post.category)}
        badgeColor={categoryColor(post.category)}
        {...(authorLink ? { onPress: () => openProfile(post.author.id) } : {})}
      />

      {post.type === 'POLL' || post.type === 'QUIZ' ? (
        <View style={styles.kindRow}>
          {post.type === 'POLL' ? (
            <ChartNoAxesColumn size={13} color={COLORS.grantText} />
          ) : (
            <ListChecks size={13} color={COLORS.grantText} />
          )}
          <Text style={styles.kindText}>{post.type === 'POLL' ? 'Poll' : 'MCQ Quiz'}</Text>
        </View>
      ) : null}

      <TouchableOpacity activeOpacity={onPress ? 0.7 : 1} onPress={onPress} disabled={!onPress}>
        {post.title ? <Text style={styles.titleText}>{post.title}</Text> : null}
        <Text style={[styles.contentText, (post.poll || post.quiz) && styles.questionText]}>{post.content}</Text>
      </TouchableOpacity>

      {post.poll ? <PollBlock post={post} canAnswer={canInteract} /> : null}
      {post.quiz ? <QuizBlock post={post} canAnswer={canInteract && !post.viewer.isAuthor} /> : null}

      {post.tags.length > 0 && (
        <View style={styles.tagsRow}>
          {post.tags.map((tag) => (
            <TagPill key={tag} label={tag} />
          ))}
        </View>
      )}

      <InteractionButtons
        likeCount={post.likeCount}
        liked={post.viewer.liked}
        uprankCount={post.uprankCount}
        upranked={post.viewer.upranked}
        commentCount={post.commentCount}
        {...(canInteract ? { onLike: () => toggleLike(post) } : {})}
        {...(canInteract && !post.viewer.isAuthor ? { onUprank: () => toggleUprank(post) } : {})}
        onComment={onComment}
        onShare={onShare}
        {...(onDelete ? { onDelete } : {})}
        {...(deleting !== undefined ? { deleting } : {})}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  announcementCard: { borderColor: COLORS.facultyBlueBorder },
  announcementBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.facultyBlueSoft,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 12,
  },
  announcementText: { fontSize: 12, fontWeight: FONTS.bold as any, color: COLORS.facultyBlue },
  announcementAudience: { flexShrink: 1, fontSize: 12, color: COLORS.facultyBlue },
  kindRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 6 },
  kindText: {
    fontSize: 10.5,
    fontWeight: FONTS.bold as any,
    color: COLORS.grantText,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  titleText: {
    fontSize: 15,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    marginBottom: 4,
  },
  contentText: {
    fontSize: 14,
    color: COLORS.darkText,
    lineHeight: 20,
    marginBottom: 10,
  },
  questionText: { fontWeight: FONTS.semibold as any, fontSize: 14.5 },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 },
});
