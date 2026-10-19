import { ObjectId, type Document, type Filter } from "mongodb";
import { env } from "../config/env";
import { libraryCollection } from "../db/mongo";
import { academicCatalogue, readAcademics, type AcademicRef } from "../lib/academics";
import { ApiError } from "../lib/errors";
import { logger } from "../lib/logger";
import * as drive from "./drive.service";
import { findUpload, listUploads, listUploadsBy, type UploadRow } from "./libraryUpload.service";
import { NO_RATING, summariesFor, summaryFor, viewerStarsFor } from "./libraryRating.service";
import {
  LIBRARY_KINDS,
  MAX_SEMESTER,
  MIN_SEMESTER,
  UNLABELLED,
  type LibraryCounts,
  type LibraryDocument,
  type LibraryKind,
  type LibraryListResult,
  type LibraryQuery,
  type LibrarySource,
} from "./library.types";

export * from "./library.types";

/**
 * UniLearn's library: notes and past year question papers, from two places at once -
 *
 * 1. **The Exclutch archive** (`db/mongo.ts`, read-only, never written to). 100 documents that
 *    predate this app.
 * 2. **Members' own uploads** (`libraryUpload.service.ts`), in this project's cluster.
 *
 * Both are serialized into the same `LibraryDocument` and listed together, newest first, so a
 * student never has to care which side a paper came from.
 *
 * Three things about the archive shape the whole module:
 *
 * 1. **There is no semester field.** A semester is read out of the text where the uploader
 *    wrote one ("PYQ Semester 3", "SEM 1 AND 2", "Sem-4"). Only about a third say one; the rest
 *    are reported honestly as unlabelled rather than guessed into a semester. An upload, by
 *    contrast, carries the semester its uploader picked.
 * 2. **There is no department either** - only free text in `branch` ("B.Tech. CSE DSAI", "cs",
 *    "Other", ""). It is read against the university's real departments and courses by
 *    `readAcademics()`, and whatever cannot be read stays unlabelled.
 * 3. **`document_type` is not normalised** - "notes", "Notes", "question_paper" and "Exam" all
 *    occur. It is matched case-insensitively, and a value that names neither notes nor a paper
 *    is left out of both lists instead of being filed under a guess.
 *
 * Because semester and department are derived rather than stored, they cannot be Mongo filters
 * for the archive. The kind and the search text are, and the rest is filtered and paged here -
 * each source capped at MAX_SCAN rows so a growing collection cannot turn one request into an
 * unbounded read.
 */

/** Most rows a single request may read out of each source. */
const MAX_SCAN = 600;

/** "notes" / "Notes" vs "question_paper" / "Exam" - both halves matched case-insensitively. */
const KIND_PATTERN: Record<LibraryKind, RegExp> = {
  notes: /^\s*notes?\s*$/i,
  pyq: /^\s*(question[_\s-]?paper|exam|pyq|paper)s?\s*$/i,
};

function kindOf(documentType: unknown): LibraryKind | null {
  if (typeof documentType !== "string") return null;
  for (const kind of LIBRARY_KINDS) {
    if (KIND_PATTERN[kind].test(documentType)) return kind;
  }
  return null;
}

/**
 * "sem 3", "Sem-4.", "Semester - 5", "3rd sem", "SEM 1 AND 2", "semester 3-4". "and" / "&" / ","
 * lists two semesters; "-" / "to" between two numbers is a range. Anything outside 1-8 is
 * dropped: it is a year or a paper number, not a semester.
 */
const SEMESTER_WORD_FIRST = /\bsem(?:ester)?s?\s*[-–:.]?\s*(\d)\s*(?:(and|&|,|to|-|–)\s*(\d))?/gi;
const SEMESTER_NUMBER_FIRST = /\b(\d)\s*(?:st|nd|rd|th)\s+sem(?:ester)?s?\b/gi;

function inSemesterRange(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_SEMESTER && value <= MAX_SEMESTER;
}

export function readSemesters(...texts: (string | null | undefined)[]): number[] {
  const haystack = texts.filter(Boolean).join(" ");
  const found = new Set<number>();

  for (const match of haystack.matchAll(SEMESTER_WORD_FIRST)) {
    const first = Number(match[1]);
    if (inSemesterRange(first)) found.add(first);

    const joiner = match[2]?.toLowerCase();
    const second = match[3] === undefined ? Number.NaN : Number(match[3]);
    if (!joiner || !inSemesterRange(second)) continue;

    if (joiner === "to" || joiner === "-" || joiner === "–") {
      // A range, so every semester it spans. Backwards ("4-2") is read as the pair only.
      if (second > first) for (let sem = first; sem <= second; sem += 1) found.add(sem);
      else found.add(second);
    } else {
      found.add(second);
    }
  }

  for (const match of haystack.matchAll(SEMESTER_NUMBER_FIRST)) {
    const value = Number(match[1]);
    if (inSemesterRange(value)) found.add(value);
  }

  return [...found].sort((a, b) => a - b);
}

/** Mongo's regex is the only search here, so user text must not be able to change it. */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Storage that is gone. 23 of the archive's 100 documents were uploaded through the Exclutch
 * web app's newer path, which put the file in a Supabase bucket and stored only that public URL
 * (no `gapis_file_id`, no second copy, and no other document carries the same title). That
 * Supabase project no longer exists - `fmobttanewizydvdydco.supabase.co` does not resolve at all
 * (NXDOMAIN, checked against 8.8.8.8 on 19 Oct 2026) - so every one of those links is dead.
 *
 * A dead link must not be offered as a file: those documents come back with no `viewUrl` and no
 * `downloadUrl`, and the app says the file is unavailable instead of opening nothing.
 *
 * If the files are ever restored, delete the host from this list - nothing else needs to change.
 */
const RETIRED_FILE_HOSTS = new Set(["fmobttanewizydvdydco.supabase.co"]);

/** A link we are willing to hand the app: absolute, and not on storage known to be gone. */
function fileLink(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  try {
    return RETIRED_FILE_HOSTS.has(new URL(raw).hostname) ? null : raw;
  } catch {
    return null;
  }
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

function size(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
}

function isoDate(value: unknown): string | null {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  return null;
}

function serializeArchived(
  row: Document,
  kind: LibraryKind,
  academics: { department: AcademicRef | null; course: AcademicRef | null },
): LibraryDocument {
  const fileUrl = row.file_url as { webViewLink?: unknown; webContentLink?: unknown } | undefined;
  const title = text(row.title) ?? "Untitled";
  const description = text(row.content);
  const subject = text(row.subject);

  return {
    id: String(row._id),
    source: "exclutch",
    kind,
    title,
    // Several rows repeat the title in `content` and in `subject`; showing it twice is noise.
    description: description && description !== title ? description : null,
    subject: subject && subject !== title ? subject : null,
    branch: text(row.branch),
    college: text(row.college),
    department: academics.department,
    course: academics.course,
    semesters: readSemesters(title, description, subject),
    viewUrl: fileLink(fileUrl?.webViewLink) ?? fileLink(row.url),
    downloadUrl: fileLink(fileUrl?.webContentLink) ?? fileLink(row.url),
    verified: row.verified === true,
    verifications: 0,
    viewerHasVerified: false,
    // The archive predates this app; there is nobody here to vouch for it.
    canVerify: false,
    uploader: null,
    isMine: false,
    // The archive is read-only by instruction; not even an admin deletes from it.
    canRemove: false,
    views: count(row.viewCount),
    downloads: count(row.downloadsCount),
    likes: Math.max(count(row.likeCount), size(row.likes)),
    // Filled in by attachRatings() once, for the whole page at a time.
    rating: NO_RATING,
    publishedAt: isoDate(row.published) ?? isoDate(row.createdAt),
  };
}

function serializeUpload(row: UploadRow, viewerId: string, viewerIsAdmin: boolean): LibraryDocument {
  const links = drive.linksFor(row.drive.fileId);
  const verifiedBy = Array.isArray(row.verifiedBy) ? row.verifiedBy : [];
  const isMine = row.uploader.id === viewerId;
  const viewerHasVerified = verifiedBy.includes(viewerId);

  return {
    id: String(row._id),
    source: "upload",
    kind: row.kind,
    title: row.title,
    description: row.description,
    subject: row.subject,
    branch: null,
    college: null,
    department: row.department,
    course: row.course,
    semesters: row.semester === null ? [] : [row.semester],
    viewUrl: links.viewUrl,
    downloadUrl: links.downloadUrl,
    // Verified the moment another member vouches for it; never by the uploader.
    verified: verifiedBy.length > 0,
    verifications: verifiedBy.length,
    viewerHasVerified,
    canVerify: !isMine && !viewerHasVerified,
    uploader: row.uploader,
    isMine,
    // Mirrors removeUpload()'s own rule, so the button and the server agree.
    canRemove: isMine || viewerIsAdmin,
    views: 0,
    downloads: count(row.downloads),
    likes: 0,
    // The uploader cannot rate their own; attachRatings() keeps the rest.
    rating: { ...NO_RATING, canRate: !isMine },
    publishedAt: isoDate(row.createdAt),
  };
}

function parseCursor(cursor: string | null): number {
  if (!cursor) return 0;
  const offset = Number(cursor);
  if (!Number.isInteger(offset) || offset < 0) throw ApiError.badRequest("Invalid cursor");
  return offset;
}

function hasFile(document: LibraryDocument): boolean {
  return document.viewUrl !== null || document.downloadUrl !== null;
}

/** Reads the archive for one kind, with the search already applied by Mongo. */
async function archivedDocuments(query: LibraryQuery): Promise<LibraryDocument[]> {
  if (!env.libraryEnabled) return [];

  const collection = await libraryCollection();
  const filter: Filter<Document> = { document_type: { $regex: KIND_PATTERN[query.kind] } };
  if (query.q) {
    const term = { $regex: escapeRegex(query.q), $options: "i" };
    filter.$or = [{ title: term }, { content: term }, { subject: term }, { branch: term }];
  }

  const rows = await collection
    .find(filter, {
      // The arrays of comment and like ids are long and unused here; `likeCount` is enough.
      projection: {
        title: 1,
        content: 1,
        subject: 1,
        branch: 1,
        college: 1,
        document_type: 1,
        file_url: 1,
        url: 1,
        verified: 1,
        viewCount: 1,
        downloadsCount: 1,
        likeCount: 1,
        pinned: 1,
        published: 1,
        createdAt: 1,
      },
      sort: { pinned: -1, published: -1, _id: -1 },
      limit: MAX_SCAN,
    })
    .toArray();

  const catalogue = await academicCatalogue();
  const documents: LibraryDocument[] = [];
  for (const row of rows) {
    const kind = kindOf(row.document_type);
    // The regex already picked the kind; this keeps the two in step if one ever changes.
    if (kind !== query.kind) continue;
    documents.push(serializeArchived(row, kind, readAcademics(text(row.branch), catalogue)));
  }
  return documents;
}

/**
 * Fills in the stars for a page of documents: two queries per source at most, never one per
 * card. A rating that cannot be read is left as "nobody has rated this" rather than failing
 * the listing - the shelf is about the documents, and Postgres being briefly unavailable is
 * not a reason to show none of them.
 */
async function attachRatings(documents: LibraryDocument[], viewerId: string): Promise<void> {
  for (const source of ["exclutch", "upload"] as const) {
    const mine = documents.filter((document) => document.source === source);
    if (mine.length === 0) continue;

    const ids = mine.map((document) => document.id);
    try {
      const [summaries, viewerStars] = await Promise.all([
        summariesFor(source, ids),
        viewerStarsFor(source, ids, viewerId),
      ]);

      for (const document of mine) {
        const summary = summaries.get(document.id);
        document.rating = {
          average: summary?.average ?? null,
          count: summary?.count ?? 0,
          viewerStars: viewerStars.get(document.id) ?? null,
          canRate: document.rating.canRate,
        };
      }
    } catch (error) {
      logger.warn("Listing the library without its ratings", {
        source,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

/**
 * One document, by the id a shared link carries. This is what a tapped share link resolves
 * to, so it must answer for both halves of the library and for ids that no longer exist.
 */
export async function findLibraryDocument(
  source: LibrarySource,
  id: string,
  viewerId: string,
  viewerIsAdmin = false,
): Promise<LibraryDocument | null> {
  if (source === "upload") {
    if (!env.libraryUploadsEnabled) return null;
    const row = await findUpload(id);
    if (!row) return null;
    const document = serializeUpload(row, viewerId, viewerIsAdmin);
    document.rating = await summaryFor("upload", document.id, viewerId, row.uploader.id);
    return document;
  }

  if (!env.libraryEnabled || !ObjectId.isValid(id)) return null;

  const collection = await libraryCollection();
  const row = await collection.findOne({ _id: new ObjectId(id) });
  if (!row) return null;

  const kind = kindOf(row.document_type);
  // A row whose type names neither notes nor a paper is not in either shelf, so a link to it
  // has nothing to open.
  if (!kind) return null;

  const catalogue = await academicCatalogue();
  const document = serializeArchived(row, kind, readAcademics(text(row.branch), catalogue));
  document.rating = await summaryFor("exclutch", document.id, viewerId, null);
  return document;
}

/**
 * One member's own uploads, both kinds together, newest first - what "Your uploads" shows on
 * the profile screen.
 *
 * The archive is deliberately not consulted: nobody here uploaded it, so it can never belong
 * in somebody's own list. With the uploads cluster switched off or unreachable this is simply
 * empty, which is the honest answer - the profile has posts to show either way.
 */
export async function listMyUploads(viewerId: string, viewerIsAdmin = false): Promise<LibraryDocument[]> {
  // Uploading switched off on this deployment is not a failure: nobody can have uploaded
  // anything, so an empty list is the true answer.
  if (!env.libraryUploadsEnabled) return [];

  let rows;
  try {
    rows = await listUploadsBy(viewerId);
  } catch (error) {
    // The cluster being unreachable is NOT the same as owning nothing, and this list must not
    // say it is: somebody who has shared ten papers would be told they had shared none, and
    // would quite reasonably upload them again. The shelf answers the same way when every
    // source it asked is down, so the app gets one error to handle, not two.
    logger.warn("Listing a member's own uploads failed", {
      viewerId,
      error: (error as Error).message,
    });
    throw ApiError.unavailable("Your uploads are unreachable right now. Try again shortly.");
  }

  const documents = rows.map((row) => serializeUpload(row, viewerId, viewerIsAdmin));
  await attachRatings(documents, viewerId);
  return documents;
}

function matchesSemester(document: LibraryDocument, semester: LibraryQuery["semester"]): boolean {
  if (semester === null) return true;
  if (semester === UNLABELLED) return document.semesters.length === 0;
  return document.semesters.includes(semester);
}

function matchesDepartment(document: LibraryDocument, department: LibraryQuery["department"]): boolean {
  if (department === null) return true;
  if (department === UNLABELLED) return document.department === null;
  return document.department?.id === department;
}

function matchesCourse(document: LibraryDocument, course: LibraryQuery["course"]): boolean {
  if (course === null) return true;
  if (course === UNLABELLED) return document.course === null;
  return document.course?.id === course;
}

/**
 * What each filter would give you, counted the way facets should be: a dimension's own filter
 * is left out of its own counts, and the others are applied. So with Engineering chosen, the
 * semester chips say how many Engineering documents each semester holds - rather than claiming
 * numbers that contradict the list on screen - while the department chips still show what
 * picking a different department would give.
 */
function tally(documents: LibraryDocument[], query: LibraryQuery): LibraryCounts {
  const counts: LibraryCounts = {
    total: 0,
    unlabelled: 0,
    bySemester: {},
    byDepartment: {},
    unlabelledDepartment: 0,
    byCourse: {},
  };
  for (let sem = MIN_SEMESTER; sem <= MAX_SEMESTER; sem += 1) counts.bySemester[String(sem)] = 0;

  // Semester chips: everything else applied, semester itself left open.
  const forSemester = documents.filter(
    (document) => matchesDepartment(document, query.department) && matchesCourse(document, query.course),
  );
  counts.total = forSemester.length;
  for (const document of forSemester) {
    if (document.semesters.length === 0) counts.unlabelled += 1;
    for (const sem of document.semesters) {
      counts.bySemester[String(sem)] = (counts.bySemester[String(sem)] ?? 0) + 1;
    }
  }

  // Department chips: the semester applied, the department left open.
  for (const document of documents.filter((item) => matchesSemester(item, query.semester))) {
    if (document.department) {
      counts.byDepartment[document.department.id] = (counts.byDepartment[document.department.id] ?? 0) + 1;
    } else {
      counts.unlabelledDepartment += 1;
    }
  }

  // Course chips: the semester and the department applied, the course left open.
  for (const document of documents.filter(
    (item) => matchesSemester(item, query.semester) && matchesDepartment(item, query.department),
  )) {
    if (document.course) counts.byCourse[document.course.id] = (counts.byCourse[document.course.id] ?? 0) + 1;
  }

  return counts;
}

export async function listLibraryDocuments(query: LibraryQuery): Promise<LibraryListResult> {
  if (!env.libraryEnabled && !env.libraryUploadsEnabled) {
    throw ApiError.notImplemented("The UniLearn library is not configured on this server");
  }

  const offset = parseCursor(query.cursor);

  // The two clusters are separate and fail separately. One being down must not empty the
  // shelf: a paused uploads cluster used to 500 the whole request, hiding 100 archive
  // documents that were there all along. So each side is awaited on its own and whatever
  // answered is served, with the shortfall logged for whoever runs the server. Only when
  // every source we actually asked has failed is there nothing honest to return.
  const [archived, uploaded] = await Promise.allSettled([
    archivedDocuments(query),
    listUploads({ kind: query.kind, q: query.q, limit: MAX_SCAN }),
  ]);

  const asked = [
    { label: "the Exclutch archive", enabled: env.libraryEnabled, outcome: archived },
    { label: "member uploads", enabled: env.libraryUploadsEnabled, outcome: uploaded },
  ].filter((source) => source.enabled);

  const unreachable = asked.filter((source) => source.outcome.status === "rejected");
  if (unreachable.length > 0 && unreachable.length === asked.length) {
    throw ApiError.unavailable("The library is unreachable right now. Try again shortly.");
  }
  for (const source of unreachable) {
    logger.warn("Listing the library without one of its sources", {
      source: source.label,
      kind: query.kind,
      error: (source.outcome as PromiseRejectedResult).reason?.message,
    });
  }

  const documents = [
    ...(uploaded.status === "fulfilled"
      ? uploaded.value.map((row) => serializeUpload(row, query.viewerId, query.viewerIsAdmin))
      : []),
    ...(archived.status === "fulfilled" ? archived.value : []),
  ];

  // Newest first, but anything whose file is gone sinks to the end: the archive's newest
  // uploads are exactly the ones whose storage disappeared, so without this the first screen
  // of a shelf was nothing but unopenable documents. The titles stay listed - they are real,
  // and searchable - they just stop being the first thing anybody sees.
  documents.sort((left, right) => {
    if (hasFile(left) !== hasFile(right)) return hasFile(left) ? -1 : 1;
    return (right.publishedAt ?? "").localeCompare(left.publishedAt ?? "");
  });

  const counts = tally(documents, query);

  const matching = documents.filter(
    (document) =>
      matchesSemester(document, query.semester) &&
      matchesDepartment(document, query.department) &&
      matchesCourse(document, query.course),
  );

  const page = matching.slice(offset, offset + query.limit);
  const nextOffset = offset + page.length;
  const hasMore = nextOffset < matching.length;

  // Only the page being returned, not every row scanned: the stars are read for 20 cards,
  // not for the 600 that were filtered down to them.
  await attachRatings(page, query.viewerId);

  return {
    data: page,
    pagination: { nextCursor: hasMore ? String(nextOffset) : null, hasMore },
    counts,
  };
}
