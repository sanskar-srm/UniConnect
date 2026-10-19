import { prisma } from "../db/prisma";
import { LibrarySource as LibrarySourceEnum } from "../generated/prisma/enums";
import { ApiError } from "../lib/errors";
import type { LibraryRating, LibrarySource } from "./library.types";

/**
 * Star ratings for the library, 1 to 5, one per member per document.
 *
 * **Why these live in Postgres** while the documents themselves live in Mongo: the Exclutch
 * archive is another project's database and read-only by instruction, so a rating cannot be
 * stored beside the document it rates; and our own uploads cluster is a separate Mongo whose
 * outage must not take the ratings with it. Postgres holds both halves in one table, keyed by
 * (source, documentId), which also makes "one rating per member per document" a primary key
 * rather than a rule the code has to remember.
 *
 * Nothing here trusts a document id to exist: a rating is a row about an id, and a document
 * that has gone away simply stops being asked about.
 */

export const MIN_STARS = 1;
export const MAX_STARS = 5;

/** No rating yet - what a document shows before anybody has rated it. */
export const NO_RATING: LibraryRating = { average: null, count: 0, viewerStars: null, canRate: true };

function toEnum(source: LibrarySource): LibrarySourceEnum {
  return source === "exclutch" ? LibrarySourceEnum.EXCLUTCH : LibrarySourceEnum.UPLOAD;
}

/** Averages are shown to one decimal ("4.3"), so they are rounded once, here. */
function roundAverage(sum: number, count: number): number | null {
  if (count === 0) return null;
  return Math.round((sum / count) * 10) / 10;
}

export interface RatingSummary {
  average: number | null;
  count: number;
}

/**
 * The average and count for many documents of one source, in a single query - a shelf of 20
 * cards must not become 20 round trips. Ids nobody has rated are simply absent from the map.
 */
export async function summariesFor(
  source: LibrarySource,
  documentIds: string[],
): Promise<Map<string, RatingSummary>> {
  const summaries = new Map<string, RatingSummary>();
  if (documentIds.length === 0) return summaries;

  const grouped = await prisma.libraryRating.groupBy({
    by: ["documentId"],
    where: { source: toEnum(source), documentId: { in: documentIds } },
    _avg: { stars: true },
    _count: { stars: true },
  });

  for (const row of grouped) {
    const count = row._count.stars;
    const average = row._avg.stars;
    summaries.set(row.documentId, {
      average: average === null ? null : Math.round(average * 10) / 10,
      count,
    });
  }
  return summaries;
}

/** What this member gave each of these documents, for the stars to show as already filled. */
export async function viewerStarsFor(
  source: LibrarySource,
  documentIds: string[],
  viewerId: string,
): Promise<Map<string, number>> {
  const mine = new Map<string, number>();
  if (documentIds.length === 0) return mine;

  const rows = await prisma.libraryRating.findMany({
    where: { source: toEnum(source), documentId: { in: documentIds }, userId: viewerId },
    select: { documentId: true, stars: true },
  });

  for (const row of rows) mine.set(row.documentId, row.stars);
  return mine;
}

/**
 * One member rating one document. Rating again replaces their own star, so changing your mind
 * corrects the average instead of stuffing it.
 *
 * `canRate` is false only for your own upload - the same rule verification follows: a document
 * is vouched for and scored by other people, never by the person who shared it.
 */
export async function rate(options: {
  source: LibrarySource;
  documentId: string;
  viewerId: string;
  stars: number;
  /** The uploader, when this document is a member's upload. Theirs cannot be rated by them. */
  uploaderId?: string | null;
}): Promise<LibraryRating> {
  const { source, documentId, viewerId, stars, uploaderId } = options;

  if (!Number.isInteger(stars) || stars < MIN_STARS || stars > MAX_STARS) {
    throw ApiError.badRequest(`stars: must be a whole number between ${MIN_STARS} and ${MAX_STARS}`, [
      { field: "stars", message: `Must be between ${MIN_STARS} and ${MAX_STARS}` },
    ]);
  }
  if (uploaderId && uploaderId === viewerId) {
    throw ApiError.forbidden("You cannot rate your own upload");
  }

  const key = { source: toEnum(source), documentId, userId: viewerId };
  await prisma.libraryRating.upsert({
    where: { source_documentId_userId: key },
    create: { ...key, stars },
    update: { stars },
  });

  return summaryFor(source, documentId, viewerId, uploaderId ?? null);
}

/** One document's rating as the app shows it: the average, the count and the viewer's own star. */
export async function summaryFor(
  source: LibrarySource,
  documentId: string,
  viewerId: string,
  uploaderId: string | null,
): Promise<LibraryRating> {
  const rows = await prisma.libraryRating.findMany({
    where: { source: toEnum(source), documentId },
    select: { stars: true, userId: true },
  });

  const sum = rows.reduce((total, row) => total + row.stars, 0);
  return {
    average: roundAverage(sum, rows.length),
    count: rows.length,
    viewerStars: rows.find((row) => row.userId === viewerId)?.stars ?? null,
    canRate: uploaderId !== viewerId,
  };
}

/** An upload being taken down takes its ratings with it; nothing should average a dead id. */
export async function forgetRatings(source: LibrarySource, documentId: string): Promise<void> {
  await prisma.libraryRating.deleteMany({ where: { source: toEnum(source), documentId } });
}
