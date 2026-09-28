-- Rollback for 20260929000000_sections. NOT applied automatically. To use it:
--   node scripts/apply-sql.cjs prisma/migrations/20260929000000_sections/rollback.sql --whole
--   delete the row for 20260929000000_sections from _prisma_migrations,
--   revert prisma/schema.prisma and run npm run prisma:generate.
--
-- Posts created since in a new type (IMAGE, MEETUP, CONFESSION, TEAM, HACKATHON) are DELETED
-- first, because the previous code cannot render them. Their Cloudinary images are not removed
-- by this script (list them first: SELECT "imagePublicId" FROM posts WHERE "imagePublicId" IS
-- NOT NULL). PostgreSQL cannot drop enum values, so the new PostType / NotificationType values
-- stay behind, unused - harmless.

DELETE FROM "notifications" WHERE "type"::text IN ('JOIN_REQUEST', 'JOIN_ACCEPTED');
DELETE FROM "posts" WHERE "type"::text IN ('IMAGE', 'MEETUP', 'CONFESSION', 'TEAM', 'HACKATHON');

DROP TABLE IF EXISTS "join_requests";
DROP TABLE IF EXISTS "post_participants";
DROP TRIGGER IF EXISTS "posts_section_rules" ON "posts";
DROP FUNCTION IF EXISTS posts_section_rules();
DROP FUNCTION IF EXISTS post_participants_rules();
DROP FUNCTION IF EXISTS post_participants_count();
DROP FUNCTION IF EXISTS join_requests_rules();

ALTER TABLE "posts"
  DROP CONSTRAINT IF EXISTS "posts_section_type_check",
  DROP CONSTRAINT IF EXISTS "posts_image_check",
  DROP CONSTRAINT IF EXISTS "posts_department_section_check",
  DROP CONSTRAINT IF EXISTS "posts_spots_check",
  DROP CONSTRAINT IF EXISTS "posts_participant_count_check",
  DROP CONSTRAINT IF EXISTS "posts_status_check",
  DROP COLUMN IF EXISTS "section",
  DROP COLUMN IF EXISTS "departmentId",
  DROP COLUMN IF EXISTS "status",
  DROP COLUMN IF EXISTS "details",
  DROP COLUMN IF EXISTS "eventAt",
  DROP COLUMN IF EXISTS "spotsTotal",
  DROP COLUMN IF EXISTS "participantCount",
  DROP COLUMN IF EXISTS "imageUrl",
  DROP COLUMN IF EXISTS "imagePublicId",
  DROP COLUMN IF EXISTS "imageWidth",
  DROP COLUMN IF EXISTS "imageHeight",
  DROP COLUMN IF EXISTS "imageAspect",
  DROP COLUMN IF EXISTS "imageFormat";

DROP TYPE IF EXISTS "PostSection";
DROP TYPE IF EXISTS "PostStatus";
DROP TYPE IF EXISTS "ImageAspect";
DROP TYPE IF EXISTS "JoinRequestStatus";
