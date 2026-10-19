import Constants from 'expo-constants';
import { Platform } from 'react-native';
import {
  DEFAULT_APP_CONFIG,
  reconcileAppConfig,
  type AdminAppConfig,
  type AdminSection,
} from './adminConfig';

export {
  ADMIN_SURFACES,
  DEFAULT_APP_CONFIG,
  showsIn,
  type AdminAppConfig,
  type AdminSection,
  type AdminSurface,
  type AdminSurfaceConfig,
} from './adminConfig';

/**
 * ADMIN-MANAGED CONTENT, AND THE CONFIG THAT DECIDES WHERE IT GOES.
 *
 * Everything here comes from the UniConnect Admin dashboard's public API, which is a separate
 * service from the main backend. The point of it is that an admin can change what the home
 * screen shows - the images, the words, the links, the schedule, and whether a surface appears
 * at all - without a rebuild and without a Play Store release.
 *
 * Three rules keep that promise safe:
 *
 *   1. DEFAULTS ARE COMPILED IN (lib/adminConfig.ts). If the admin host is unset, unreachable,
 *      slow, or serving nonsense, the app falls back to them and the home screen looks exactly
 *      as it did before this feature existed.
 *   2. NOTHING HERE CAN BLOCK A SCREEN. Every fetch is optional: it never throws into the
 *      feed, never gates rendering, and a failure just means no admin content this session.
 *   3. THE APP ONLY DRAWS WHAT IT HAS CODE FOR. The config names surfaces; an unknown name is
 *      ignored. Adding a genuinely new KIND of block is still a release - what is release-free
 *      is turning the existing ones on and off, moving them, reordering them and refilling them.
 */

const DEFAULT_ADMIN_PORT = 4100;

/**
 * Where the admin server lives. Set `EXPO_PUBLIC_ADMIN_URL` for anything that is not a
 * developer's own machine - a built app has no Metro host to infer from, so without it the
 * feature is simply off rather than pointed at nothing.
 */
function resolveAdminUrl(): string | null {
  const explicit = process.env.EXPO_PUBLIC_ADMIN_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');

  // Development convenience only: reuse the host Metro is served from, the same trick
  // lib/config.ts uses for the main API.
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants.expoGoConfig as { debuggerHost?: string } | undefined)?.debuggerHost ??
    null;
  const host = hostUri?.split(':')[0];

  if (__DEV__ && host && host !== 'localhost' && host !== '127.0.0.1') {
    return `http://${host}:${DEFAULT_ADMIN_PORT}`;
  }
  if (__DEV__) {
    return Platform.OS === 'android'
      ? `http://10.0.2.2:${DEFAULT_ADMIN_PORT}`
      : `http://localhost:${DEFAULT_ADMIN_PORT}`;
  }

  return null;
}

export const ADMIN_URL = resolveAdminUrl();

/** False when no admin server is configured; the query short-circuits on this. */
export const adminContentAvailable = ADMIN_URL !== null;

/**
 * Rule 1 above makes a failure and "switched off" deliberately indistinguishable ON SCREEN,
 * which is right for a member and useless for whoever is wondering why their new banner is not
 * showing. So in development only, say what was resolved and what came back. Release builds log
 * nothing, and nothing here is ever shown in the UI.
 */
function devLog(message: string, detail?: unknown): void {
  if (!__DEV__) return;
  console.log(`[admin-content] ${message}`, detail ?? '');
}

if (__DEV__ && !ADMIN_URL) {
  devLog(
    'no admin server resolved, so banners / promotions / admin announcements / clubs are off. ' +
      'Set EXPO_PUBLIC_ADMIN_URL (and restart Metro with --clear).',
  );
} else {
  devLog('admin server:', ADMIN_URL);
}

// ------------------------------------------------------------------------------- types

/**
 * A pinned notice. Unlike a banner it cannot be dismissed, it may be text with no image at
 * all, and it names the halves of the home page it belongs in itself - so "this one is for
 * UniLearn" is a choice the admin makes when writing it, not a setting for the whole surface.
 */
export interface AdminNotice {
  id: string;
  title: string;
  /** Null when the notice is an image on its own. */
  body: string | null;
  /** Null when the notice is text on its own. */
  imageUrl: string | null;
  linkUrl: string | null;
  sections: AdminSection[];
  priority: number;
}

export interface AdminBanner {
  id: string;
  title: string;
  imageUrl: string;
  linkUrl: string | null;
  priority: number;
}

export interface AdminPromotion {
  id: string;
  title: string;
  body: string;
  imageUrl: string | null;
  linkUrl: string | null;
  ctaLabel: string | null;
  priority: number;
}

export interface AdminAnnouncement {
  id: string;
  label: 'Admin announcement';
  title: string;
  body: string;
  imageUrl: string | null;
  linkUrl: string | null;
  pinned: boolean;
  startsAt: string;
  endsAt: string | null;
}

/**
 * One thing a society has on. The admin server only ever sends events that have not finished
 * yet, and at most five per society - but this payload is cached, so by the time it is read an
 * event may be over. `lib/clubEvents.ts` is what decides that, never this file.
 */
export interface AdminClubEvent {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  linkUrl: string | null;
  /** ISO 8601, and guaranteed parseable: an event whose start is not a date is dropped. */
  startsAt: string;
  /** ISO 8601, never earlier than startsAt. Null when no end was given. */
  endsAt: string | null;
}

export interface AdminClub {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  links: { label: string; url: string }[];
  /** Free text, as the dashboard holds it: "Thursdays, 6pm". */
  meetsAt: string | null;
  meetsWhere: string | null;
  contactEmail: string | null;
  events: AdminClubEvent[];
}

export interface AdminContent {
  config: AdminAppConfig;
  notices: AdminNotice[];
  banners: AdminBanner[];
  promotions: AdminPromotion[];
  announcements: AdminAnnouncement[];
  clubs: AdminClub[];
}

export const EMPTY_ADMIN_CONTENT: AdminContent = {
  config: DEFAULT_APP_CONFIG,
  notices: [],
  banners: [],
  promotions: [],
  announcements: [],
  clubs: [],
};

// ------------------------------------------------------------------------------- fetch

/** Generous, but short enough that a dead admin host never holds up the home screen. */
const TIMEOUT_MS = 8_000;

/** A row without an id cannot be rendered in a list, and an image block needs its image. */
const hasId = (row: { id?: unknown }) => typeof row?.id === 'string' && row.id.length > 0;

const isSection = (value: unknown): value is AdminSection =>
  value === 'UNILIFE' || value === 'UNILEARN';

/**
 * A notice has to say something and has to belong somewhere. Both are enforced by the admin
 * server too, but a payload from a service this app does not control is never taken on trust:
 * an empty card or a card with no home would both be worse than no notice at all.
 */
function readNotices(value: unknown): AdminNotice[] {
  if (!Array.isArray(value)) return [];
  return (value as Record<string, unknown>[]).flatMap((row) => {
    if (!row || typeof row !== 'object' || !hasId(row)) return [];
    const body = typeof row.body === 'string' && row.body.trim().length > 0 ? row.body : null;
    const imageUrl = typeof row.imageUrl === 'string' && row.imageUrl.length > 0 ? row.imageUrl : null;
    if (!body && !imageUrl) return [];
    const sections = Array.isArray(row.sections) ? row.sections.filter(isSection) : [];
    if (sections.length === 0) return [];
    return [{
      id: row.id as string,
      title: typeof row.title === 'string' ? row.title : '',
      body,
      imageUrl,
      linkUrl: typeof row.linkUrl === 'string' && row.linkUrl.length > 0 ? row.linkUrl : null,
      sections,
      priority: typeof row.priority === 'number' && Number.isFinite(row.priority) ? row.priority : 0,
    }];
  });
}

/** '' and a non-string both become null, so a caller only ever tests for null. */
const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;

/** An ISO string back out, or null - never an unparseable date reaching a screen. */
function isoOrNull(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  const time = Date.parse(raw);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

/**
 * An event has to have a title and a start, or it cannot be listed or ordered. An end earlier
 * than the start is dropped rather than kept, because every "is it over?" test in the app reads
 * the end first and would then think the event finished before it began.
 */
function readClubEvents(value: unknown): AdminClubEvent[] {
  if (!Array.isArray(value)) return [];
  return (value as Record<string, unknown>[]).flatMap((row) => {
    if (!row || typeof row !== 'object' || !hasId(row)) return [];
    const title = text(row.title);
    const startsAt = isoOrNull(row.startsAt);
    if (!title || !startsAt) return [];
    const endsAt = isoOrNull(row.endsAt);
    return [{
      id: row.id as string,
      title,
      description: text(row.description),
      location: text(row.location),
      linkUrl: text(row.linkUrl),
      startsAt,
      endsAt: endsAt && endsAt >= startsAt ? endsAt : null,
    }];
  });
}

/**
 * A society needs a name to be worth showing. Everything else is optional, and each field is
 * read rather than passed through, so a dashboard that starts sending something unexpected
 * cannot put it on a screen.
 */
function readClubs(value: unknown): AdminClub[] {
  if (!Array.isArray(value)) return [];
  return (value as Record<string, unknown>[]).flatMap((row) => {
    if (!row || typeof row !== 'object' || !hasId(row)) return [];
    const name = text(row.name);
    if (!name) return [];
    const links = Array.isArray(row.links)
      ? (row.links as Record<string, unknown>[]).flatMap((link) => {
          const label = text(link?.label);
          const url = text(link?.url);
          return label && url ? [{ label, url }] : [];
        })
      : [];
    return [{
      id: row.id as string,
      name,
      category: text(row.category),
      description: text(row.description),
      logoUrl: text(row.logoUrl),
      coverUrl: text(row.coverUrl),
      links,
      meetsAt: text(row.meetsAt),
      meetsWhere: text(row.meetsWhere),
      contactEmail: text(row.contactEmail),
      events: readClubEvents(row.events),
    }];
  });
}

function asArray<T extends { id?: unknown }>(value: unknown, extra: (row: T) => boolean = () => true): T[] {
  if (!Array.isArray(value)) return [];
  return (value as T[]).filter((row) => row && typeof row === 'object' && hasId(row) && extra(row));
}

/**
 * One request for the config and all four content types. The admin server serves it from a
 * five-minute cache with an ETag, so a refresh that changes nothing is a 304 with no body.
 *
 * `universityId` scopes announcements and clubs to the signed-in member's own college; rows
 * addressed to everyone come back either way.
 *
 * This never rejects. Admin content is decoration above someone's campus feed, and the feed
 * is the app.
 */
export async function fetchAdminContent(universityId?: string | null): Promise<AdminContent> {
  if (!ADMIN_URL) return EMPTY_ADMIN_CONTENT;

  const query = universityId ? `?universityId=${encodeURIComponent(universityId)}` : '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${ADMIN_URL}/public/app-content${query}`, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    });
    if (!response.ok) {
      devLog(`GET ${ADMIN_URL}/public/app-content${query} -> ${response.status}`);
      return EMPTY_ADMIN_CONTENT;
    }

    const payload = (await response.json()) as Record<string, unknown>;
    const content: AdminContent = {
      config: reconcileAppConfig(payload.config),
      notices: readNotices(payload.notices),
      banners: asArray<AdminBanner>(payload.banners, (row) => typeof row.imageUrl === 'string'),
      promotions: asArray<AdminPromotion>(payload.promotions),
      announcements: asArray<AdminAnnouncement>(payload.announcements),
      clubs: readClubs(payload.clubs),
    };
    devLog('loaded', {
      notices: content.notices.length,
      banners: content.banners.length,
      promotions: content.promotions.length,
      announcements: content.announcements.length,
      clubs: content.clubs.length,
      clubEvents: content.clubs.reduce((total, club) => total + club.events.length, 0),
      bannersShowIn: content.config.surfaces.banners.sections,
      promotionsShowIn: content.config.surfaces.promotions.sections,
    });
    return content;
  } catch (error) {
    // Offline, timed out, admin server down, or JSON that is not what we expect.
    devLog(`fetch failed from ${ADMIN_URL}`, (error as Error)?.message);
    return EMPTY_ADMIN_CONTENT;
  } finally {
    clearTimeout(timer);
  }
}
