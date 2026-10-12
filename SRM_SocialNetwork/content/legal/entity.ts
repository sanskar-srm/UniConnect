/**
 * Who runs UniConnect, how to reach them, and the version numbers of the documents users accept.
 *
 * FILL IN every [PLACEHOLDER] below before release - each appears in the Privacy Policy, Terms,
 * Data screen and Legal Notice. The documents should be reviewed by a qualified lawyer.
 */
export const LEGAL_ENTITY = {
  appName: 'UniConnect',
  companyLegalName: '[COMPANY_LEGAL_NAME]',
  registeredAddress: '[REGISTERED_ADDRESS]',
  contactEmail: '[CONTACT_EMAIL]',
  /** Name and contact of the Grievance Officer (IT Rules 2021, DPDP Act 2023). */
  grievanceOfficer: '[GRIEVANCE_OFFICER]',
  governingLaw: '[GOVERNING_LAW/JURISDICTION]',
  /** Where the production database and API run (the hosting provider's region). */
  dataHostingRegion: '[DATA_HOSTING_REGION]',
  /** How long the hosting provider keeps server request logs. */
  logRetention: '[LOG_RETENTION_PERIOD]',
} as const;

/**
 * Versions users accept. MUST equal Backend/src/config/legal.ts - the server refuses consent to any
 * other version, and every account whose accepted version is older is asked to accept again.
 * Bump both together when the Terms or Privacy Policy change materially.
 */
export const LEGAL_VERSIONS = {
  terms: '1.0',
  privacy: '1.0',
} as const;

/** Date the current texts took effect (YYYY-MM-DD). */
export const LEGAL_LAST_UPDATED = '2026-10-13';

/** Youngest age allowed (Backend/src/config/legal.ts). */
export const MINIMUM_AGE_YEARS = 18;

/** How long an account deletion request may wait before it is processed. */
export const DELETION_PROCESSING_DAYS = 30;
