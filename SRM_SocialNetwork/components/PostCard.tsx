import { useRouter } from 'expo-router';
import { ChartNoAxesColumn, Hand, ListChecks, Megaphone, Trophy, UsersRound } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { commentLabelFor } from '../constants/labels';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { usePostReaction } from '../hooks/useFeed';
import { audienceLabel, categoryColor, categoryLabel, isVerified } from '../lib/format';
import { DoubleTapLike } from './DoubleTapLike';
import { AnonymousHeader, ImageBlock, MeetupBlock, TeamBlock } from './PostBlocks';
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
  const isUniLife = post.section === 'UNILIFE';
  const kind = KIND_META[post.type];
  const hasText = post.content.trim().length > 0 || !!post.title;
  // UniLife: double tap likes (like only - the same call the heart button makes, "set liked").
  const likeByDoubleTap = canInteract && isUniLife ? () => toggleLike(post, true) : undefined;

  const body = (
    <>
      {post.type === 'IMAGE' ? <ImageBlock post={post} /> : null}
      {post.title ? <Text style={styles.titleText}>{post.title}</Text> : null}
      {hasText && post.content.trim() ? (
        <Text style={[styles.contentText, (post.poll || post.quiz) && styles.questionText]}>{post.content}</Text>
      ) : null}
    </>
  );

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

      {post.author ? (
        <AuthorHeader
          author={post.author}
          createdAt={post.createdAt}
          badgeLabel={categoryLabel(post.category)}
          badgeColor={categoryColor(post.category)}
          {...(authorLink ? { onPress: () => openProfile(post.author!.id) } : {})}
        />
      ) : (
        <AnonymousHeader post={post} />
      )}

      {kind ? (
        <View style={styles.kindRow}>
          <kind.icon size={13} color={kind.color} />
          <Text style={[styles.kindText, { color: kind.color }]}>{kind.label}</Text>
        </View>
      ) : null}

      {likeByDoubleTap ? (
        <DoubleTapLike
          onLike={likeByDoubleTap}
          {...(onPress ? { onPress } : {})}
          accessibilityLabel={post.title ?? (post.content.slice(0, 120) || 'Photo')}
        >
          {body}
        </DoubleTapLike>
      ) : (
        <TouchableOpacity activeOpacity={onPress ? 0.7 : 1} onPress={onPress} disabled={!onPress}>
          {body}
        </TouchableOpacity>
      )}

      {post.poll ? <PollBlock post={post} canAnswer={canInteract} /> : null}
      {post.quiz ? <QuizBlock post={post} canAnswer={canInteract && !post.viewer.isAuthor} /> : null}
      {post.type === 'MEETUP' ? <MeetupBlock post={post} canInteract={canInteract} /> : null}
      {post.type === 'TEAM' || post.type === 'HACKATHON' ? <TeamBlock post={post} canInteract={canInteract} /> : null}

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
        {...(commentLabelFor(post) ? { commentLabel: commentLabelFor(post) } : {})}
        onShare={onShare}
        {...(onDelete ? { onDelete } : {})}
        {...(deleting !== undefined ? { deleting } : {})}
      />
    </View>
  );
};

/** The small label above a post's body, for kinds that are not a plain post. */
const KIND_META: Partial<Record<Post['type'], { label: string; icon: React.ComponentType<{ size: number; color: string }>; color: string }>> = {
  POLL: { label: 'Poll', icon: ChartNoAxesColumn, color: COLORS.grantText },
  QUIZ: { label: 'MCQ Quiz', icon: ListChecks, color: COLORS.grantText },
  MEETUP: { label: 'Anyone up for?', icon: Hand, color: COLORS.unilife },
  TEAM: { label: 'Looking for teammates', icon: UsersRound, color: COLORS.unilearn },
  HACKATHON: { label: 'Hackathon team', icon: Trophy, color: COLORS.unilearn },
};

/** Text for the system share sheet. A confession is shared without any name. */
export function shareMessage(post: Post): string {
  const who = post.author ? post.author.fullName : 'Anonymous';
  const text = post.title ? `${post.title}\n\n${post.content}` : post.content;
  return `${who} on UniConnect:\n\n${text}`.trim();
}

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
