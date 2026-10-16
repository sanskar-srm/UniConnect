/**
 * The admin-controlled layout of the home screen, and the rules for reading it safely.
 *
 * This file is deliberately free of React Native and Expo imports: it is pure data and pure
 * functions, so it can be reasoned about - and tested - on its own. `lib/adminContent.ts`
 * adds the fetching around it.
 *
 * WHY THIS IS SO DEFENSIVE. The payload it parses comes from a separate service and decides
 * what a student sees when they open the app. A bad deploy of that service, a half-finished
 * migration, or simply an older build of the app meeting a newer config must never blank the
 * home screen or crash it. So nothing here trusts the input: every field is either understood
 * and used, or ignored in favour of the value the app shipped with.
 */

export type AdminSection = 'UNILIFE' | 'UNILEARN';

/** The surfaces this build knows how to draw. A name outside this list is ignored. */
export const ADMIN_SURFACES = ['notices', 'announcements', 'banners', 'promotions'] as const;
export type AdminSurface = (typeof ADMIN_SURFACES)[number];

export interface AdminSurfaceConfig {
  enabled: boolean;
  /** Which half of the home page it appears in. Empty means nowhere. */
  sections: AdminSection[];
  maxItems: number;
}

export interface AdminAppConfig {
  version: 1;
  surfaces: {
    /**
     * Notices are pinned and cannot be dismissed, so this entry is only the master switch and
     * the cap. WHICH half of the home page a notice appears in is carried on the notice
     * itself (`AdminNotice.sections`), because that is a choice made per notice rather than
     * once for the whole surface.
     */
    notices: AdminSurfaceConfig;
    announcements: AdminSurfaceConfig;
    banners: AdminSurfaceConfig & { autoplaySeconds: number };
    promotions: AdminSurfaceConfig;
  };
  clubs: { enabled: boolean; label: string };
  /** Top to bottom, above the feed. */
  order: AdminSurface[];
  refreshMinutes: number;
}

/**
 * What this build does when it is told nothing. The admin server ships the same object as its
 * own default, and the two must stay in step - changing a value here is a release decision,
 * not a knob.
 */
export const DEFAULT_APP_CONFIG: AdminAppConfig = {
  version: 1,
  surfaces: {
    notices: { enabled: true, sections: ['UNILIFE', 'UNILEARN'], maxItems: 3 },
    announcements: { enabled: true, sections: ['UNILIFE', 'UNILEARN'], maxItems: 2 },
    banners: { enabled: true, sections: ['UNILIFE'], maxItems: 5, autoplaySeconds: 6 },
    promotions: { enabled: true, sections: ['UNILIFE'], maxItems: 1 },
  },
  clubs: { enabled: true, label: 'Clubs & societies' },
  order: ['notices', 'announcements', 'banners', 'promotions'],
  refreshMinutes: 10,
};

const MAX_ITEMS = 10;
const MAX_AUTOPLAY_SECONDS = 60;
const MAX_REFRESH_MINUTES = 240;
const MAX_LABEL_LENGTH = 40;

const isSection = (value: unknown): value is AdminSection =>
  value === 'UNILIFE' || value === 'UNILEARN';

const isSurface = (value: unknown): value is AdminSurface =>
  ADMIN_SURFACES.includes(value as AdminSurface);

/** A finite number inside [min, max], or the fallback. Rejects NaN, strings and booleans. */
function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function readSurface(raw: unknown, fallback: AdminSurfaceConfig): AdminSurfaceConfig {
  const given = raw as Partial<AdminSurfaceConfig> | null | undefined;
  if (!given || typeof given !== 'object') return fallback;

  return {
    enabled: typeof given.enabled === 'boolean' ? given.enabled : fallback.enabled,
    // An unknown section name is dropped rather than rendered, so a future "UNIWORK" cannot
    // make this build draw a block in a half of the app it does not have.
    sections: Array.isArray(given.sections)
      ? given.sections.filter(isSection)
      : fallback.sections,
    maxItems: clampNumber(given.maxItems, 1, MAX_ITEMS, fallback.maxItems),
  };
}

/**
 * A config from the server, made safe to render.
 *
 * A `version` this build does not understand means the shape may have changed under it, so the
 * whole payload is discarded in favour of the defaults - a partial read of an unknown shape is
 * worse than no read at all.
 */
export function reconcileAppConfig(value: unknown): AdminAppConfig {
  const raw = value as Partial<AdminAppConfig> | null | undefined;
  if (!raw || typeof raw !== 'object' || raw.version !== 1) return DEFAULT_APP_CONFIG;

  const defaults = DEFAULT_APP_CONFIG.surfaces;
  const surfaces = raw.surfaces as Record<string, unknown> | undefined;

  // Every known surface appears exactly once, in the order given, with anything the server
  // left out appended - so a surface can never disappear because of a malformed list, and a
  // duplicate cannot make a block render twice.
  const requested = Array.isArray(raw.order) ? raw.order.filter(isSurface) : [];
  const order = [...new Set([...requested, ...ADMIN_SURFACES])];

  const banners = readSurface(surfaces?.banners, defaults.banners);
  const bannerAutoplay = (surfaces?.banners as { autoplaySeconds?: unknown } | undefined)
    ?.autoplaySeconds;

  const clubs = raw.clubs as Partial<AdminAppConfig['clubs']> | undefined;
  const label = typeof clubs?.label === 'string' ? clubs.label.trim() : '';

  return {
    version: 1,
    surfaces: {
      notices: readSurface(surfaces?.notices, defaults.notices),
      announcements: readSurface(surfaces?.announcements, defaults.announcements),
      banners: {
        ...banners,
        // 0 is a real choice here - it means "swipe only" - so it must survive the clamp.
        autoplaySeconds: clampNumber(
          bannerAutoplay,
          0,
          MAX_AUTOPLAY_SECONDS,
          defaults.banners.autoplaySeconds,
        ),
      },
      promotions: readSurface(surfaces?.promotions, defaults.promotions),
    },
    clubs: {
      enabled: typeof clubs?.enabled === 'boolean' ? clubs.enabled : DEFAULT_APP_CONFIG.clubs.enabled,
      label: label.length > 0 ? label.slice(0, MAX_LABEL_LENGTH) : DEFAULT_APP_CONFIG.clubs.label,
    },
    order,
    refreshMinutes: clampNumber(
      raw.refreshMinutes,
      1,
      MAX_REFRESH_MINUTES,
      DEFAULT_APP_CONFIG.refreshMinutes,
    ),
  };
}

/** Whether a surface should be drawn in this half of the home page. */
export function showsIn(
  config: AdminAppConfig,
  surface: AdminSurface,
  section: AdminSection,
): boolean {
  const entry = config.surfaces[surface];
  return entry.enabled && entry.sections.includes(section);
}
