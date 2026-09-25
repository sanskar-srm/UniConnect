import { Router } from "express";
import { currentUser, requireAuth } from "../middleware/auth";
import { photoUploadLimiter, profileWriteLimiter } from "../middleware/rateLimit";
import { validate, validatedBody } from "../middleware/validate";
import { saveProfileSchema, type SaveProfileBody } from "../schemas/profile.schema";
import { createPhotoUploadTicket, saveProfile } from "../services/profile.service";

/**
 * The caller's own profile. Every route is "me": there is no path or body parameter that
 * names a user, so one account can never write another's profile.
 */
export const profileRouter: Router = Router();

profileRouter.use(requireAuth);

/** A short-lived signed ticket for uploading one photo straight to Cloudinary. */
profileRouter.post("/photo-upload", photoUploadLimiter, (req, res) => {
  const ticket = createPhotoUploadTicket(currentUser(req).id);
  res.status(200).json({ data: ticket });
});

/** First save completes profile setup; later saves are Edit Profile. */
profileRouter.put("/profile", profileWriteLimiter, validate({ body: saveProfileSchema }), async (req, res) => {
  const body = validatedBody<SaveProfileBody>(req);
  const user = await saveProfile(currentUser(req), body);
  res.status(200).json({ data: { user } });
});
