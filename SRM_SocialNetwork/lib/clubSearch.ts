/**
 * Matching clubs by what someone typed.
 *
 * Free of imports entirely, like lib/feedRows.ts and lib/notices.ts, so the rules can be
 * tested on their own. Both callers use it: the Clubs screen's own search box and the Home
 * search bar, which is the point - a club that the directory finds must be the same club Home
 * finds, or one of the two looks broken.
 *
 * Clubs come from the admin dashboard and are already in memory (useAdminContent), so this is
 * a local filter with no request behind it. That is why Home can show a club the instant it is
 * typed while the people search is still in flight.
 */

/** Only what matching needs; the real `AdminClub` satisfies it. */
export interface ClubLike {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
}

/** The same threshold the people search uses, so one bar does not start before the other. */
export const MIN_CLUB_SEARCH_LENGTH = 2;

function score(club: ClubLike, text: string): number | null {
  const name = club.name.toLowerCase();
  // Ranked by where the match is, so typing "the" puts "Theia" above a club that merely
  // mentions "the" halfway through its description.
  if (name.startsWith(text)) return 0;
  if (name.includes(text)) return 1;
  if ((club.category ?? '').toLowerCase().includes(text)) return 2;
  if ((club.description ?? '').toLowerCase().includes(text)) return 3;
  return null;
}

/**
 * Clubs matching `query`, best match first, capped at `limit`.
 *
 * An empty or too-short query matches nothing rather than everything: this feeds a search
 * result list, where "I have not typed enough yet" and "everything" must not look the same.
 * The Clubs directory, which lists everything when idle, handles that case itself.
 */
export function matchClubs<T extends ClubLike>(clubs: T[], query: string, limit = 3): T[] {
  const text = query.trim().toLowerCase();
  if (text.length < MIN_CLUB_SEARCH_LENGTH) return [];

  return clubs
    .flatMap((club) => {
      const rank = score(club, text);
      return rank === null ? [] : [{ club, rank }];
    })
    // Stable within a rank, so the admin's own ordering (name ascending) is kept.
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((entry) => entry.club);
}

/**
 * The Clubs directory's filter: everything when idle, matches when not. Same matching as
 * above, but uncapped and without the minimum - the directory is a list, not a result set.
 */
export function filterClubs<T extends ClubLike>(clubs: T[], query: string): T[] {
  const text = query.trim().toLowerCase();
  if (!text) return clubs;
  return clubs.filter((club) => score(club, text) !== null);
}
