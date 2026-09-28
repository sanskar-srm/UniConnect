/**
 * UI wording that depends on the kind of post, kept in one place. The comment action behaves
 * identically everywhere; only its label changes: a photo invites a "Comment", everything
 * else in UniLife invites people to "Join Discussion". UniLearn keeps the icon and count only.
 */
import type { Post } from '../types';

export const COMMENT_LABEL_IMAGE = 'Comment';
export const COMMENT_LABEL_DISCUSSION = 'Join Discussion';

export function commentLabelFor(post: Pick<Post, 'type' | 'section'>): string | undefined {
  if (post.section !== 'UNILIFE') return undefined;
  return post.type === 'IMAGE' ? COMMENT_LABEL_IMAGE : COMMENT_LABEL_DISCUSSION;
}
