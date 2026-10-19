import type { AdminClubEvent } from './adminContent';

/**
 * Which of a society's events are still worth showing, and in what order.
 *
 * The admin server already filters out what has finished - but the app holds the whole admin
 * payload in memory and reuses it for as long as that cache lives, so an event can end while
 * the page is open or between two opens of it. Deciding it again here is what stops a society
 * advertising last Tuesday.
 *
 * An event is over once its END has passed, not its start: a society's open day is still on
 * at four in the afternoon. With no end given, the start is the only thing to go on.
 */

/** When the event is finished, as a timestamp. */
export function endOf(event: AdminClubEvent): number {
  return Date.parse(event.endsAt ?? event.startsAt);
}

export function hasEnded(event: AdminClubEvent, now: number = Date.now()): boolean {
  const end = endOf(event);
  // An unparseable date would otherwise compare false and keep the event forever.
  return Number.isNaN(end) || end < now;
}

/** True while the event is on: started, not yet finished. */
export function isHappeningNow(event: AdminClubEvent, now: number = Date.now()): boolean {
  const start = Date.parse(event.startsAt);
  if (Number.isNaN(start) || start > now) return false;
  return !hasEnded(event, now);
}

/**
 * What is still to come, soonest first, capped. Ties break on title so the order is stable
 * across renders - two events at the same time must not swap places on a re-render.
 */
export function upcomingEvents(
  events: AdminClubEvent[],
  now: number = Date.now(),
  limit = Number.POSITIVE_INFINITY,
): AdminClubEvent[] {
  return events
    .filter((event) => !hasEnded(event, now))
    .sort((a, b) => {
      const byStart = Date.parse(a.startsAt) - Date.parse(b.startsAt);
      return byStart !== 0 ? byStart : a.title.localeCompare(b.title);
    })
    .slice(0, limit);
}
