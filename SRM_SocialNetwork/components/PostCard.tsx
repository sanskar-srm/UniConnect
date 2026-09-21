import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import { categoryColor, categoryLabel } from '../lib/format';
import type { Post } from '../types';
import { AuthorHeader } from './AuthorHeader';
import { InteractionButtons } from './InteractionButtons';
import { TagPill } from './TagPill';

interface PostCardProps {
  post: Post;
  onComment: () => void;
  onShare: () => void;
  onPress?: () => void;
  onDelete?: () => void;
  deleting?: boolean;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  onComment,
  onShare,
  onPress,
  onDelete,
  deleting,
}) => {
  return (
    <View style={styles.cardContainer}>
      <AuthorHeader
        author={post.author}
        createdAt={post.createdAt}
        badgeLabel={categoryLabel(post.category)}
        badgeColor={categoryColor(post.category)}
      />

      <TouchableOpacity activeOpacity={onPress ? 0.7 : 1} onPress={onPress} disabled={!onPress}>
        {post.title ? <Text style={styles.titleText}>{post.title}</Text> : null}
        <Text style={styles.contentText}>{post.content}</Text>
      </TouchableOpacity>

      {post.tags.length > 0 && (
        <View style={styles.tagsRow}>
          {post.tags.map((tag) => (
            <TagPill key={tag} label={tag} />
          ))}
        </View>
      )}

      <InteractionButtons
        commentCount={post.commentCount}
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
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 },
});
