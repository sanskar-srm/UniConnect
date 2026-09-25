-- Profile setup: date of birth, gender, branch, Cloudinary photo id, completion marker.
--
-- Apply with:  node scripts/apply-sql.cjs prisma/migrations/20260923000000_profile/migration.sql --whole
-- (--whole runs the file as one implicit transaction: all of it applies, or none of it.)
--
-- Purely additive. Every new column is nullable, so existing accounts keep all their data;
-- they simply have profileCompletedAt = NULL and are asked to finish setup on next launch.

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "avatarPublicId" TEXT,
ADD COLUMN     "branch" TEXT,
ADD COLUMN     "dateOfBirth" DATE,
ADD COLUMN     "gender" "Gender",
ADD COLUMN     "profileCompletedAt" TIMESTAMPTZ(6);

-- ---------------------------------------------------------------------------------------
-- Integrity rules that bind every role, including the API's BYPASSRLS role.
-- ---------------------------------------------------------------------------------------

-- The Faculty badge is derived from role = 'FACULTY', so that role must only ever exist on
-- an account whose email domain verified it as faculty. PENDING_OTP is allowed because the
-- account row is created (with its domain-derived role) before the code is redeemed, and a
-- PENDING_OTP account can never hold a session. No code path can hand out the badge alone.
ALTER TABLE "users" ADD CONSTRAINT "users_faculty_role_verified_check" CHECK (
  "role" <> 'FACULTY' OR "verificationStatus" IN ('VERIFIED_FACULTY', 'PENDING_OTP')
);

-- The upper bound (no future dates, minimum age) is enforced by the API: a CHECK cannot
-- reference current_date and stay deterministic.
ALTER TABLE "users" ADD CONSTRAINT "users_date_of_birth_check" CHECK (
  "dateOfBirth" IS NULL OR "dateOfBirth" >= DATE '1900-01-01'
);

ALTER TABLE "users" ADD CONSTRAINT "users_branch_check" CHECK (
  "branch" IS NULL OR char_length(btrim("branch")) BETWEEN 2 AND 80
);

ALTER TABLE "users" ADD CONSTRAINT "users_full_name_check" CHECK (
  char_length(btrim("fullName")) BETWEEN 2 AND 120
);

-- Our hosted photos are always addressed by public_id; a public_id without a URL is corrupt.
ALTER TABLE "users" ADD CONSTRAINT "users_avatar_public_id_check" CHECK (
  "avatarPublicId" IS NULL OR "avatarUrl" IS NOT NULL
);
