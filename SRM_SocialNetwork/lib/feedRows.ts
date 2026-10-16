/**
 * How the dashboard's promotions sit inside the run of posts.
 *
 * Deliberately free of React Native and Expo imports, the same way lib/adminConfig.ts is, so it
 * is pure data and pure functions and can be tested on its own (lib/__tests__/feedRows.test.ts).
 * SectionFeed does the rendering; the ordering rules live here.
 */

/** Only what the ordering needs; the real `Post` and `AdminPromotion` both satisfy it. */
export interface RowPost {
  id: string;
}

export interface RowPromotion {
  id: string;
  priority: number;
}

export type FeedRow<P extends RowPost, M extends RowPromotion> =
  | { kind: 'post'; post: P }
  | { kind: 'promotion'; promotion: M };

/**
 * Posts between one promotion and the next. Far enough apart that the feed still reads as the
 * members' own, close enough that the first one is seen without hunting for it.
 */
export const POSTS_BETWEEN_PROMOTIONS = 5;

/**
 * Slot promotions into the run of posts, highest priority first.
 *
 * The first one goes after POSTS_BETWEEN_PROMOTIONS posts rather than at the top: the top of
 * the feed belongs to the banners, and a promotion as the very first card reads as an advert
 * for the app rather than something inside the feed.
 *
 * A feed shorter than one gap still gets its first promotion, after its last post. A quiet
 * campus day is exactly when a half-empty section would otherwise show none at all, and an
 * admin who publishes a promotion and sees nothing has no way to tell that from it being
 * broken.
 *
 * Each promotion is used at most once, so a feed long enough to exhaust them simply carries on
 * with posts rather than repeating one.
 */
export function interleavePromotions<P extends RowPost, M extends RowPromotion>(
  posts: P[],
  promotions: M[],
): FeedRow<P, M>[] {
  const rows: FeedRow<P, M>[] = posts.map((post) => ({ kind: 'post' as const, post }));
  if (promotions.length === 0 || posts.length === 0) return rows;

  // Highest priority first; ties keep the order the admin server sent (newest first).
  const ordered = [...promotions].sort((a, b) => b.priority - a.priority);
  const gap = Math.min(POSTS_BETWEEN_PROMOTIONS, posts.length);

  const out: FeedRow<P, M>[] = [];
  let next = 0;
  rows.forEach((row, at) => {
    out.push(row);
    if ((at + 1) % gap === 0 && next < ordered.length) {
      out.push({ kind: 'promotion', promotion: ordered[next]! });
      next += 1;
    }
  });

  return out;
}

/** Stable list key. Promotions are namespaced so an id shared with a post cannot collide. */
export function feedRowKey<P extends RowPost, M extends RowPromotion>(row: FeedRow<P, M>): string {
  return row.kind === 'post' ? row.post.id : `promo:${row.promotion.id}`;
}
