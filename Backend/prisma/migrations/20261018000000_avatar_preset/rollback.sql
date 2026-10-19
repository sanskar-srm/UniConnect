-- Rollback of 20261018000000_avatar_preset. Drops the built-in-avatar choice; members who
-- had picked one fall back to their initials. Nothing else referenced the column.
--
-- Note: the API's isProfileComplete stopped requiring a photo in the same change. Rolling
-- the column back does NOT restore that requirement - revert the API for that.

ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_avatar_choice_check";
ALTER TABLE "users" DROP COLUMN IF EXISTS "avatarPreset";
DROP TYPE IF EXISTS "AvatarPreset";
