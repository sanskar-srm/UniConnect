import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../constants/theme';
import type { ImageAspect, PostSection } from '../types';
import { Bone, SkeletonBlock, skeletonStyles } from './Skeleton';

/**
 * Placeholders shaped like the real cards (same padding, radius, spacing, avatar and action
 * row as PostCard), so the feed does not jump when the posts arrive.
 */

export type PostSkeletonKind = 'text' | 'image' | 'choices' | 'team';

function AuthorBones() {
  return (
    <View style={[skeletonStyles.row, styles.author]}>
      <Bone width={44} height={44} radius={22} />
      <View style={styles.authorLines}>
        <Bone width="55%" height={12} />
        <Bone width="35%" height={10} style={styles.gap6} />
        <Bone width="20%" height={9} style={styles.gap6} />
      </View>
    </View>
  );
}

function ActionBones() {
  return (
    <View style={[skeletonStyles.row, styles.actions]}>
      <Bone width={42} height={20} radius={10} />
      <Bone width={42} height={20} radius={10} style={styles.gap12h} />
      <Bone width={96} height={20} radius={10} style={styles.gap12h} />
      <View style={{ flex: 1 }} />
      <Bone width={22} height={20} radius={10} />
    </View>
  );
}

function PostCardBones({ kind, aspect }: { kind: PostSkeletonKind; aspect: ImageAspect }) {
  return (
    <View style={styles.card}>
      <AuthorBones />
      {kind === 'image' ? (
        <>
          <Bone width="70%" height={12} style={styles.gap4} />
          {/* The real card reserves exactly this box from the stored aspect ratio. */}
          <Bone radius={12} style={[styles.image, { aspectRatio: aspect === '1:1' ? 1 : 0.8 }]} />
        </>
      ) : null}
      {kind === 'text' ? (
        <>
          <Bone width="92%" height={12} style={styles.gap4} />
          <Bone width="84%" height={12} style={styles.gap8} />
          <Bone width="46%" height={12} style={styles.gap8} />
        </>
      ) : null}
      {kind === 'choices' ? (
        <>
          <Bone width="80%" height={13} style={styles.gap4} />
          {[0, 1, 2].map((key) => (
            <Bone key={key} height={40} radius={12} style={styles.gap8} />
          ))}
        </>
      ) : null}
      {kind === 'team' ? (
        <>
          <Bone width="60%" height={14} style={styles.gap4} />
          <Bone width="90%" height={12} style={styles.gap8} />
          <View style={[skeletonStyles.row, styles.gap10]}>
            <Bone width={64} height={24} radius={12} />
            <Bone width={78} height={24} radius={12} style={styles.gap8h} />
            <Bone width={56} height={24} radius={12} style={styles.gap8h} />
          </View>
          <Bone height={42} radius={12} style={styles.gap10} />
        </>
      ) : null}
      <ActionBones />
    </View>
  );
}

export function PostCardSkeleton({ kind = 'text', aspect = '4:5' }: { kind?: PostSkeletonKind; aspect?: ImageAspect }) {
  return (
    <SkeletonBlock label="Loading post">
      <PostCardBones kind={kind} aspect={aspect} />
    </SkeletonBlock>
  );
}

/** What each half of the home page mostly shows, so the placeholder looks like that feed. */
const FEED_SHAPES: Record<PostSection, PostSkeletonKind[]> = {
  UNILIFE: ['text', 'image', 'text'],
  UNILEARN: ['choices', 'team', 'text'],
};

export function FeedSkeleton({ section }: { section: PostSection }) {
  return (
    <SkeletonBlock label={section === 'UNILEARN' ? 'Loading UniLearn posts' : 'Loading UniLife posts'}>
      {FEED_SHAPES[section].map((kind, index) => (
        <PostCardBones key={index} kind={kind} aspect="4:5" />
      ))}
    </SkeletonBlock>
  );
}

/** "Load more": one slim card instead of a spinner. */
export function LoadMoreSkeleton() {
  return (
    <SkeletonBlock label="Loading more posts" style={styles.loadMore}>
      <View style={[styles.card, styles.slimCard]}>
        <AuthorBones />
        <Bone width="75%" height={12} />
      </View>
    </SkeletonBlock>
  );
}

export function CommentsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <SkeletonBlock label="Loading comments">
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={styles.commentRow}>
          <Bone width={34} height={34} radius={17} />
          <View style={styles.commentBody}>
            <View style={skeletonStyles.row}>
              <Bone width="40%" height={11} />
              <View style={{ flex: 1 }} />
              <Bone width={28} height={9} />
            </View>
            <Bone width="90%" height={11} style={styles.gap8} />
            <Bone width={index % 2 ? '50%' : '70%'} height={11} style={styles.gap6} />
          </View>
        </View>
      ))}
    </SkeletonBlock>
  );
}

/** The home header + switcher before the account has loaded. */
export function SectionHeaderSkeleton() {
  return (
    <SkeletonBlock label="Loading home" style={styles.headerBlock}>
      <View style={skeletonStyles.row}>
        <Bone height={52} radius={16} style={{ flex: 1 }} />
        <Bone height={52} radius={16} style={[{ flex: 1 }, styles.gap8h]} />
      </View>
      <Bone height={44} radius={22} style={styles.gap10} />
    </SkeletonBlock>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
  },
  slimCard: { paddingBottom: 18 },
  author: { marginBottom: 10 },
  authorLines: { flex: 1, marginLeft: 10 },
  image: { width: '100%', marginTop: 10, marginBottom: 4 },
  actions: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: `${COLORS.borderBeige}80`,
  },
  loadMore: { marginBottom: 8 },
  commentRow: { flexDirection: 'row', marginBottom: 16 },
  commentBody: {
    flex: 1,
    marginLeft: 10,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 12,
  },
  headerBlock: { paddingHorizontal: 16, paddingTop: 12 },
  gap4: { marginTop: 4 },
  gap6: { marginTop: 6 },
  gap8: { marginTop: 8 },
  gap10: { marginTop: 10 },
  gap8h: { marginLeft: 8 },
  gap12h: { marginLeft: 12 },
});
