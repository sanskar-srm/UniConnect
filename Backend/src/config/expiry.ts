/**
 * Timings for posts that remove themselves (services/expiry.service.ts). Every schedule is
 * stored on the post row (autoDeleteAt / autoDeleteWarnAt) when it starts, so changing a value
 * here affects posts created afterwards, not ones already scheduled.
 */

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "Anyone up for?" meetups are removed this long after their start time. */
export const MEETUP_DELETE_AFTER_START_MS = 30 * MINUTE;

/**
 * Polls and quizzes stay up this long after voting closes, showing their final results,
 * before they are removed.
 */
export const POLL_RESULTS_GRACE_MS = 1 * HOUR;

/** Shortest and longest a poll or quiz may stay open. */
export const POLL_MIN_DURATION_MS = 5 * MINUTE;
export const POLL_MAX_DURATION_MS = 30 * DAY;

/**
 * A full team / hackathon post is removed this long after its last place was taken, and its
 * author is warned EXPIRY_WARNING_LEAD_MS before that. These two live in the database trigger
 * post_participants_count (migration 20261006000000_connections_expiry) - change both together.
 */
export const TEAM_FULL_DELETE_AFTER_MS = 1 * HOUR;

/** How long before a removal its author is warned (teams; polls and meetups warn at close / start). */
export const EXPIRY_WARNING_LEAD_MS = 10 * MINUTE;

/** The removal schedule of a meetup with a start time: warn at the start, remove 30 minutes later. */
export function meetupSchedule(eventAt: Date) {
  return {
    autoDeleteWarnAt: eventAt,
    autoDeleteAt: new Date(eventAt.getTime() + MEETUP_DELETE_AFTER_START_MS),
  };
}

/** The removal schedule of a poll or quiz: warn when voting closes, remove after the grace window. */
export function pollSchedule(expiresAt: Date) {
  return {
    autoDeleteWarnAt: expiresAt,
    autoDeleteAt: new Date(expiresAt.getTime() + POLL_RESULTS_GRACE_MS),
  };
}
