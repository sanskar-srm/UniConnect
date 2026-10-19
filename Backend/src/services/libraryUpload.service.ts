import { ObjectId, type Document, type Filter } from "mongodb";
import { env } from "../config/env";
import { uploadsCollection } from "../db/mongo";
import { academicCatalogue, type AcademicRef } from "../lib/academics";
import { ApiError } from "../lib/errors";
import { logger } from "../lib/logger";
import * as drive from "./drive.service";
import { MAX_SEMESTER, MIN_SEMESTER, type LibraryKind } from "./library.types";
import { forgetRatings } from "./libraryRating.service";

/**
 * Notes and papers that members upload themselves. The PDF lives in this project's Google
 * Drive folder (`drive.service.ts`); the row describing it lives in this project's own Mongo
 * cluster - never in Exclutch, which stays read-only.
 *
 * **Verification is by other members.** An upload is visible to everyone the moment it lands,
 * without the tick. Any signed-in member except the uploader can vouch for it, and the first
 * one who does marks it verified; the uploader cannot verify their own.
 */

export interface UploadRow extends Document {
  _id: ObjectId;
  kind: LibraryKind;
  title: string;
  description: string | null;
  subject: string | null;
  semester: number | null;
  department: AcademicRef | null;
  course: AcademicRef | null;
  drive: { fileId: string; name: string; size: number };
  uploader: { id: string; fullName: string };
  /** User ids that have vouched for it. The uploader's own id can never be in here. */
  verifiedBy: string[];
  downloads: number;
  createdAt: Date;
  /** Set when the uploader or an admin takes it down; such rows are never listed again. */
  removedAt: Date | null;
}

export interface CreateUploadInput {
  driveFileId: string;
  kind: LibraryKind;
  title: string;
  description?: string | null;
  subject?: string | null;
  semester?: number | null;
  departmentId?: string | null;
  courseId?: string | null;
}

export interface Uploader {
  id: string;
  fullName: string;
  isAdmin: boolean;
}

function requireEnabled(): void {
  if (!env.libraryUploadsEnabled) {
    throw ApiError.notImplemented("Uploading is not configured on this server");
  }
}

/** The department and course the uploader picked, checked against the real catalogue. */
async function resolveAcademics(
  departmentId: string | null | undefined,
  courseId: string | null | undefined,
): Promise<{ department: AcademicRef | null; course: AcademicRef | null }> {
  if (!departmentId && !courseId) return { department: null, course: null };

  const catalogue = await academicCatalogue();

  if (courseId) {
    const found = catalogue.courseById.get(courseId);
    if (!found) throw ApiError.badRequest("courseId: unknown course", [{ field: "courseId", message: "Unknown course" }]);
    // A course decides its own department, so a mismatched departmentId is refused rather
    // than silently corrected.
    if (departmentId && departmentId !== found.department.id) {
      throw ApiError.badRequest("departmentId: does not match the course", [
        { field: "departmentId", message: "This course is in a different department" },
      ]);
    }
    return { department: found.department, course: found.course };
  }

  const node = catalogue.departmentById.get(departmentId!);
  if (!node) {
    throw ApiError.badRequest("departmentId: unknown department", [
      { field: "departmentId", message: "Unknown department" },
    ]);
  }
  return { department: { id: node.id, name: node.name, shortName: node.shortName }, course: null };
}

/**
 * Step one of an upload: a resumable session the app sends the PDF straight to. Nothing is
 * written down here - an abandoned session simply expires.
 */
export async function startUpload(input: { fileName: string; sizeBytes?: number }): Promise<{ uploadUrl: string }> {
  requireEnabled();
  return drive.createUploadSession(input);
}

/**
 * Step two: the app says which file it uploaded. What Drive actually holds is checked before
 * anything is stored - the right folder, a PDF, within the size limit - so a member cannot
 * attach somebody else's file id to a note.
 */
export async function createUpload(input: CreateUploadInput, uploader: Uploader): Promise<UploadRow> {
  requireEnabled();

  const file = await drive.describe(input.driveFileId);
  if (!file) throw ApiError.badRequest("That upload did not arrive. Try again.");

  const reject = async (message: string): Promise<never> => {
    // Nothing is going to reference this file, so it must not sit in the folder for ever.
    await drive.remove(file.id);
    throw ApiError.badRequest(message);
  };

  if (file.mimeType !== drive.UPLOAD_MIME_TYPE) await reject("Only PDF files can be uploaded.");
  if (file.size <= 0) await reject("That file is empty.");
  if (file.size > env.LIBRARY_UPLOAD_MAX_BYTES) {
    await reject(`That PDF is too large. The limit is ${Math.floor(env.LIBRARY_UPLOAD_MAX_BYTES / (1024 * 1024))} MB.`);
  }

  const { department, course } = await resolveAcademics(input.departmentId, input.courseId);
  const semester = input.semester ?? null;
  if (semester !== null && (semester < MIN_SEMESTER || semester > MAX_SEMESTER)) {
    throw ApiError.badRequest("semester: must be between 1 and 8", [
      { field: "semester", message: `Must be between ${MIN_SEMESTER} and ${MAX_SEMESTER}` },
    ]);
  }

  await drive.shareWithLink(file.id);

  const row: UploadRow = {
    _id: new ObjectId(),
    kind: input.kind,
    title: input.title,
    description: input.description?.trim() || null,
    subject: input.subject?.trim() || null,
    semester,
    department,
    course,
    drive: { fileId: file.id, name: file.name, size: file.size },
    uploader: { id: uploader.id, fullName: uploader.fullName },
    verifiedBy: [],
    downloads: 0,
    createdAt: new Date(),
    removedAt: null,
  };

  const collection = await uploadsCollection<UploadRow>();
  await collection.insertOne(row);
  logger.info("A member uploaded a library document", { id: String(row._id), kind: row.kind });
  return row;
}

/** Every upload still standing, for the library listing to merge with Exclutch's. */
export async function listUploads(options: { kind: LibraryKind; q: string | null; limit: number }): Promise<UploadRow[]> {
  if (!env.libraryUploadsEnabled) return [];

  const filter: Filter<UploadRow> = { kind: options.kind, removedAt: null };
  if (options.q) {
    const term = { $regex: options.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    filter.$or = [{ title: term }, { description: term }, { subject: term }];
  }

  const collection = await uploadsCollection<UploadRow>();
  return collection.find(filter, { sort: { createdAt: -1 }, limit: options.limit }).toArray();
}

/**
 * Everything one member has shared, newest first, for "Your uploads" on their own profile.
 *
 * Not a filter on listUploads(): that one is the shelf, which is per-kind, merged with the
 * archive and paged by the listing. This is the whole of one person's own contribution across
 * both kinds, which is a different question with a different answer.
 */
export async function listUploadsBy(uploaderId: string, limit = 100): Promise<UploadRow[]> {
  if (!env.libraryUploadsEnabled) return [];

  const collection = await uploadsCollection<UploadRow>();
  return collection
    .find({ "uploader.id": uploaderId, removedAt: null } as Filter<UploadRow>, {
      sort: { createdAt: -1 },
      limit,
    })
    .toArray();
}

export async function findUpload(id: string): Promise<UploadRow | null> {
  requireEnabled();
  if (!ObjectId.isValid(id)) return null;
  const collection = await uploadsCollection<UploadRow>();
  return collection.findOne({ _id: new ObjectId(id), removedAt: null });
}

/**
 * One member vouching for another's upload. The uploader is refused - the whole point is that
 * somebody else looked at it - and vouching twice changes nothing.
 */
export async function verifyUpload(id: string, viewerId: string): Promise<UploadRow> {
  requireEnabled();

  const row = await findUpload(id);
  if (!row) throw ApiError.notFound("That upload no longer exists");
  if (row.uploader.id === viewerId) throw ApiError.forbidden("You cannot verify your own upload");

  const collection = await uploadsCollection<UploadRow>();
  const updated = await collection.findOneAndUpdate(
    { _id: row._id, removedAt: null },
    { $addToSet: { verifiedBy: viewerId } },
    { returnDocument: "after" },
  );

  if (!updated) throw ApiError.notFound("That upload no longer exists");
  return updated;
}

/** The uploader taking their own document down, or an admin removing it. The PDF goes too. */
export async function removeUpload(id: string, viewer: Uploader): Promise<void> {
  requireEnabled();

  const row = await findUpload(id);
  if (!row) throw ApiError.notFound("That upload no longer exists");
  if (row.uploader.id !== viewer.id && !viewer.isAdmin) {
    throw ApiError.forbidden("Only the person who uploaded this can remove it");
  }

  const collection = await uploadsCollection<UploadRow>();
  await collection.updateOne({ _id: row._id }, { $set: { removedAt: new Date() } });
  await drive.remove(row.drive.fileId);
  // Nothing should go on averaging stars for a document that is gone.
  await forgetRatings("upload", id);
}

/** Bumped when someone opens the file, so the shelves can show what is actually being used. */
export async function countDownload(id: string): Promise<void> {
  if (!env.libraryUploadsEnabled || !ObjectId.isValid(id)) return;
  const collection = await uploadsCollection<UploadRow>();
  await collection.updateOne({ _id: new ObjectId(id), removedAt: null }, { $inc: { downloads: 1 } });
}
