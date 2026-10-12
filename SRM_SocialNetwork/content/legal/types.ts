/**
 * Shapes of the legal documents rendered by components/LegalDocumentScreen.tsx. Content lives in
 * the sibling files as plain data, so wording can change without touching UI code.
 *
 * Any text written as [UPPER_CASE_NAME] is a placeholder the owner must fill in; the screen
 * highlights it so an unfilled one is obvious. Placeholders are defined once in entity.ts.
 */

export type LegalDocumentId = 'privacy' | 'terms' | 'data' | 'legal-notice';

/** One piece of personal data the app handles (the "Data We Collect & Why" screen). */
export interface DataItem {
  /** What it is, e.g. "University email address". */
  name: string;
  /** Data type / category, e.g. "Contact info". */
  category: string;
  /** What it is used for. */
  purpose: string;
  /** Why the app needs it (what breaks without it). */
  why: string;
  /** Where it is stored. */
  storage: string;
  /** Who it is shared with (other members and/or service providers). */
  sharedWith: string;
  /** How long it is kept. */
  retention: string;
  /** Whether the user can decline it. */
  requirement: 'Required' | 'Optional' | 'Conditional';
  /** Extra explanation of the requirement (e.g. "Students only"). */
  requirementNote?: string;
}

export interface OpenSourcePackage {
  name: string;
  version: string;
  license: string;
  url: string | null;
}

export interface OpenSourceLicenseGroup {
  license: string;
  packages: string[];
}

export type LegalBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullets'; items: string[] }
  /** A highlighted note. */
  | { kind: 'callout'; text: string }
  /** Label / value rows, e.g. contact details. */
  | { kind: 'definitions'; rows: { term: string; text: string }[] }
  | { kind: 'dataItems'; items: DataItem[] }
  | { kind: 'packages'; packages: OpenSourcePackage[] }
  | { kind: 'licenseGroups'; groups: OpenSourceLicenseGroup[] };

export interface LegalSection {
  /** Stable id, used for the table of contents. */
  id: string;
  title: string;
  blocks: LegalBlock[];
}

export interface LegalDocument {
  id: LegalDocumentId;
  title: string;
  /** Shown under the title. */
  summary: string;
  version: string;
  /** YYYY-MM-DD. */
  lastUpdated: string;
  sections: LegalSection[];
}
