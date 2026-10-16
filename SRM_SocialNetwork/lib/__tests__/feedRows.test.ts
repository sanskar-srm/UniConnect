import assert from 'node:assert/strict';
import test from 'node:test';
import {
  POSTS_BETWEEN_PROMOTIONS,
  feedRowKey,
  interleavePromotions,
  type RowPost,
  type RowPromotion,
} from '../feedRows.ts';

/**
 * Where the dashboard's promotions land inside the feed. The rules worth holding onto:
 * priority order, one use each, a gap that shrinks for a short feed, and - above all - that a
 * promotion can never displace or hide a post.
 */

const posts = (count: number): RowPost[] =>
  Array.from({ length: count }, (_, at) => ({ id: `p${at + 1}` }));

const promo = (id: string, priority: number): RowPromotion => ({ id, priority });

/** The post ids in order, so a test can assert the feed itself is untouched. */
const postIds = (rows: ReturnType<typeof interleavePromotions>) =>
  rows.filter((row) => row.kind === 'post').map((row) => (row as { post: RowPost }).post.id);

const promoIds = (rows: ReturnType<typeof interleavePromotions>) =>
  rows.filter((row) => row.kind === 'promotion').map((row) => (row as { promotion: RowPromotion }).promotion.id);

test('no promotions leaves the feed exactly as it was', () => {
  const rows = interleavePromotions(posts(12), []);
  assert.equal(rows.length, 12);
  assert.deepEqual(promoIds(rows), []);
  assert.deepEqual(postIds(rows), posts(12).map((p) => p.id));
});

test('no posts means nothing to interleave into', () => {
  assert.deepEqual(interleavePromotions([], [promo('a', 5)]), []);
});

test('a promotion never removes or reorders a post', () => {
  const rows = interleavePromotions(posts(20), [promo('a', 1), promo('b', 2)]);
  assert.deepEqual(postIds(rows), posts(20).map((p) => p.id));
});

test('the first promotion comes after POSTS_BETWEEN_PROMOTIONS posts, not at the top', () => {
  const rows = interleavePromotions(posts(20), [promo('a', 0)]);
  assert.equal(rows[0]?.kind, 'post');
  const at = rows.findIndex((row) => row.kind === 'promotion');
  assert.equal(at, POSTS_BETWEEN_PROMOTIONS);
});

test('higher priority is placed first', () => {
  const rows = interleavePromotions(posts(20), [promo('low', 1), promo('high', 9), promo('mid', 5)]);
  assert.deepEqual(promoIds(rows), ['high', 'mid', 'low']);
});

test('ties keep the order the server sent', () => {
  const rows = interleavePromotions(posts(20), [promo('first', 3), promo('second', 3)]);
  assert.deepEqual(promoIds(rows), ['first', 'second']);
});

test('each promotion is used at most once, however long the feed', () => {
  const rows = interleavePromotions(posts(60), [promo('a', 2), promo('b', 1)]);
  assert.deepEqual(promoIds(rows), ['a', 'b']);
});

test('promotions repeat every POSTS_BETWEEN_PROMOTIONS posts', () => {
  const rows = interleavePromotions(posts(20), [promo('a', 3), promo('b', 2), promo('c', 1)]);
  const at = rows.flatMap((row, index) => (row.kind === 'promotion' ? [index] : []));
  // Each one sits one slot further on than a plain post boundary, because of the rows before it.
  assert.deepEqual(at, [5, 11, 17]);
});

test('a feed shorter than one gap still gets its first promotion, after the last post', () => {
  const rows = interleavePromotions(posts(3), [promo('a', 0)]);
  assert.deepEqual(postIds(rows), ['p1', 'p2', 'p3']);
  assert.equal(rows.length, 4);
  assert.equal(rows[3]?.kind, 'promotion');
});

test('a single post still shows one promotion', () => {
  const rows = interleavePromotions(posts(1), [promo('a', 0)]);
  assert.deepEqual(rows.map((row) => row.kind), ['post', 'promotion']);
});

test('a short feed does not repeat the same promotion at every post', () => {
  const rows = interleavePromotions(posts(3), [promo('a', 0)]);
  assert.deepEqual(promoIds(rows), ['a']);
});

test('row keys are stable and cannot collide with a post of the same id', () => {
  const rows = interleavePromotions([{ id: 'x' }], [promo('x', 0)]);
  const keys = rows.map(feedRowKey);
  assert.deepEqual(keys, ['x', 'promo:x']);
  assert.equal(new Set(keys).size, keys.length);
});
