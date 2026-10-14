import { Router } from "express";
import { currentUser, requestContext, requireAuth } from "../middleware/auth";
import { consentLimiter, deletionRequestLimiter, preferencesLimiter, pushTestLimiter } from "../middleware/rateLimit";
import { validate, validatedBody } from "../middleware/validate";
import type { ConsentBody } from "../schemas/auth.schema";
import {
  consentSchema,
  deletionCreateSchema,
  preferencesSchema,
  pushTokenRemoveSchema,
  pushTokenSchema,
  type DeletionCreateBody,
  type PreferencesBody,
  type PushTokenBody,
  type PushTokenRemoveBody,
} from "../schemas/privacy.schema";
import { getCurrentUser } from "../services/auth.service";
import { listConsents, recordConsent } from "../services/consent.service";
import {
  cancelDeletionRequest,
  createDeletionRequest,
  getOwnDeletionRequest,
  sendDeletionCode,
} from "../services/deletion.service";
import {
  getPreferences,
  registerPushToken,
  removePushToken,
  sendTestPush,
  updatePreferences,
} from "../services/push.service";
import { ConsentSource } from "../generated/prisma/enums";

/**
 * The caller's own consent, deletion request, push devices and notification preferences.
 * Like the profile routes, every path is "me": nothing names another user, so one account can
 * only ever read or change its own.
 */
export const privacyRouter: Router = Router();

privacyRouter.use(requireAuth);

// ------------------------------------------------------------------------------- consent
privacyRouter.get("/consent", async (req, res) => {
  const user = await getCurrentUser(currentUser(req).id);
  res.status(200).json({ data: { consent: user.consent, history: await listConsents(user.id) } });
});

/** The consent screen (existing accounts, or after the documents change). Returns the user. */
privacyRouter.post("/consent", consentLimiter, validate({ body: consentSchema }), async (req, res) => {
  const me = currentUser(req);
  await recordConsent(me.id, validatedBody<ConsentBody>(req), ConsentSource.REPROMPT, requestContext(req));
  res.status(200).json({ data: { user: await getCurrentUser(me.id) } });
});

// ---------------------------------------------------------------------- deletion request
privacyRouter.get("/deletion-request", async (req, res) => {
  res.status(200).json({ data: { request: await getOwnDeletionRequest(currentUser(req).id) } });
});

/** Re-authentication: emails a code to the account's own address. */
privacyRouter.post("/deletion-request/code", deletionRequestLimiter, async (req, res) => {
  res.status(200).json({ data: await sendDeletionCode(currentUser(req)) });
});

privacyRouter.post(
  "/deletion-request",
  deletionRequestLimiter,
  validate({ body: deletionCreateSchema }),
  async (req, res) => {
    const request = await createDeletionRequest(currentUser(req), validatedBody<DeletionCreateBody>(req));
    res.status(201).json({ data: { request } });
  },
);

/** Cancel while PENDING. The row stays (status CANCELLED) as a record. */
privacyRouter.delete("/deletion-request", deletionRequestLimiter, async (req, res) => {
  res.status(200).json({ data: { request: await cancelDeletionRequest(currentUser(req).id) } });
});

// ----------------------------------------------------------------- push + preferences
/**
 * Idempotent: the same token for the same account is a no-op (no write). `notificationsEnabled`
 * lets the app's master switch turn notifications on and register the device in one request.
 */
privacyRouter.put("/push-tokens", validate({ body: pushTokenSchema }), async (req, res) => {
  const result = await registerPushToken(currentUser(req).id, validatedBody<PushTokenBody>(req));
  res.status(200).json({ data: { success: true, ...result } });
});

/** Called by the app before it signs out, so the device stops receiving this account's pushes. */
privacyRouter.delete("/push-tokens", validate({ body: pushTokenRemoveSchema }), async (req, res) => {
  await removePushToken(currentUser(req).id, validatedBody<PushTokenRemoveBody>(req).token);
  res.status(200).json({ data: { success: true } });
});

privacyRouter.get("/notification-preferences", async (req, res) => {
  res.status(200).json({ data: { preferences: await getPreferences(currentUser(req).id) } });
});

privacyRouter.put(
  "/notification-preferences",
  preferencesLimiter,
  validate({ body: preferencesSchema }),
  async (req, res) => {
    const preferences = await updatePreferences(currentUser(req).id, validatedBody<PreferencesBody>(req));
    res.status(200).json({ data: { preferences } });
  },
);

privacyRouter.post("/push/test", pushTestLimiter, async (req, res) => {
  res.status(200).json({ data: await sendTestPush(currentUser(req).id) });
});
