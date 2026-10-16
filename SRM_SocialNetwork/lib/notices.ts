/**
 * Which notices belong in one half of the home page, in which order.
 *
 * Free of imports entirely - no React Native, no Expo, not even the config module - the same
 * way lib/feedRows.ts is, so the placement rules can be tested on their own. They are worth
 * testing, because a notice is the one admin block a member cannot dismiss: showing one in the
 * wrong half is something they then have to scroll past every single time.
 *
 * TWO GATES, and they mean different things:
 *   - the SURFACE config (dashboard -> App screens) is the master switch and the cap, and can
 *     also restrict notices to one half of the app;
 *   - the NOTICE's own `sections` is the choice the admin makes when writing it.
 * A notice appears only where both agree.
 */

export type NoticeSection = 'UNILIFE' | 'UNILEARN';

/** Structurally the app config's `surfaces.notices`; kept local so this file imports nothing. */
export interface NoticeSurface {
  enabled: boolean;
  sections: NoticeSection[];
  maxItems: number;
}

/** Only what the placement needs; the real `AdminNotice` satisfies it. */
export interface NoticeLike {
  id: string;
  sections: NoticeSection[];
  priority: number;
}

export function pickNotices<T extends NoticeLike>(
  surface: NoticeSurface,
  notices: T[],
  section: NoticeSection,
): T[] {
  if (!surface.enabled || !surface.sections.includes(section)) return [];

  return notices
    .filter((notice) => notice.sections.includes(section))
    // Copied before sorting: the list belongs to React Query's cache, and sorting in place
    // would reorder it for every other reader.
    .slice()
    .sort((a, b) => b.priority - a.priority)
    .slice(0, surface.maxItems);
}
