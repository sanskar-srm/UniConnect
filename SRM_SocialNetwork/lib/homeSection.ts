import { useSyncExternalStore } from 'react';
import type { DepartmentFilter, PostSection } from '../types';
import { preferenceStorage } from './storage';

/**
 * Which half of the home page is showing, shared by Home (the switcher) and the bottom nav
 * (the + button opens the composer for that half). The last choice is remembered across
 * launches; a first launch lands on UniLife. The UniLearn department filter lives here too,
 * so it survives leaving Home and coming back for the rest of the session.
 */

const SECTION_KEY = 'home-section';

interface HomeState {
  section: PostSection;
  department: DepartmentFilter;
}

let state: HomeState = { section: 'UNILIFE', department: 'mine' };
const listeners = new Set<() => void>();
let restored = false;

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isSection(value: unknown): value is PostSection {
  return value === 'UNILIFE' || value === 'UNILEARN';
}

/** URL form: ?section=unilife | unilearn. */
export function sectionFromParam(value: string | string[] | undefined): PostSection | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const upper = raw?.toUpperCase();
  return isSection(upper) ? upper : null;
}

export function sectionParam(section: PostSection): string {
  return section.toLowerCase();
}

export function getHomeSection(): PostSection {
  return state.section;
}

export function setHomeSection(section: PostSection) {
  if (state.section === section) return;
  state = { ...state, section };
  emit();
  void preferenceStorage.write(SECTION_KEY, section);
}

export function setDepartmentFilter(department: DepartmentFilter) {
  if (state.department === department) return;
  state = { ...state, department };
  emit();
}

/**
 * Loads the remembered tab once. A section already chosen by a deep link wins, so pass
 * `keepCurrent` when the URL named one.
 */
export async function restoreHomeSection(keepCurrent: boolean): Promise<void> {
  if (restored) return;
  restored = true;
  if (keepCurrent) return;
  const saved = await preferenceStorage.read(SECTION_KEY);
  if (isSection(saved) && saved !== state.section) {
    state = { ...state, section: saved };
    emit();
  }
}

export function useHomeSection(): HomeState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
