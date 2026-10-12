/**
 * Versions of the legal documents the app shows (SRM_SocialNetwork/content/legal). Bump a version
 * here AND in the app's content file together whenever the text changes in a way users must
 * accept again: every account whose newest consent is older is sent to the consent screen.
 */
export const LEGAL_VERSIONS = {
  terms: "1.0",
  privacy: "1.0",
} as const;

/**
 * Youngest age allowed to hold an account. India's DPDP Act 2023 treats anyone under 18 as a
 * child whose data needs verifiable parental consent, which the app cannot collect - so the
 * service is 18+. Enforced on date of birth (profile.schema.ts) and declared at consent.
 */
export const MINIMUM_AGE_YEARS = 18;

/** How long a submitted account deletion request may wait before it must be processed. */
export const DELETION_PROCESSING_DAYS = 30;
