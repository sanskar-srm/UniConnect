import { ArrowBigUp, Heart, MessageCircle, Share2, Trash2 } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useTheme } from '../theme';

interface InteractionButtonsProps {
  likeCount: number;
  liked: boolean;
  uprankCount: number;
  upranked: boolean;
  commentCount: number;
  /** Absent when the viewer cannot react (unverified account): the buttons show counts only. */
  onLike?: () => void;
  /** Absent on your own posts - the server refuses self-upranks - and for unverified accounts. */
  onUprank?: () => void;
  onComment: () => void;
  /**
   * Text shown next to the comment icon ("Comment" / "Join Discussion" - see
   * constants/labels.ts). Wording only: the action and count are the same either way.
   */
  commentLabel?: string;
  onShare: () => void;
  /** Only passed for the signed-in user's own posts - the API rejects anything else. */
  onDelete?: () => void;
  deleting?: boolean;
}

const ACTION = 'h-[34px] gap-1.5 rounded-xl px-2 sm:h-[34px]';

/**
 * Every control here maps to a real endpoint. Like and Up Rank persist server-side; the
 * state shown is the server's (with an instant local flip while the request is in flight).
 * Up Rank lifts a post in the ranked home feed.
 */
export const InteractionButtons: React.FC<InteractionButtonsProps> = ({
  likeCount,
  liked,
  uprankCount,
  upranked,
  commentCount,
  onLike,
  onUprank,
  onComment,
  commentLabel,
  onShare,
  onDelete,
  deleting,
}) => {
  const { colors } = useTheme();
  return (
    <View className="mt-2.5">
      <Separator className="bg-border/50 mb-2" />
      <View className="flex-row items-center justify-between">
        <View className="shrink flex-row items-center">
          <Button
            variant="ghost"
            onPress={onLike}
            disabled={!onLike}
            className={cn(ACTION, liked && 'bg-like-soft', 'opacity-100')}
            accessibilityState={{ selected: liked, disabled: !onLike }}
            accessibilityLabel={`${liked ? 'Unlike' : 'Like'}, ${likeCount} ${likeCount === 1 ? 'like' : 'likes'}`}
            hitSlop={6}
          >
            <Heart
              size={19}
              color={liked ? colors.like : colors.subtleForeground}
              fill={liked ? colors.like : 'transparent'}
            />
            <Text className={cn('min-w-2.5 text-[13px]', liked ? 'font-bold text-like' : 'font-medium text-subtle')}>
              {likeCount}
            </Text>
          </Button>

          <Button
            variant="ghost"
            onPress={onUprank}
            disabled={!onUprank}
            className={cn(ACTION, upranked && 'bg-brand/10', onUprank ? 'opacity-100' : 'opacity-55')}
            accessibilityState={{ selected: upranked, disabled: !onUprank }}
            accessibilityLabel={`${upranked ? 'Remove up rank' : 'Up rank'}, ${uprankCount} up ${uprankCount === 1 ? 'rank' : 'ranks'}`}
            hitSlop={6}
          >
            <ArrowBigUp
              size={20}
              color={upranked ? colors.brand : colors.subtleForeground}
              fill={upranked ? colors.brand : 'transparent'}
            />
            <Text className={cn('min-w-2.5 text-[13px]', upranked ? 'text-brand font-bold' : 'font-medium text-subtle')}>
              {uprankCount}
            </Text>
          </Button>

          <Button
            variant="ghost"
            onPress={onComment}
            className={cn(ACTION, commentLabel && 'shrink')}
            accessibilityLabel={`${commentLabel ? `${commentLabel}, ` : ''}${commentCount} ${commentCount === 1 ? 'comment' : 'comments'}`}
          >
            <MessageCircle size={18} color={colors.subtleForeground} />
            {commentLabel ? (
              <Text className="shrink text-[13px] font-semibold text-subtle" numberOfLines={1}>
                {commentLabel}
              </Text>
            ) : null}
            <Text className={cn('min-w-2.5 text-[13px] font-medium', commentLabel ? 'text-muted-foreground' : 'text-subtle')}>
              {commentCount}
            </Text>
          </Button>
        </View>

        <View className="flex-row items-center">
          <Button variant="ghost" size="icon-sm" onPress={onShare} accessibilityLabel="Share" className="rounded-xl">
            <Share2 size={18} color={colors.subtleForeground} />
          </Button>

          {onDelete && (
            <Button
              variant="ghost"
              size="icon-sm"
              onPress={onDelete}
              loading={deleting}
              accessibilityLabel="Delete post"
              className="rounded-xl active:bg-destructive/10"
            >
              <Trash2 size={18} color={colors.destructive} />
            </Button>
          )}
        </View>
      </View>
    </View>
  );
};
