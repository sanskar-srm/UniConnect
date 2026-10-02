import { ArrowBigUp, Heart, MessageCircle, Share2, Trash2 } from 'lucide-react-native';
import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { haptics } from '../lib/haptics';
import { useTheme } from '../theme';
import { motion } from '../theme/tokens';

/**
 * Springs its icon (1 -> 1.3 -> 1) when `active` turns on - never on mount, so a feed of
 * already-liked posts does not bounce as it scrolls in. Off with "reduce motion".
 */
function Pop({ active, children }: { active: boolean; children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const previous = useRef(active);

  useEffect(() => {
    if (active && !previous.current && !reduceMotion) {
      scale.value = withSequence(withTiming(1.3, { duration: 110 }), withSpring(1, motion.spring.bouncy));
    }
    previous.current = active;
  }, [active, reduceMotion, scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/**
 * A count that slides in when it changes (keyed remount) - but not on the component's first
 * mount, so a list loading or recycling a row does not animate every number. Static with
 * "reduce motion".
 */
function Count({ value, className }: { value: number; className: string }) {
  const reduceMotion = useReducedMotion();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  return (
    <Animated.View key={value} entering={mounted.current && !reduceMotion ? FadeInDown.duration(160) : undefined}>
      <Text className={className}>{value}</Text>
    </Animated.View>
  );
}

/** Turning a reaction on is the moment worth feeling; turning it off is a lighter tick. */
function withHaptic(on: boolean, action: (() => void) | undefined) {
  if (!action) return undefined;
  return () => {
    if (on) haptics.light();
    else haptics.medium();
    action();
  };
}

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
            onPress={withHaptic(liked, onLike)}
            haptic={false}
            disabled={!onLike}
            className={cn(ACTION, liked && 'bg-like-soft', 'opacity-100')}
            accessibilityState={{ selected: liked, disabled: !onLike }}
            accessibilityLabel={`${liked ? 'Unlike' : 'Like'}, ${likeCount} ${likeCount === 1 ? 'like' : 'likes'}`}
            hitSlop={6}
          >
            <Pop active={liked}>
              <Heart
                size={19}
                color={liked ? colors.like : colors.subtleForeground}
                fill={liked ? colors.like : 'transparent'}
              />
            </Pop>
            <Count
              value={likeCount}
              className={cn('min-w-2.5 text-[13px]', liked ? 'text-like font-bold' : 'text-subtle font-medium')}
            />
          </Button>

          <Button
            variant="ghost"
            onPress={withHaptic(upranked, onUprank)}
            haptic={false}
            disabled={!onUprank}
            className={cn(ACTION, upranked && 'bg-brand/10', onUprank ? 'opacity-100' : 'opacity-55')}
            accessibilityState={{ selected: upranked, disabled: !onUprank }}
            accessibilityLabel={`${upranked ? 'Remove up rank' : 'Up rank'}, ${uprankCount} up ${uprankCount === 1 ? 'rank' : 'ranks'}`}
            hitSlop={6}
          >
            <Pop active={upranked}>
              <ArrowBigUp
                size={20}
                color={upranked ? colors.brand : colors.subtleForeground}
                fill={upranked ? colors.brand : 'transparent'}
              />
            </Pop>
            <Count
              value={uprankCount}
              className={cn('min-w-2.5 text-[13px]', upranked ? 'text-brand font-bold' : 'text-subtle font-medium')}
            />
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
