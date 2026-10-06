import { useSyncExternalStore } from 'react';
import type { PostSection } from '../types';

/**
 * New posts by the viewer's connections, pinned at the top of that half of the Home feed. The
 * server announces each one over the realtime socket ("post.created", only to connections and
 * never for confessions); it stays pinned until the user pulls to refresh, after which the
 * normal feed order applies. Background refetches (polling, focus) leave pins alone.
 *
 * Only ids live here - the posts themselves are read through the normal post query, so likes
 * and votes on a pinned card update it like anywhere else.
 */

/** Enough to show a few new posts without pushing the feed far down. */
const MAX_PINNED = 5;

const EMPTY: readonly string[] = [];
const pinned: Record<PostSection, readonly string[]> = { UNILIFE: EMPTY, UNILEARN: EMPTY };
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export const pinnedPosts = {
  /** Newest first; a repeat is ignored. */
  add(section: PostSection, postId: string) {
    if (pinned[section].includes(postId)) return;
    pinned[section] = [postId, ...pinned[section]].slice(0, MAX_PINNED);
    emit();
  },
  /** A manual refresh: back to the normal order. */
  clear(section: PostSection) {
    if (pinned[section].length === 0) return;
    pinned[section] = EMPTY;
    emit();
  },
  /** Sign-out. */
  clearAll() {
    pinned.UNILIFE = EMPTY;
    pinned.UNILEARN = EMPTY;
    emit();
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePinnedPostIds(section: PostSection): readonly string[] {
  return useSyncExternalStore(
    subscribe,
    () => pinned[section],
    () => pinned[section],
  );
}
