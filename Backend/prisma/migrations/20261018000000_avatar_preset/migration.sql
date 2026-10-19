-- Built-in avatars, and the profile photo no longer required (18 Oct 2026). Members asked
-- not to be forced to upload a picture at registration, so they may now pick one of two
-- built-in avatars instead - or neither, which leaves the initials that were always the
-- fallback. Purely additive; existing photos are untouched.
--
-- avatarPreset is NOT derived from users.gender: gender is private to the account
-- (serializeUser only), while the picture is on every post, comment and chat row.
--
-- Rollback: rollback.sql in this folder.

-- CreateEnum
CREATE TYPE "AvatarPreset" AS ENUM ('MALE', 'FEMALE');

-- AlterTable
ALTER TABLE "users" ADD COLUMN "avatarPreset" "AvatarPreset";

-- A photo and a built-in avatar are mutually exclusive, so "what is this member's picture?"
-- has exactly one answer. The API clears the other side on every write; this makes it a rule
-- regardless of role (see Progress.md, "Conventions to follow").
ALTER TABLE "users" ADD CONSTRAINT "users_avatar_choice_check"
  CHECK ("avatarPreset" IS NULL OR "avatarUrl" IS NULL);
