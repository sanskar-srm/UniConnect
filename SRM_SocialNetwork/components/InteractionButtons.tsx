import { ArrowBigUp, Heart, MessageCircle, Share2, Trash2 } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';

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
  return (
    <View style={styles.container}>
      <View style={styles.group}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onLike}
          disabled={!onLike}
          style={styles.button}
          accessibilityRole="button"
          accessibilityState={{ selected: liked, disabled: !onLike }}
          accessibilityLabel={`${liked ? 'Unlike' : 'Like'}, ${likeCount} ${likeCount === 1 ? 'like' : 'likes'}`}
          hitSlop={6}
        >
          <Heart
            size={19}
            color={liked ? COLORS.likeRed : COLORS.secondaryText}
            fill={liked ? COLORS.likeRed : 'transparent'}
          />
          <Text style={[styles.btnText, liked && styles.likedText]}>{likeCount}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onUprank}
          disabled={!onUprank}
          style={[styles.button, upranked && styles.uprankedButton, !onUprank && styles.inert]}
          accessibilityRole="button"
          accessibilityState={{ selected: upranked, disabled: !onUprank }}
          accessibilityLabel={`${upranked ? 'Remove up rank' : 'Up rank'}, ${uprankCount} up ${uprankCount === 1 ? 'rank' : 'ranks'}`}
          hitSlop={6}
        >
          <ArrowBigUp
            size={20}
            color={upranked ? COLORS.accentOrange : COLORS.secondaryText}
            fill={upranked ? COLORS.accentOrange : 'transparent'}
          />
          <Text style={[styles.btnText, upranked && styles.uprankedText]}>{uprankCount}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onComment}
          style={[styles.button, commentLabel ? styles.labelledButton : null]}
          accessibilityRole="button"
          accessibilityLabel={`${commentLabel ? `${commentLabel}, ` : ''}${commentCount} ${commentCount === 1 ? 'comment' : 'comments'}`}
        >
          <MessageCircle size={18} color={COLORS.secondaryText} />
          {commentLabel ? (
            <Text style={[styles.btnText, styles.commentLabel]} numberOfLines={1}>
              {commentLabel}
            </Text>
          ) : null}
          <Text style={[styles.btnText, commentLabel ? styles.labelCount : null]}>{commentCount}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.group}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onShare}
          style={styles.button}
          accessibilityRole="button"
          accessibilityLabel="Share"
        >
          <Share2 size={18} color={COLORS.secondaryText} />
        </TouchableOpacity>

        {onDelete && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={onDelete}
            disabled={deleting}
            style={[styles.button, deleting && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel="Delete post"
          >
            <Trash2 size={18} color="#B23A3A" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: `${COLORS.borderBeige}80`,
    marginTop: 10,
  },
  group: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 10,
    minHeight: 34,
  },
  labelledButton: { flexShrink: 1 },
  commentLabel: { flexShrink: 1, fontWeight: FONTS.semibold as any },
  labelCount: { color: COLORS.mutedText },
  uprankedButton: { backgroundColor: `${COLORS.accentOrange}18` },
  inert: { opacity: 0.55 },
  disabled: { opacity: 0.4 },
  btnText: {
    fontSize: 13,
    fontWeight: FONTS.medium as any,
    color: COLORS.secondaryText,
    marginLeft: 5,
    minWidth: 10,
  },
  likedText: { color: COLORS.likeRed, fontWeight: FONTS.bold as any },
  uprankedText: { color: COLORS.accentOrange, fontWeight: FONTS.bold as any },
});
