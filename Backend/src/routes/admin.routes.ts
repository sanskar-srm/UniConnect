import { Router, type NextFunction, type Request, type Response } from "express";
import { isAdminEmail } from "../config/admin";
import { ApiError } from "../lib/errors";
import { currentUser, requireAuth } from "../middleware/auth";
import { validate, validatedBody, validatedParams, validatedQuery } from "../middleware/validate";
import {
  adminDeletionActionSchema,
  adminDeletionListSchema,
  deletionActionParamSchema,
  idParamSchema,
  type AdminDeletionActionBody,
  type AdminDeletionListQuery,
} from "../schemas/privacy.schema";
import {
  getDeletionRequestForAdmin,
  listDeletionRequests,
  processDeletionRequest,
  type DeletionAction,
} from "../services/deletion.service";

/**
 * Admin API for the (future) admin dashboard. Admins are the hardcoded addresses in
 * config/admin.ts; everyone else gets 404, so the routes do not reveal themselves.
 *
 *   GET  /admin/deletion-requests?status=PENDING&limit=50&cursor=<id>   oldest first
 *   GET  /admin/deletion-requests/:id
 *   POST /admin/deletion-requests/:id/approve | reject | complete       { notes? } (reject: required)
 */
export const adminRouter: Router = Router();

function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!isAdminEmail(currentUser(req).email)) {
    next(ApiError.notFound());
    return;
  }
  next();
}

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get("/deletion-requests", validate({ query: adminDeletionListSchema }), async (req, res) => {
  res.status(200).json(await listDeletionRequests(validatedQuery<AdminDeletionListQuery>(req)));
});

adminRouter.get("/deletion-requests/:id", validate({ params: idParamSchema }), async (req, res) => {
  const { id } = validatedParams<{ id: string }>(req);
  res.status(200).json({ data: await getDeletionRequestForAdmin(id) });
});

adminRouter.post(
  "/deletion-requests/:id/:action",
  validate({ params: deletionActionParamSchema, body: adminDeletionActionSchema }),
  async (req, res) => {
    const { id, action } = validatedParams<{ id: string; action: DeletionAction }>(req);
    const { notes } = validatedBody<AdminDeletionActionBody>(req);
    res.status(200).json({ data: await processDeletionRequest(id, action, currentUser(req), notes) });
  },
);
