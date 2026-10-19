import assert from 'node:assert/strict';
import test from 'node:test';
import { endOf, hasEnded, isHappeningNow, upcomingEvents } from '../clubEvents.ts';
import type { AdminClubEvent } from '../adminContent.ts';

/**
 * The society page reads these out of a cached payload, so "is it over?" is answered here and
 * not by the admin server that sent it. An event that ends while the cache is still warm must
 * drop off the page by itself - that is the whole point of this module.
 */

const NOW = Date.parse('2026-10-18T12:00:00.000Z');
const at = (iso: string) => new Date(iso).toISOString();

const event = (id: string, startsAt: string, endsAt: string | null = null, title = id): AdminClubEvent => ({
  id,
  title,
  description: null,
  location: null,
  linkUrl: null,
  startsAt: at(startsAt),
  endsAt: endsAt ? at(endsAt) : null,
});

// ------------------------------------------------------------------------ over or not

test('an event with no end is over once its start has passed', () => {
  assert.equal(hasEnded(event('a', '2026-10-18T11:59:00Z'), NOW), true);
  assert.equal(hasEnded(event('b', '2026-10-18T12:01:00Z'), NOW), false);
});

test('an event that is running is not over - its end decides, not its start', () => {
  const openDay = event('open', '2026-10-18T09:00:00Z', '2026-10-18T17:00:00Z');
  assert.equal(hasEnded(openDay, NOW), false);
  assert.equal(isHappeningNow(openDay, NOW), true);
});

test('an event is over the moment its end passes', () => {
  const finished = event('done', '2026-10-18T09:00:00Z', '2026-10-18T11:59:59Z');
  assert.equal(hasEnded(finished, NOW), true);
  assert.equal(isHappeningNow(finished, NOW), false);
});

test('an event starting exactly now counts as happening, not upcoming-only', () => {
  const starting = event('now', '2026-10-18T12:00:00Z');
  assert.equal(hasEnded(starting, NOW), false);
  assert.equal(isHappeningNow(starting, NOW), true);
});

test('a future event is not happening yet', () => {
  assert.equal(isHappeningNow(event('later', '2026-10-19T12:00:00Z'), NOW), false);
});

test('an unparseable date is treated as over rather than shown forever', () => {
  const broken = { ...event('broken', '2026-10-19T12:00:00Z'), startsAt: 'not a date', endsAt: null };
  assert.equal(Number.isNaN(endOf(broken)), true);
  assert.equal(hasEnded(broken, NOW), true);
  assert.deepEqual(upcomingEvents([broken], NOW), []);
});

// ------------------------------------------------------------------------ the list

test('only what is still to come, soonest first', () => {
  const rows = [
    event('c', '2026-10-25T12:00:00Z'),
    event('past', '2026-10-01T12:00:00Z'),
    event('a', '2026-10-18T18:00:00Z'),
    event('b', '2026-10-20T12:00:00Z'),
  ];
  assert.deepEqual(
    upcomingEvents(rows, NOW).map((row) => row.id),
    ['a', 'b', 'c'],
  );
});

test('two events at the same time keep a stable order', () => {
  const rows = [
    event('z', '2026-10-20T12:00:00Z', null, 'Zine night'),
    event('a', '2026-10-20T12:00:00Z', null, 'Acoustic set'),
  ];
  assert.deepEqual(
    upcomingEvents(rows, NOW).map((row) => row.title),
    ['Acoustic set', 'Zine night'],
  );
  // Running it again on the already-sorted result must not swap them back.
  assert.deepEqual(
    upcomingEvents(upcomingEvents(rows, NOW), NOW).map((row) => row.title),
    ['Acoustic set', 'Zine night'],
  );
});

test('the limit takes the soonest, not the first given', () => {
  const rows = [event('late', '2026-12-01T12:00:00Z'), event('soon', '2026-10-19T12:00:00Z')];
  assert.deepEqual(
    upcomingEvents(rows, NOW, 1).map((row) => row.id),
    ['soon'],
  );
});

test('nothing on is an empty list, not an error', () => {
  assert.deepEqual(upcomingEvents([], NOW), []);
  assert.deepEqual(upcomingEvents([event('past', '2026-01-01T12:00:00Z')], NOW), []);
});

test('sorting does not mutate the list it was given', () => {
  const rows = [event('b', '2026-10-25T12:00:00Z'), event('a', '2026-10-19T12:00:00Z')];
  upcomingEvents(rows, NOW);
  assert.deepEqual(
    rows.map((row) => row.id),
    ['b', 'a'],
  );
});
