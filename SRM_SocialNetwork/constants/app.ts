/**
 * App-wide values that are not legal content.
 *
 * CONSENT_VERSIONS must equal Backend/src/config/legal.ts - the server refuses consent to any
 * other version, and every account whose accepted version is older is asked to accept again.
 * Bump both together when the consent text changes materially.
 */
export const CONSENT_VERSIONS = {
  terms: '1.0',
  privacy: '1.0',
} as const;

/** Youngest age allowed (Backend/src/config/legal.ts). */
export const MINIMUM_AGE_YEARS = 18;

/** How long an account deletion request may wait before it is processed. */
export const DELETION_PROCESSING_DAYS = 30;
