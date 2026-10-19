import type { AcademicRef } from "../lib/academics";

/**
 * The shapes UniLearn's library speaks in, kept apart from the service so the upload service
 * can use them without importing the listing (which imports the upload service in turn).
 */

export const LIBRARY_KINDS = ["notes", "pyq"] as const;
export type LibraryKind = (typeof LIBRARY_KINDS)[number];

/** `semester=unlabelled` (and the same for department / course) asks for the rows with none. */
export const UNLABELLED = "unlabelled";
export const MIN_SEMESTER = 1;
export const MAX_SEMESTER = 8;

export const LIBRARY_DEFAULT_LIMIT = 20;
export const LIBRARY_MAX_LIMIT = 50;

/** Where a document came from: the Exclutch archive, or a member of this app. */
export const LIBRARY_SOURCES = ["exclutch", "upload"] as const;
export type LibrarySource = (typeof LIBRARY_SOURCES)[number];

/**
 * What members think of a document, 1 to 5 stars. Ratings are kept in Postgres rather than
 * beside the document (see `libraryRating.service.ts`), because the archive is read-only and
 * the uploads cluster is a separate Mongo.
 *
 * `average` is null until somebody rates it - deliberately not 0, which would read as a
 * score of zero rather than as "nobody has said".
 */
export interface LibraryRating {
  average: number | null;
  count: number;
  /** What the viewer gave it, so the stars open already filled. Null if they have not. */
  viewerStars: number | null;
  /** False for the viewer's own upload: a document is scored by other people. */
  canRate: boolean;
}

export interface LibraryDocument {
  id: string;
  source: LibrarySource;
  kind: LibraryKind;
  title: string;
  description: string | null;
  subject: string | null;
  /** The raw text an archived document carries instead of a department. */
  branch: string | null;
  college: string | null;
  department: AcademicRef | null;
  course: AcademicRef | null;
  /** Semesters named. Empty = nobody said, not semester 0. */
  semesters: number[];
  /** What a tap opens: a Drive preview or the stored file's public URL. */
  viewUrl: string | null;
  downloadUrl: string | null;
  verified: boolean;
  /** Members who have vouched for an upload. Archived documents arrive verified, with 0. */
  verifications: number;
  viewerHasVerified: boolean;
  /** False for an archived document, for the uploader's own, and once the viewer has vouched. */
  canVerify: boolean;
  uploader: { id: string; fullName: string } | null;
  isMine: boolean;
  /**
   * Whether this viewer may take the document down. True for the uploader's own, and for an
   * admin on anybody's upload. **Always false for an archived document**: the Exclutch
   * collection is another project's database and read-only by instruction, so there is no
   * delete for it to perform - saying otherwise here would put a button on screen that the
   * server would have to refuse.
   */
  canRemove: boolean;
  views: number;
  downloads: number;
  likes: number;
  rating: LibraryRating;
  publishedAt: string | null;
}

/**
 * How many documents sit behind each filter. Counted as facets: a filter is left out of its
 * own counts and the others are applied, so the numbers never contradict the list on screen.
 */
export interface LibraryCounts {
  /** Documents matching everything except the semester filter - what "All" would give. */
  total: number;
  unlabelled: number;
  /** Semester number ("1" - "8") -> count. A document naming two counts in both. */
  bySemester: Record<string, number>;
  /** Department id -> count, and how many name no department at all. */
  byDepartment: Record<string, number>;
  unlabelledDepartment: number;
  /** Course (branch) id -> count. */
  byCourse: Record<string, number>;
}

export interface LibraryListResult {
  data: LibraryDocument[];
  pagination: { nextCursor: string | null; hasMore: boolean };
  counts: LibraryCounts;
}

export interface LibraryQuery {
  kind: LibraryKind;
  semester: number | typeof UNLABELLED | null;
  /** A department id, "unlabelled", or null for every department. */
  department: string | typeof UNLABELLED | null;
  /** A course (branch) id, "unlabelled", or null for every course. */
  course: string | typeof UNLABELLED | null;
  q: string | null;
  limit: number;
  cursor: string | null;
  /** Who is asking - decides `isMine`, `viewerHasVerified` and `canVerify`. */
  viewerId: string;
  /** Whether the viewer is a platform admin - decides `canRemove` on other people's uploads. */
  viewerIsAdmin: boolean;
}
