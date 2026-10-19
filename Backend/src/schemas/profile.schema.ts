import { z } from "zod";
import { MINIMUM_AGE_YEARS } from "../config/legal";
import { AvatarPreset, FacultyDesignation, Gender, NamePrefix } from "../generated/prisma/enums";

/** Bio length limit (also CHECK users_bio_check). */
export const BIO_MAX_LENGTH = 200;

/** Youngest age accepted on a profile: the service is 18+ (see config/legal.ts). */
export const MIN_PROFILE_AGE_YEARS = MINIMUM_AGE_YEARS;
export const EARLIEST_BIRTH_DATE = "1900-01-01";

function isRealCalendarDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function latestBirthDate(): string {
  const now = new Date();
  now.setUTCFullYear(now.getUTCFullYear() - MIN_PROFILE_AGE_YEARS);
  return now.toISOString().slice(0, 10);
}

export const dateOfBirthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the YYYY-MM-DD format")
  .refine(isRealCalendarDate, "Not a real date")
  .refine((value) => value >= EARLIEST_BIRTH_DATE, "Date of birth is too far in the past")
  .refine(
    (value) => value <= latestBirthDate(),
    `You must be at least ${MIN_PROFILE_AGE_YEARS} years old`,
  );

/**
 * Student registration, Faculty registration and Edit Profile share one body. Which fields
 * are required depends on the account's role, and the role comes from the database (set by
 * the email domain) - never from this body. `role` may be sent as a confirmation; a value
 * that disagrees is rejected (see profile.service.ts).
 *
 *   Student: fullName, dateOfBirth, departmentId, branchId (when the department has branches), gender
 *   Faculty: fullName, namePrefix, departmentId, designation, gender
 *   Both: an optional bio
 */
export const saveProfileSchema = z.object({
  role: z.enum(["STUDENT", "FACULTY"]).optional(),
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  /**
   * Required for students (checked in profile.service.ts against the account's role): omit to
   * keep the stored one, which must then exist. Optional for faculty; null clears it.
   */
  dateOfBirth: dateOfBirthSchema.nullable().optional(),
  /** Optional, up to 200 characters. Omit to leave unchanged; "" or null clears it. */
  bio: z
    .string()
    .trim()
    .max(BIO_MAX_LENGTH, `Keep your bio under ${BIO_MAX_LENGTH} characters`)
    .nullable()
    .optional(),
  departmentId: z.uuid().nullable().optional(),
  branchId: z.uuid().nullable().optional(),
  namePrefix: z.enum(Object.values(NamePrefix) as [NamePrefix, ...NamePrefix[]]).nullable().optional(),
  designation: z
    .enum(Object.values(FacultyDesignation) as [FacultyDesignation, ...FacultyDesignation[]])
    .nullable()
    .optional(),
  gender: z.enum(Object.values(Gender) as [Gender, ...Gender[]]),
  /** public_id returned by Cloudinary for a photo uploaded with a ticket from this API. */
  photoPublicId: z.string().trim().min(1).max(255).optional(),
  /**
   * One of the two built-in avatars, for a member who does not want to upload a photo. Omit
   * to leave the current picture alone; null clears the avatar back to initials. Sending it
   * together with photoPublicId is rejected (profile.service.ts) - a member has one picture.
   */
  avatarPreset: z
    .enum(Object.values(AvatarPreset) as [AvatarPreset, ...AvatarPreset[]])
    .nullable()
    .optional(),
});

export type SaveProfileBody = z.infer<typeof saveProfileSchema>;
