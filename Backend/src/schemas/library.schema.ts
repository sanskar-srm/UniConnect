import { z } from "zod";
import {
  LIBRARY_DEFAULT_LIMIT,
  LIBRARY_KINDS,
  LIBRARY_MAX_LIMIT,
  LIBRARY_SOURCES,
  MAX_SEMESTER,
  MIN_SEMESTER,
  UNLABELLED,
} from "../services/library.types";
import { MAX_STARS, MIN_STARS } from "../services/libraryRating.service";

export const libraryKindSchema = z.enum(LIBRARY_KINDS);

/**
 * Every filter is either a value or the literal "unlabelled" - the documents that name no
 * semester / department / course at all (see `library.service.ts`). Left out means "any".
 */
const semesterSchema = z.union([
  z.literal(UNLABELLED),
  z.coerce.number().int().min(MIN_SEMESTER).max(MAX_SEMESTER),
]);
const academicFilterSchema = z.union([z.literal(UNLABELLED), z.uuid()]);

export const libraryQuerySchema = z.object({
  kind: libraryKindSchema,
  semester: semesterSchema.optional(),
  department: academicFilterSchema.optional(),
  course: academicFilterSchema.optional(),
  q: z.string().trim().min(1).max(80).optional(),
  limit: z.coerce.number().int().min(1).max(LIBRARY_MAX_LIMIT).default(LIBRARY_DEFAULT_LIMIT),
  cursor: z.string().trim().min(1).max(16).optional(),
});

export type LibraryQueryInput = z.infer<typeof libraryQuerySchema>;

/** Step one of an upload: ask Google Drive for a session to send the PDF to. */
export const uploadTicketSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  /** Optional: a phone picking a content:// file may not know the size until it is read. */
  sizeBytes: z.coerce.number().int().positive().optional(),
});

export type UploadTicketInput = z.infer<typeof uploadTicketSchema>;

/** Step two: what the member says the document is, once the PDF is in Drive. */
export const createUploadSchema = z.object({
  driveFileId: z.string().trim().min(5).max(200),
  kind: libraryKindSchema,
  title: z.string().trim().min(3, "Give it a title").max(160),
  description: z.string().trim().max(500).optional(),
  subject: z.string().trim().max(120).optional(),
  semester: z.coerce.number().int().min(MIN_SEMESTER).max(MAX_SEMESTER).optional(),
  departmentId: z.uuid().optional(),
  courseId: z.uuid().optional(),
});

export type CreateUploadInput = z.infer<typeof createUploadSchema>;

export const uploadIdParamSchema = z.object({ id: z.string().trim().min(1).max(64) });
export type UploadIdParam = z.infer<typeof uploadIdParamSchema>;

/**
 * One document, addressed the way a shared link addresses it: which half of the library it is
 * in, and its id there. Both halves use Mongo ObjectIds, but the source cannot be inferred
 * from an id - the two clusters could mint the same one - so a link always carries it.
 */
export const libraryDocumentParamSchema = z.object({
  source: z.enum(LIBRARY_SOURCES),
  id: z.string().trim().min(1).max(64),
});

export type LibraryDocumentParam = z.infer<typeof libraryDocumentParamSchema>;

/** A star rating. Whole stars only - there are no halves in the UI. */
export const rateDocumentSchema = z.object({
  stars: z.coerce.number().int().min(MIN_STARS).max(MAX_STARS),
});

export type RateDocumentInput = z.infer<typeof rateDocumentSchema>;
