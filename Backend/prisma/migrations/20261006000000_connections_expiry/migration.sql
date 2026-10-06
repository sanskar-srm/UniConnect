-- Connections, post expiry / automatic removal, connection + like notifications, bio limit,
-- and removal of users.graduationYear (6 Oct 2026). Generated with `prisma migrate diff`,
-- then extended by hand with the CHECKs, the participants trigger, the backfill and RLS.
-- Additive except for the graduationYear drop (the column held no data in the dev database).
-- New enum values are never *used* in this file: PostgreSQL refuses an enum value added in the
-- same transaction.
-- Rollback: rollback.sql in this folder.

-- CreateEnum
CREATE TYPE "ConnectionStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'CONNECTION_REQUEST';
ALTER TYPE "NotificationType" ADD VALUE 'CONNECTION_ACCEPTED';
ALTER TYPE "NotificationType" ADD VALUE 'POST_LIKED';
ALTER TYPE "NotificationType" ADD VALUE 'TEAM_FULL';
ALTER TYPE "NotificationType" ADD VALUE 'POST_EXPIRING';
ALTER TYPE "NotificationType" ADD VALUE 'POST_EXPIRED';

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "connectionId" UUID,
ALTER COLUMN "postId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "posts" ADD COLUMN     "autoDeleteAt" TIMESTAMPTZ(6),
ADD COLUMN     "autoDeleteWarnAt" TIMESTAMPTZ(6),
ADD COLUMN     "autoDeleteWarnedAt" TIMESTAMPTZ(6),
ADD COLUMN     "autoDeletedAt" TIMESTAMPTZ(6),
ADD COLUMN     "expiresAt" TIMESTAMPTZ(6),
ADD COLUMN     "fullAt" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "users" DROP COLUMN "graduationYear";

-- CreateTable
CREATE TABLE "connections" (
    "id" UUID NOT NULL,
    "requesterId" UUID NOT NULL,
    "receiverId" UUID NOT NULL,
    "pairKey" TEXT NOT NULL,
    "status" "ConnectionStatus" NOT NULL DEFAULT 'PENDING',
    "respondedAt" TIMESTAMPTZ(6),
    "cooldownUntil" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "connections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "connections_pairKey_key" ON "connections"("pairKey");

-- CreateIndex
CREATE INDEX "connections_requesterId_status_idx" ON "connections"("requesterId", "status");

-- CreateIndex
CREATE INDEX "connections_receiverId_status_createdAt_idx" ON "connections"("receiverId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "notifications_connectionId_idx" ON "notifications"("connectionId");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_recipientId_type_connectionId_key" ON "notifications"("recipientId", "type", "connectionId");

-- CreateIndex
CREATE INDEX "posts_isDeleted_autoDeleteAt_idx" ON "posts"("isDeleted", "autoDeleteAt");

-- CreateIndex
CREATE INDEX "posts_isDeleted_autoDeleteWarnAt_idx" ON "posts"("isDeleted", "autoDeleteWarnAt");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connections" ADD CONSTRAINT "connections_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connections" ADD CONSTRAINT "connections_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ------------------------------------------------------------------------ hand-written

-- Connections: never to yourself; the pair key is the canonical sorted pair (so A->B and B->A
-- collide on the unique index); a cooldown exists only on a rejected row.
ALTER TABLE "connections" ADD CONSTRAINT "connections_not_self_check"
  CHECK ("requesterId" <> "receiverId");
ALTER TABLE "connections" ADD CONSTRAINT "connections_pair_key_check"
  CHECK ("pairKey" = LEAST("requesterId", "receiverId")::text || ':' || GREATEST("requesterId", "receiverId")::text);
ALTER TABLE "connections" ADD CONSTRAINT "connections_cooldown_check"
  CHECK ("cooldownUntil" IS NULL OR "status" = 'REJECTED');

-- A notification is about a post or a connection (or both).
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_subject_check"
  CHECK ("postId" IS NOT NULL OR "connectionId" IS NOT NULL);

-- Only polls and quizzes close at a time of their author's choosing.
ALTER TABLE "posts" ADD CONSTRAINT "posts_expires_at_check"
  CHECK ("expiresAt" IS NULL OR "type"::text IN ('POLL', 'QUIZ'));
-- A removal warning is always before the removal itself.
ALTER TABLE "posts" ADD CONSTRAINT "posts_auto_delete_check"
  CHECK ("autoDeleteWarnAt" IS NULL OR ("autoDeleteAt" IS NOT NULL AND "autoDeleteWarnAt" <= "autoDeleteAt"));

-- Bio: optional, at most 200 characters (the API trims and validates first).
ALTER TABLE "users" ADD CONSTRAINT "users_bio_check"
  CHECK ("bio" IS NULL OR char_length("bio") <= 200);

-- participantCount follows post_participants exactly. A team / hackathon post closes itself when
-- its last place is taken, and from then on is removed automatically one hour later (warning
-- after 50 minutes) unless a member leaves: leaving a full team reopens it and cancels the
-- removal. Keep these intervals in step with TEAM_FULL_DELETE_AFTER_MS / EXPIRY_WARNING_LEAD_MS
-- in src/config/expiry.ts.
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
           END,
           "fullAt" = CASE
             WHEN "type"::text IN ('TEAM', 'HACKATHON') AND "spotsTotal" IS NOT NULL
                  AND "participantCount" + 1 >= "spotsTotal" AND "fullAt" IS NULL THEN now()
             ELSE "fullAt"
           END,
           "autoDeleteAt" = CASE
             WHEN "type"::text IN ('TEAM', 'HACKATHON') AND "spotsTotal" IS NOT NULL
                  AND "participantCount" + 1 >= "spotsTotal" AND "fullAt" IS NULL THEN now() + interval '1 hour'
             ELSE "autoDeleteAt"
           END,
           "autoDeleteWarnAt" = CASE
             WHEN "type"::text IN ('TEAM', 'HACKATHON') AND "spotsTotal" IS NOT NULL
                  AND "participantCount" + 1 >= "spotsTotal" AND "fullAt" IS NULL THEN now() + interval '50 minutes'
             ELSE "autoDeleteWarnAt"
           END,
           "autoDeleteWarnedAt" = CASE
             WHEN "type"::text IN ('TEAM', 'HACKATHON') AND "spotsTotal" IS NOT NULL
                  AND "participantCount" + 1 >= "spotsTotal" AND "fullAt" IS NULL THEN NULL
             ELSE "autoDeleteWarnedAt"
           END
     WHERE "id" = NEW."postId";
  ELSE
    UPDATE "posts"
       SET "participantCount" = GREATEST("participantCount" - 1, 0),
           -- A full team that loses a member is no longer full: reopen it and cancel the removal.
           "status" = CASE
             WHEN "type"::text IN ('TEAM', 'HACKATHON') AND "fullAt" IS NOT NULL AND NOT "isDeleted" THEN 'OPEN'::"PostStatus"
             ELSE "status"
           END,
           "autoDeleteAt" = CASE
             WHEN "type"::text IN ('TEAM', 'HACKATHON') AND "fullAt" IS NOT NULL AND NOT "isDeleted" THEN NULL
             ELSE "autoDeleteAt"
           END,
           "autoDeleteWarnAt" = CASE
             WHEN "type"::text IN ('TEAM', 'HACKATHON') AND "fullAt" IS NOT NULL AND NOT "isDeleted" THEN NULL
             ELSE "autoDeleteWarnAt"
           END,
           "autoDeleteWarnedAt" = CASE
             WHEN "type"::text IN ('TEAM', 'HACKATHON') AND "fullAt" IS NOT NULL AND NOT "isDeleted" THEN NULL
             ELSE "autoDeleteWarnedAt"
           END,
           "fullAt" = CASE
             WHEN "type"::text IN ('TEAM', 'HACKATHON') AND NOT "isDeleted" THEN NULL
             ELSE "fullAt"
           END
     WHERE "id" = OLD."postId";
  END IF;
  RETURN NULL;
END
$$;

-- Backfill: meetups that have not ended yet get their removal schedule (30 minutes after the
-- start, warning at the start). Meetups already over, and teams already full, are left alone -
-- existing content is not removed by surprise when this migration lands.
UPDATE "posts"
   SET "autoDeleteAt" = "eventAt" + interval '30 minutes',
       "autoDeleteWarnAt" = "eventAt"
 WHERE "type"::text = 'MEETUP'
   AND "eventAt" IS NOT NULL
   AND NOT "isDeleted"
   AND "eventAt" + interval '30 minutes' > now();

-- RLS: deny-by-default like every other table (the API role bypasses it; Express is the boundary).
ALTER TABLE "connections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "connections" FORCE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "connections" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON "connections" FROM authenticated;
  END IF;
END
$$;
