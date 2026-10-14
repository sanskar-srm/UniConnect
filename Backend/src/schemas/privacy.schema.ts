import { z } from "zod";
import { DeletionRequestStatus, PushPlatform } from "../generated/prisma/enums";
import { consentSchema } from "./auth.schema";

export { consentSchema };

export const deletionCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{4,8}$/, "Code must be 4-8 digits"),
  reason: z.string().trim().max(500, "Keep the reason under 500 characters").optional(),
});

export const pushTokenSchema = z.object({
  token: z.string().trim().min(10).max(255),
  platform: z.enum([PushPlatform.IOS, PushPlatform.ANDROID]),
  appVersion: z.string().trim().max(40).optional(),
  /** The token this device had before a rotation: removed in the same request. */
  previousToken: z.string().trim().min(10).max(255).optional(),
  /** Master switch: sets every notification category on / off together with the registration. */
  notificationsEnabled: z.boolean().optional(),
});

export const pushTokenRemoveSchema = z.object({
  token: z.string().trim().min(10).max(255),
});

export const preferencesSchema = z
  .object({
    messages: z.boolean(),
    announcements: z.boolean(),
    connections: z.boolean(),
    likes: z.boolean(),
    comments: z.boolean(),
    teams: z.boolean(),
    postReminders: z.boolean(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Send at least one preference");

export const adminDeletionListSchema = z.object({
  status: z
    .enum(Object.values(DeletionRequestStatus) as [DeletionRequestStatus, ...DeletionRequestStatus[]])
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.uuid().optional(),
});

export const adminDeletionActionSchema = z
  .object({
    notes: z.string().trim().max(1000).optional(),
  })
  .default({});

export const idParamSchema = z.object({ id: z.uuid() });

export const deletionActionParamSchema = z.object({
  id: z.uuid(),
  action: z.enum(["approve", "reject", "complete"]),
});

export type DeletionCreateBody = z.infer<typeof deletionCreateSchema>;
export type PushTokenBody = z.infer<typeof pushTokenSchema>;
export type PushTokenRemoveBody = z.infer<typeof pushTokenRemoveSchema>;
export type PreferencesBody = z.infer<typeof preferencesSchema>;
export type AdminDeletionListQuery = z.infer<typeof adminDeletionListSchema>;
export type AdminDeletionActionBody = z.infer<typeof adminDeletionActionSchema>;
