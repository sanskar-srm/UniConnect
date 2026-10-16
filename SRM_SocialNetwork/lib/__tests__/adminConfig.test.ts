import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADMIN_SURFACES,
  DEFAULT_APP_CONFIG,
  reconcileAppConfig,
  showsIn,
} from '../adminConfig.ts';

/**
 * These are the rules that decide what a student sees when they open the app, against a
 * payload that comes from a service this app does not control. Every case below is a way that
 * payload could be wrong - a stale deploy, a half-finished migration, an older build meeting a
 * newer config - and in every one of them the answer has to be a usable home screen.
 *
 *   npm test
 */

test('nothing, rubbish and the wrong version all fall back to the shipped defaults', () => {
  for (const input of [
    undefined,
    null,
    'a string',
    42,
    [],
    {},
    { version: 2 },
    { version: '1' },
    { surfaces: {} },
  ]) {
    assert.deepEqual(
      reconcileAppConfig(input),
      DEFAULT_APP_CONFIG,
      `expected defaults for ${JSON.stringify(input)}`,
    );
  }
});

test('a config the server sends in full is used as given', () => {
  const sent = {
    version: 1,
    surfaces: {
      notices: { enabled: true, sections: ['UNILIFE'], maxItems: 2 },
      announcements: { enabled: false, sections: ['UNILEARN'], maxItems: 1 },
      banners: { enabled: true, sections: ['UNILIFE', 'UNILEARN'], maxItems: 3, autoplaySeconds: 0 },
      promotions: { enabled: true, sections: [], maxItems: 2 },
    },
    clubs: { enabled: false, label: 'Societies' },
    order: ['promotions', 'banners', 'announcements', 'notices'],
    refreshMinutes: 30,
  };

  const config = reconcileAppConfig(sent);

  assert.equal(config.surfaces.notices.enabled, true);
  assert.deepEqual(config.surfaces.notices.sections, ['UNILIFE']);
  assert.equal(config.surfaces.announcements.enabled, false);
  assert.deepEqual(config.surfaces.banners.sections, ['UNILIFE', 'UNILEARN']);
  assert.equal(config.surfaces.banners.maxItems, 3);
  // 0 means "swipe only" and is a real choice, not a missing value.
  assert.equal(config.surfaces.banners.autoplaySeconds, 0);
  assert.deepEqual(config.clubs, { enabled: false, label: 'Societies' });
  assert.deepEqual(config.order, ['promotions', 'banners', 'announcements', 'notices']);
  assert.equal(config.refreshMinutes, 30);
});

test('a surface the server leaves out keeps its shipped setting', () => {
  const config = reconcileAppConfig({
    version: 1,
    surfaces: { banners: { enabled: false, sections: [], maxItems: 1, autoplaySeconds: 5 } },
  });

  assert.equal(config.surfaces.banners.enabled, false);
  assert.deepEqual(config.surfaces.announcements, DEFAULT_APP_CONFIG.surfaces.announcements);
  assert.deepEqual(config.surfaces.promotions, DEFAULT_APP_CONFIG.surfaces.promotions);
  assert.deepEqual(config.clubs, DEFAULT_APP_CONFIG.clubs);
});

test('every known surface survives a malformed or partial order', () => {
  for (const order of [undefined, null, 'banners', [], ['nope'], ['banners', 'banners']]) {
    const config = reconcileAppConfig({ version: 1, order });
    assert.deepEqual(
      [...config.order].sort(),
      [...ADMIN_SURFACES].sort(),
      `expected every surface for order ${JSON.stringify(order)}`,
    );
  }
});

test('a surface this build has never heard of is ignored, not rendered', () => {
  const config = reconcileAppConfig({
    version: 1,
    order: ['stories', 'banners', 'leaderboard'],
    surfaces: { stories: { enabled: true, sections: ['UNILIFE'], maxItems: 3 } },
  });

  assert.equal(config.order[0], 'banners');
  assert.deepEqual([...config.order].sort(), [...ADMIN_SURFACES].sort());
  assert.ok(!('stories' in config.surfaces));
});

test('a section name this build does not have is dropped', () => {
  const config = reconcileAppConfig({
    version: 1,
    surfaces: {
      banners: { enabled: true, sections: ['UNILIFE', 'UNIWORK', 7, null], maxItems: 2 },
    },
  });

  assert.deepEqual(config.surfaces.banners.sections, ['UNILIFE']);
});

test('out-of-range and mistyped numbers are clamped or replaced, never trusted', () => {
  const config = reconcileAppConfig({
    version: 1,
    surfaces: {
      announcements: { enabled: true, sections: ['UNILIFE'], maxItems: 9999 },
      banners: { enabled: true, sections: ['UNILIFE'], maxItems: 0, autoplaySeconds: -4 },
      promotions: { enabled: true, sections: ['UNILIFE'], maxItems: 'lots' },
    },
    refreshMinutes: Number.NaN,
  });

  assert.equal(config.surfaces.announcements.maxItems, 10);
  assert.equal(config.surfaces.banners.maxItems, 1);
  assert.equal(config.surfaces.banners.autoplaySeconds, 0);
  assert.equal(config.surfaces.promotions.maxItems, DEFAULT_APP_CONFIG.surfaces.promotions.maxItems);
  assert.equal(config.refreshMinutes, DEFAULT_APP_CONFIG.refreshMinutes);
});

test('an empty or whitespace clubs label falls back rather than showing a blank menu item', () => {
  for (const label of ['', '   ', 42, null, undefined]) {
    const config = reconcileAppConfig({ version: 1, clubs: { enabled: true, label } });
    assert.equal(config.clubs.label, DEFAULT_APP_CONFIG.clubs.label);
  }

  const long = reconcileAppConfig({ version: 1, clubs: { enabled: true, label: 'x'.repeat(200) } });
  assert.equal(long.clubs.label.length, 40);
});

test('showsIn needs both the toggle and the section', () => {
  const config = reconcileAppConfig({
    version: 1,
    surfaces: {
      banners: { enabled: true, sections: ['UNILIFE'], maxItems: 3, autoplaySeconds: 6 },
      promotions: { enabled: false, sections: ['UNILIFE', 'UNILEARN'], maxItems: 1 },
    },
  });

  assert.equal(showsIn(config, 'banners', 'UNILIFE'), true);
  assert.equal(showsIn(config, 'banners', 'UNILEARN'), false);
  // Switched off everywhere, whatever its sections say.
  assert.equal(showsIn(config, 'promotions', 'UNILIFE'), false);
  assert.equal(showsIn(config, 'promotions', 'UNILEARN'), false);
});

test('switching everything off is allowed and leaves the plain feed', () => {
  const off = { enabled: false, sections: [], maxItems: 1 };
  const config = reconcileAppConfig({
    version: 1,
    surfaces: {
      notices: off,
      announcements: off,
      banners: { ...off, autoplaySeconds: 0 },
      promotions: off,
    },
    clubs: { enabled: false, label: 'Clubs' },
  });

  for (const surface of ADMIN_SURFACES) {
    assert.equal(showsIn(config, surface, 'UNILIFE'), false);
    assert.equal(showsIn(config, surface, 'UNILEARN'), false);
  }
  assert.equal(config.clubs.enabled, false);
});
