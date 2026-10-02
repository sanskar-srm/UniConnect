import { useRouter } from 'expo-router';
import { ChartNoAxesColumn, Hand, ListChecks, Megaphone, Trophy, UsersRound } from 'lucide-react-native';
import React, { memo } from 'react';
import { Share, View } from 'react-native';
import { Card } from '@/components/ui/card';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { commentLabelFor } from '../constants/labels';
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
import { useTheme, type Palette } from '../theme';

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
  const { colors } = useTheme();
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
      {post.type === 'IMAGE' ? <ImageBlock key={`${post.id}:image`} post={post} /> : null}
      {post.title ? <Text className="mb-1 text-[15px] font-bold">{post.title}</Text> : null}
      {hasText && post.content.trim() ? (
        <Text
          className={cn('mb-2.5 text-sm leading-5', (post.poll || post.quiz) && 'text-[14.5px] font-semibold')}
        >
          {post.content}
        </Text>
      ) : null}
    </>
  );

  return (
    <Card className={cn('mb-3.5 gap-0 rounded-3xl p-4', isAnnouncement && 'border-faculty-border')}>
      {isAnnouncement && post.audience ? (
        <View className="bg-faculty-soft mb-3 flex-row items-center gap-1.5 rounded-xl px-2.5 py-1.5">
          <Megaphone size={14} color={colors.faculty} />
          <Text className="text-faculty text-xs font-bold">Announcement</Text>
          <Text className="text-faculty shrink text-xs" numberOfLines={1}>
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
        <View className="mb-1.5 flex-row items-center gap-1.5">
          <kind.icon size={13} color={colors[kind.tone]} />
          <Text className="text-[10.5px] font-bold uppercase tracking-[0.6px]" style={{ color: colors[kind.tone] }}>
            {kind.label}
          </Text>
        </View>
      ) : null}

      {likeByDoubleTap ? (
        <DoubleTapLike
          key={`${post.id}:body`}
          onLike={likeByDoubleTap}
          {...(onPress ? { onPress } : {})}
          accessibilityLabel={post.title ?? (post.content.slice(0, 120) || 'Photo')}
        >
          {body}
        </DoubleTapLike>
      ) : (
        <PressableScale onPress={onPress} disabled={!onPress} scaleTo={0.985}>
          {body}
        </PressableScale>
      )}

      {/* Blocks with their own state (a quiz pick, a pending vote or join, an error) are keyed
          by post: lists recycle card components across posts, and that state must not follow. */}
      {post.poll ? <PollBlock key={`${post.id}:poll`} post={post} canAnswer={canInteract} /> : null}
      {post.quiz ? <QuizBlock key={`${post.id}:quiz`} post={post} canAnswer={canInteract && !post.viewer.isAuthor} /> : null}
      {post.type === 'MEETUP' ? <MeetupBlock key={`${post.id}:meetup`} post={post} canInteract={canInteract} /> : null}
      {post.type === 'TEAM' || post.type === 'HACKATHON' ? (
        <TeamBlock key={`${post.id}:team`} post={post} canInteract={canInteract} />
      ) : null}

      {post.tags.length > 0 && (
        <View className="mb-1.5 flex-row flex-wrap">
          {post.tags.map((tag) => (
            <TagPill key={tag} label={tag} />
          ))}
        </View>
      )}

      <InteractionButtons
        key={`${post.id}:actions`}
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
    </Card>
  );
};

/** The small label above a post's body, for kinds that are not a plain post. */
const KIND_META: Partial<
  Record<Post['type'], { label: string; icon: React.ComponentType<{ size: number; color: string }>; tone: keyof Palette }>
> = {
  POLL: { label: 'Poll', icon: ChartNoAxesColumn, tone: 'noticeForeground' },
  QUIZ: { label: 'MCQ Quiz', icon: ListChecks, tone: 'noticeForeground' },
  MEETUP: { label: 'Anyone up for?', icon: Hand, tone: 'unilife' },
  TEAM: { label: 'Looking for teammates', icon: UsersRound, tone: 'unilearn' },
  HACKATHON: { label: 'Hackathon team', icon: Trophy, tone: 'unilearn' },
};

/** Text for the system share sheet. A confession is shared without any name. */
export function shareMessage(post: Post): string {
  const who = post.author ? post.author.fullName : 'Anonymous';
  const text = post.title ? `${post.title}\n\n${post.content}` : post.content;
  return `${who} on UniConnect:\n\n${text}`.trim();
}

/**
 * A PostCard for feed lists, memoized on the post object. The query cache keeps unchanged
 * posts by reference across refetches and reactions, so a refresh or a like re-renders only
 * the card that changed - not every card on screen. Pass stable (useCallback) handlers.
 */
export const FeedPostCard = memo(function FeedPostCard({
  post,
  onOpen,
  onDelete,
  deleting = false,
  authorLink = true,
}: {
  post: Post;
  onOpen: (post: Post) => void;
  /** Shown on the viewer's own posts only. */
  onDelete?: (postId: string) => void;
  deleting?: boolean;
  authorLink?: boolean;
}) {
  return (
    <PostCard
      post={post}
      authorLink={authorLink}
      onComment={() => onOpen(post)}
      onPress={() => onOpen(post)}
      onShare={() => void Share.share({ title: post.title ?? 'UniConnect Post', message: shareMessage(post) })}
      {...(onDelete && post.viewer.isAuthor ? { onDelete: () => onDelete(post.id), deleting } : {})}
    />
  );
});
