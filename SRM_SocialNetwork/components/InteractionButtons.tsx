import { MessageCircle, Share2, Trash2 } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';

interface InteractionButtonsProps {
  commentCount: number;
  onComment: () => void;
  onShare: () => void;
  /** Only passed for the signed-in user's own posts - the API rejects anything else. */
  onDelete?: () => void;
  deleting?: boolean;
}

/**
 * Every control here maps to a real endpoint. Likes and saves are intentionally absent:
 * the API has no endpoint for them yet, and a button that silently does nothing is a lie.
 */
export const InteractionButtons: React.FC<InteractionButtonsProps> = ({
  commentCount,
  onComment,
  onShare,
  onDelete,
  deleting,
}) => {
  return (
    <View style={styles.container}>
      <TouchableOpacity activeOpacity={0.7} onPress={onComment} style={styles.button}>
        <MessageCircle size={19} color={COLORS.secondaryText} />
        <Text style={styles.btnText}>
          {commentCount} {commentCount === 1 ? 'comment' : 'comments'}
        </Text>
      </TouchableOpacity>

      <View style={styles.rightGroup}>
        <TouchableOpacity activeOpacity={0.7} onPress={onShare} style={styles.button}>
          <Share2 size={18} color={COLORS.secondaryText} />
          <Text style={styles.btnText}>Share</Text>
        </TouchableOpacity>

        {onDelete && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={onDelete}
            disabled={deleting}
            style={[styles.button, deleting && styles.disabled]}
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
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: `${COLORS.borderBeige}80`,
    marginTop: 10,
  },
  rightGroup: { flexDirection: 'row', alignItems: 'center' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  disabled: { opacity: 0.4 },
  btnText: {
    fontSize: 13,
    fontWeight: FONTS.medium as any,
    color: COLORS.secondaryText,
    marginLeft: 5,
  },
});
