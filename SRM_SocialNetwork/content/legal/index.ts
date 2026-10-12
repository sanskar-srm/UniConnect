import { DATA_WE_COLLECT } from './dataCollection';
import { LEGAL_NOTICE } from './legalNotice';
import { PRIVACY_POLICY } from './privacyPolicy';
import { TERMS } from './terms';
import type { LegalDocument, LegalDocumentId } from './types';

export const LEGAL_DOCUMENTS: Record<LegalDocumentId, LegalDocument> = {
  privacy: PRIVACY_POLICY,
  terms: TERMS,
  data: DATA_WE_COLLECT,
  'legal-notice': LEGAL_NOTICE,
};

/** Order of the "Legal & Privacy" list in Settings. */
export const LEGAL_DOCUMENT_ORDER: LegalDocumentId[] = ['privacy', 'terms', 'data', 'legal-notice'];

export function isLegalDocumentId(value: unknown): value is LegalDocumentId {
  return typeof value === 'string' && value in LEGAL_DOCUMENTS;
}

/** "13 October 2026" from "2026-10-13", without timezone drift. */
export function formatLegalDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year!, (month ?? 1) - 1, day ?? 1));
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export { LEGAL_ENTITY, LEGAL_VERSIONS, MINIMUM_AGE_YEARS, DELETION_PROCESSING_DAYS } from './entity';
export type { LegalDocument, LegalDocumentId } from './types';
