import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(5)
  .max(254)
  .refine((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "Must be a valid email address");

export const requestOtpSchema = z.object({
  email: emailSchema,
  fullName: z.string().trim().min(2).max(120).optional(),
  departmentId: z.uuid().optional(),
  graduationYear: z.coerce.number().int().min(1950).max(2100).optional(),
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  code: z
    .string()
    .trim()
    .regex(/^\d{4,8}$/, "Code must be 4-8 digits"),
});

export const googleLoginSchema = z.object({
  idToken: z.string().min(20, "idToken is required"),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20, "refreshToken is required"),
});

export type RequestOtpBody = z.infer<typeof requestOtpSchema>;
export type VerifyOtpBody = z.infer<typeof verifyOtpSchema>;
export type GoogleLoginBody = z.infer<typeof googleLoginSchema>;
export type RefreshBody = z.infer<typeof refreshSchema>;
