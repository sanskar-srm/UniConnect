-- Undo 20261006000000_connections_expiry. Run only together with reverting the code (and
-- schema.prisma) that reads these objects, then delete the migration's _prisma_migrations row
-- and run `npm run prisma:generate`.
--   node scripts/apply-sql.cjs prisma/migrations/20261006000000_connections_expiry/rollback.sql --whole
--
-- Not reversible: graduation years (the column comes back empty - it held no data when dropped)
-- and the six NotificationType values (PostgreSQL cannot drop enum values; unused values are
-- harmless). Posts already removed by the expiry sweeper stay deleted.

-- Notifications that only make sense with the new features. The ones without a post must go
-- before postId can be NOT NULL again.
DELETE FROM "notifications"
 WHERE "postId" IS NULL
    OR "type"::text IN ('CONNECTION_REQUEST', 'CONNECTION_ACCEPTED', 'POST_LIKED', 'TEAM_FULL', 'POST_EXPIRING', 'POST_EXPIRED');
ALTER TABLE "notifications" DROP CONSTRAINT IF EXISTS "notifications_subject_check";
DROP INDEX IF EXISTS "notifications_recipientId_type_connectionId_key";
DROP INDEX IF EXISTS "notifications_connectionId_idx";
ALTER TABLE "notifications" DROP CONSTRAINT IF EXISTS "notifications_connectionId_fkey";
ALTER TABLE "notifications" DROP COLUMN IF EXISTS "connectionId";
ALTER TABLE "notifications" ALTER COLUMN "postId" SET NOT NULL;

DROP TABLE IF EXISTS "connections";
DROP TYPE IF EXISTS "ConnectionStatus";

ALTER TABLE "posts" DROP CONSTRAINT IF EXISTS "posts_expires_at_check";
ALTER TABLE "posts" DROP CONSTRAINT IF EXISTS "posts_auto_delete_check";
DROP INDEX IF EXISTS "posts_isDeleted_autoDeleteAt_idx";
DROP INDEX IF EXISTS "posts_isDeleted_autoDeleteWarnAt_idx";
ALTER TABLE "posts"
  DROP COLUMN IF EXISTS "autoDeleteAt",
  DROP COLUMN IF EXISTS "autoDeleteWarnAt",
  DROP COLUMN IF EXISTS "autoDeleteWarnedAt",
  DROP COLUMN IF EXISTS "autoDeletedAt",
  DROP COLUMN IF EXISTS "expiresAt",
  DROP COLUMN IF EXISTS "fullAt";

ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_bio_check";
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "graduationYear" INTEGER;

-- The participants trigger as it was in 20260929000000_sections.
CREATE OR REPLACE FUNCTION post_participants_count() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE "posts"
       SET "participantCount" = "participantCount" + 1,
           "status" = CASE
             WHEN "type"::text IN ('TEAM', 'HACKATHON') AND "spotsTotal" IS NOT NULL
                  AND "participantCount" + 1 >= "spotsTotal" THEN 'CLOSED'::"PostStatus"
             ELSE "status"
           END
     WHERE "id" = NEW."postId";
  ELSE
    UPDATE "posts" SET "participantCount" = GREATEST("participantCount" - 1, 0) WHERE "id" = OLD."postId";
  END IF;
  RETURN NULL;
END
$$;
