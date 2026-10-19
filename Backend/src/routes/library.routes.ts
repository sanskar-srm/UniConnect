import { Router } from "express";
import { isAdminEmail } from "../config/admin";
import { env } from "../config/env";
import { academicCatalogue } from "../lib/academics";
import { currentUser, requireAuth, requireVerified } from "../middleware/auth";
import { validate, validatedBody, validatedParams, validatedQuery } from "../middleware/validate";
import {
  createUploadSchema,
  libraryDocumentParamSchema,
  libraryQuerySchema,
  rateDocumentSchema,
  uploadIdParamSchema,
  uploadTicketSchema,
  type CreateUploadInput,
  type LibraryDocumentParam,
  type LibraryQueryInput,
  type RateDocumentInput,
  type UploadIdParam,
  type UploadTicketInput,
} from "../schemas/library.schema";
import { ApiError } from "../lib/errors";
import { findLibraryDocument, listLibraryDocuments, listMyUploads } from "../services/library.service";
import { rate } from "../services/libraryRating.service";
import {
  countDownload,
  createUpload,
  removeUpload,
  startUpload,
  verifyUpload,
} from "../services/libraryUpload.service";

/**
 * UniLearn's library: Notes and PYQs, from the read-only Exclutch archive and from members'
 * own uploads (see `library.service.ts`). Signed in only - it is study material for members,
 * and the viewer decides what `isMine` and `canVerify` say.
 *
 * Uploading additionally needs a **verified** university address, like posting does, and the
 * PDF never passes through this API: the app asks for a Drive session and sends the bytes
 * straight to Google (`drive.service.ts`).
 */
export const libraryRouter: Router = Router();

libraryRouter.use(requireAuth);

libraryRouter.get("/", validate({ query: libraryQuerySchema }), async (req, res) => {
  const query = validatedQuery<LibraryQueryInput>(req);
  const viewer = currentUser(req);

  const result = await listLibraryDocuments({
    kind: query.kind,
    semester: query.semester ?? null,
    department: query.department ?? null,
    course: query.course ?? null,
    q: query.q ?? null,
    limit: query.limit,
    cursor: query.cursor ?? null,
    viewerId: viewer.id,
    viewerIsAdmin: isAdminEmail(viewer.email),
  });

  res.status(200).json({
    data: result.data,
    pagination: result.pagination,
    // Facet counts: each filter's own counts leave that filter out and apply the others, so
    // "Sem 3: 4" means four under the department you are already in. They include how many
    // documents name no semester, department or course at all - the archive has no such
    // fields, so those numbers are real rather than a rounding of them away.
    counts: result.counts,
  });
});

/** What the filter sheet offers, and whether this server can take an upload at all. */
libraryRouter.get("/meta", async (_req, res) => {
  const catalogue = await academicCatalogue();

  res.status(200).json({
    data: {
      departments: catalogue.departments.map((department) => ({
        id: department.id,
        name: department.name,
        shortName: department.shortName,
        courses: department.courses,
      })),
      uploadsEnabled: env.driveUploadsEnabled,
      maxUploadBytes: env.LIBRARY_UPLOAD_MAX_BYTES,
      /**
       * Where a shared document link points. The server knows its own public origin and the
       * app does not, so Share asks for it here rather than keeping a second copy of it in
       * the app's own config. Null when PUBLIC_BASE_URL is unset, and the app then shares a
       * `uniconnect://` link instead - see `share.routes.ts`.
       */
      shareBaseUrl: env.shareLinksEnabled ? `${env.PUBLIC_BASE_URL}/l` : null,
    },
  });
});

/**
 * One document, by the pair a shared link carries. This is what a tapped share link resolves
 * to: the app opens the detail sheet on whatever comes back, and says the document is gone
 * when nothing does.
 */
libraryRouter.get(
  "/documents/:source/:id",
  validate({ params: libraryDocumentParamSchema }),
  async (req, res) => {
    const { source, id } = validatedParams<LibraryDocumentParam>(req);
    const viewer = currentUser(req);

    const document = await findLibraryDocument(source, id, viewer.id, isAdminEmail(viewer.email));
    if (!document) throw ApiError.notFound("That document is no longer in the library");

    res.status(200).json({ data: document });
  },
);

/**
 * Rating a document 1-5. Idempotent by design: rating again replaces this member's own star
 * rather than adding another, so changing your mind corrects the average.
 */
libraryRouter.put(
  "/documents/:source/:id/rating",
  validate({ params: libraryDocumentParamSchema, body: rateDocumentSchema }),
  async (req, res) => {
    const { source, id } = validatedParams<LibraryDocumentParam>(req);
    const { stars } = validatedBody<RateDocumentInput>(req);
    const viewer = currentUser(req);

    // The document is read first so a rating cannot be attached to an id that is not in the
    // library at all, and so the uploader of an upload is known before the rule is applied.
    const document = await findLibraryDocument(source, id, viewer.id);
    if (!document) throw ApiError.notFound("That document is no longer in the library");

    const rating = await rate({
      source,
      documentId: document.id,
      viewerId: viewer.id,
      stars,
      uploaderId: document.uploader?.id ?? null,
    });

    res.status(200).json({ data: rating });
  },
);

// ------------------------------------------------------------------ uploading

/**
 * What this member has shared, both kinds together - "Your uploads" on the profile screen.
 *
 * Declared before "/uploads/:id" would ever be reached for it, and it is "mine" rather than a
 * user id on purpose: there is no route anywhere in this API for reading somebody else's
 * uploads as a list, the same way there is none for reading anybody's connections.
 */
libraryRouter.get("/uploads/mine", async (req, res) => {
  const viewer = currentUser(req);
  const documents = await listMyUploads(viewer.id, isAdminEmail(viewer.email));
  res.status(200).json({ data: documents });
});

libraryRouter.post(
  "/uploads/ticket",
  requireVerified,
  validate({ body: uploadTicketSchema }),
  async (req, res) => {
    const body = validatedBody<UploadTicketInput>(req);
    const session = await startUpload({ fileName: body.fileName, sizeBytes: body.sizeBytes });
    res.status(201).json({ data: session });
  },
);

libraryRouter.post("/uploads", requireVerified, validate({ body: createUploadSchema }), async (req, res) => {
  const body = validatedBody<CreateUploadInput>(req);
  const viewer = currentUser(req);

  const row = await createUpload(
    {
      driveFileId: body.driveFileId,
      kind: body.kind,
      title: body.title,
      description: body.description ?? null,
      subject: body.subject ?? null,
      semester: body.semester ?? null,
      departmentId: body.departmentId ?? null,
      courseId: body.courseId ?? null,
    },
    { id: viewer.id, fullName: viewer.fullName ?? "A member", isAdmin: isAdminEmail(viewer.email) },
  );

  res.status(201).json({ data: { id: String(row._id) } });
});

/** One member vouching for another's upload. The uploader is refused by the service. */
libraryRouter.post("/uploads/:id/verify", validate({ params: uploadIdParamSchema }), async (req, res) => {
  const { id } = validatedParams<UploadIdParam>(req);
  const viewer = currentUser(req);

  const row = await verifyUpload(id, viewer.id);
  res.status(200).json({
    data: { id: String(row._id), verifications: row.verifiedBy.length, verified: row.verifiedBy.length > 0 },
  });
});

/** Counted when the file is opened, so the shelves can show what is actually being used. */
libraryRouter.post("/uploads/:id/downloads", validate({ params: uploadIdParamSchema }), async (req, res) => {
  const { id } = validatedParams<UploadIdParam>(req);
  await countDownload(id);
  res.status(204).send();
});

libraryRouter.delete("/uploads/:id", validate({ params: uploadIdParamSchema }), async (req, res) => {
  const { id } = validatedParams<UploadIdParam>(req);
  const viewer = currentUser(req);

  await removeUpload(id, { id: viewer.id, fullName: viewer.fullName ?? "", isAdmin: isAdminEmail(viewer.email) });
  res.status(204).send();
});
