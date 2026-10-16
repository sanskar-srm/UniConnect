import assert from 'node:assert/strict';
import test from 'node:test';
import { pickNotices, type NoticeLike, type NoticeSection, type NoticeSurface } from '../notices.ts';

/**
 * Notices are the one block a member cannot dismiss, so the rules about WHERE one appears are
 * the rules that matter: a notice must never show up in a half of the home page the admin did
 * not choose, and must never be hidden in one they did.
 */

const notice = (id: string, sections: NoticeSection[], priority = 0): NoticeLike => ({
  id,
  sections,
  priority,
});

/** The shipped default: on, both halves, three at a time. */
const config: NoticeSurface = { enabled: true, sections: ['UNILIFE', 'UNILEARN'], maxItems: 3 };

test('a notice only appears in the sections it names', () => {
  const rows = [notice('life', ['UNILIFE']), notice('learn', ['UNILEARN'])];

  assert.deepEqual(pickNotices(config, rows, 'UNILIFE').map((n) => n.id), ['life']);
  assert.deepEqual(pickNotices(config, rows, 'UNILEARN').map((n) => n.id), ['learn']);
});

test('a notice set to both halves appears in both', () => {
  const rows = [notice('all', ['UNILIFE', 'UNILEARN'])];

  assert.equal(pickNotices(config, rows, 'UNILIFE').length, 1);
  assert.equal(pickNotices(config, rows, 'UNILEARN').length, 1);
});

test('higher priority comes first', () => {
  const rows = [
    notice('low', ['UNILIFE'], 1),
    notice('high', ['UNILIFE'], 9),
    notice('mid', ['UNILIFE'], 5),
  ];

  assert.deepEqual(pickNotices(config, rows, 'UNILIFE').map((n) => n.id), ['high', 'mid', 'low']);
});

test('ties keep the order the server sent, which is newest first', () => {
  const rows = [notice('first', ['UNILIFE'], 3), notice('second', ['UNILIFE'], 3)];

  assert.deepEqual(pickNotices(config, rows, 'UNILIFE').map((n) => n.id), ['first', 'second']);
});

test('maxItems caps how many show, after sorting', () => {
  const capped: NoticeSurface = { enabled: true, sections: ['UNILIFE', 'UNILEARN'], maxItems: 2 };
  const rows = [
    notice('a', ['UNILIFE'], 1),
    notice('b', ['UNILIFE'], 3),
    notice('c', ['UNILIFE'], 2),
  ];

  assert.deepEqual(pickNotices(capped, rows, 'UNILIFE').map((n) => n.id), ['b', 'c']);
});

test('the surface switch hides every notice, whatever the rows say', () => {
  const off: NoticeSurface = { enabled: false, sections: ['UNILIFE', 'UNILEARN'], maxItems: 3 };

  assert.deepEqual(pickNotices(off, [notice('x', ['UNILIFE', 'UNILEARN'])], 'UNILIFE'), []);
});

test('the surface can be limited to one half even when a notice asks for both', () => {
  const lifeOnly: NoticeSurface = { enabled: true, sections: ['UNILIFE'], maxItems: 3 };
  const rows = [notice('both', ['UNILIFE', 'UNILEARN'])];

  assert.equal(pickNotices(lifeOnly, rows, 'UNILIFE').length, 1);
  assert.equal(pickNotices(lifeOnly, rows, 'UNILEARN').length, 0);
});

test('a notice naming no section it knows is shown nowhere', () => {
  const rows = [notice('orphan', [])];

  assert.deepEqual(pickNotices(config, rows, 'UNILIFE'), []);
  assert.deepEqual(pickNotices(config, rows, 'UNILEARN'), []);
});

test('nothing live is an empty list, not an error', () => {
  assert.deepEqual(pickNotices(config, [], 'UNILIFE'), []);
});

test('picking does not mutate the list it was given', () => {
  const rows = [notice('a', ['UNILIFE'], 1), notice('b', ['UNILIFE'], 9)];
  pickNotices(config, rows, 'UNILIFE');
  assert.deepEqual(rows.map((n) => n.id), ['a', 'b']);
});
