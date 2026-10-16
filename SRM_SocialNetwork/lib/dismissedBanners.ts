import { useCallback, useEffect, useState } from 'react';
import { preferenceStorage } from './storage';

/**
 * Banners a member has closed with the "x", remembered on the device.
 *
 * It is per device and not per account on purpose: a dismissal is "I have seen this and do not
 * want it on my feed", which is about this phone's screen, not about who is signed in. The same
 * reasoning as the notification primer flag.
 *
 * Ids are the admin dashboard's banner ids, so refilling a banner with new artwork under the
 * same id stays dismissed, while publishing a new banner reappears for everyone. That is the
 * behaviour an admin expects: closing a notice should not opt someone out of the next one.
 *
 * Nothing here can fail into the feed - an unreadable or unwritable store just means the banner
 * comes back next launch.
 */

const KEY = 'dismissedBanners';

/** Enough to cover any plausible backlog without letting the row grow forever. */
const MAX_REMEMBERED = 50;

let cache: string[] | null = null;
const listeners = new Set<(ids: string[]) => void>();

function parse(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

async function load(): Promise<string[]> {
  if (cache) return cache;
  cache = parse(await preferenceStorage.read(KEY));
  return cache;
}

function publish(ids: string[]): void {
  cache = ids;
  listeners.forEach((listener) => listener(ids));
}

/** Close a banner. Newest first, so the oldest dismissals are the ones that fall off the end. */
export async function dismissBanner(id: string): Promise<void> {
  const current = await load();
  if (current.includes(id)) return;
  const next = [id, ...current].slice(0, MAX_REMEMBERED);
  publish(next);
  await preferenceStorage.write(KEY, JSON.stringify(next));
}

/** Only for a "show these again" control, if one is ever added. */
export async function clearDismissedBanners(): Promise<void> {
  publish([]);
  await preferenceStorage.write(KEY, JSON.stringify([]));
}

/**
 * The ids closed on this device. Starts empty while the store is read, so the first paint of a
 * fresh launch can briefly include a banner that is about to be filtered out - which is the
 * right way round: a banner that flickers away is better than the feed jumping down to make
 * room for one that was already dismissed.
 */
export function useDismissedBanners(): { dismissed: Set<string>; dismiss: (id: string) => void } {
  const [ids, setIds] = useState<string[]>(cache ?? []);

  useEffect(() => {
    let alive = true;
    void load().then((loaded) => {
      if (alive) setIds(loaded);
    });
    listeners.add(setIds);
    return () => {
      alive = false;
      listeners.delete(setIds);
    };
  }, []);

  const dismiss = useCallback((id: string) => {
    void dismissBanner(id);
  }, []);

  return { dismissed: new Set(ids), dismiss };
}
