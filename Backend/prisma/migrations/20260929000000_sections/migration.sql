-- CreateEnum
CREATE TYPE "PostSection" AS ENUM ('UNILIFE', 'UNILEARN');

-- CreateEnum
CREATE TYPE "PostStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "ImageAspect" AS ENUM ('SQUARE', 'PORTRAIT');

-- CreateEnum
CREATE TYPE "JoinRequestStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'WITHDRAWN');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'JOIN_REQUEST';
ALTER TYPE "NotificationType" ADD VALUE 'JOIN_ACCEPTED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PostType" ADD VALUE 'IMAGE';
ALTER TYPE "PostType" ADD VALUE 'MEETUP';
ALTER TYPE "PostType" ADD VALUE 'CONFESSION';
ALTER TYPE "PostType" ADD VALUE 'TEAM';
ALTER TYPE "PostType" ADD VALUE 'HACKATHON';

-- AlterTable
ALTER TABLE "posts" ADD COLUMN     "departmentId" UUID,
ADD COLUMN     "details" JSONB,
ADD COLUMN     "eventAt" TIMESTAMPTZ(6),
ADD COLUMN     "imageAspect" "ImageAspect",
ADD COLUMN     "imageFormat" TEXT,
ADD COLUMN     "imageHeight" INTEGER,
ADD COLUMN     "imagePublicId" TEXT,
ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "imageWidth" INTEGER,
ADD COLUMN     "participantCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "section" "PostSection" NOT NULL DEFAULT 'UNILIFE',
ADD COLUMN     "spotsTotal" INTEGER,
ADD COLUMN     "status" "PostStatus" NOT NULL DEFAULT 'OPEN';

-- CreateTable
CREATE TABLE "post_participants" (
    "postId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "post_participants_pkey" PRIMARY KEY ("postId","userId")
);

-- CreateTable
CREATE TABLE "join_requests" (
    "id" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "applicantId" UUID NOT NULL,
    "message" TEXT NOT NULL,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "JoinRequestStatus" NOT NULL DEFAULT 'PENDING',
    "respondedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "join_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "post_participants_postId_createdAt_idx" ON "post_participants"("postId", "createdAt");

-- CreateIndex
CREATE INDEX "post_participants_userId_idx" ON "post_participants"("userId");

-- CreateIndex
CREATE INDEX "join_requests_postId_status_createdAt_idx" ON "join_requests"("postId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "join_requests_applicantId_idx" ON "join_requests"("applicantId");

-- CreateIndex
CREATE UNIQUE INDEX "join_requests_postId_applicantId_key" ON "join_requests"("postId", "applicantId");

-- CreateIndex
CREATE INDEX "posts_universityId_section_rankedAt_id_idx" ON "posts"("universityId", "section", "rankedAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "posts_universityId_section_departmentId_rankedAt_id_idx" ON "posts"("universityId", "section", "departmentId", "rankedAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "posts_departmentId_idx" ON "posts"("departmentId");

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_participants" ADD CONSTRAINT "post_participants_postId_fkey" FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_participants" ADD CONSTRAINT "post_participants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "join_requests" ADD CONSTRAINT "join_requests_postId_fkey" FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "join_requests" ADD CONSTRAINT "join_requests_applicantId_fkey" FOREIGN KEY ("applicantId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ===========================================================================================
-- Hand-written below: backfill, constraints, triggers, RLS.
--
-- PostgreSQL refuses to *use* an enum value added earlier in the same transaction, and this
-- file is applied as one transaction (--whole). So every rule that names a new PostType value
-- compares "type"::text instead of the enum.
-- ===========================================================================================

-- Backfill (idempotent). Polls and quizzes are academic -> UniLearn; everything else stays
-- on the column default, UniLife. A UniLearn post carries its author's department; an author
-- without one leaves it NULL, and such posts show under "All departments" only.
UPDATE "posts" SET "section" = 'UNILEARN'
 WHERE "type" IN ('POLL', 'QUIZ') AND "section" <> 'UNILEARN';

UPDATE "posts" p SET "departmentId" = u."departmentId"
  FROM "users" u
 WHERE u."id" = p."authorId" AND p."section" = 'UNILEARN' AND p."departmentId" IS NULL;

-- Which types live where. POST (plain text) is valid in both halves.
ALTER TABLE "posts" ADD CONSTRAINT "posts_section_type_check" CHECK (
  "type"::text = 'POST'
  OR ("section" = 'UNILIFE'  AND "type"::text IN ('IMAGE', 'MEETUP', 'CONFESSION', 'ANNOUNCEMENT'))
  OR ("section" = 'UNILEARN' AND "type"::text IN ('POLL', 'QUIZ', 'TEAM', 'HACKATHON'))
);

-- Only IMAGE posts (UniLife, by the rule above) carry an image, always with every field, and
-- only in the two allowed shapes (1% tolerance).
ALTER TABLE "posts" ADD CONSTRAINT "posts_image_check" CHECK (
  (
    "type"::text <> 'IMAGE'
    AND "imageUrl" IS NULL AND "imagePublicId" IS NULL AND "imageWidth" IS NULL
    AND "imageHeight" IS NULL AND "imageAspect" IS NULL AND "imageFormat" IS NULL
  )
  OR (
    "type"::text = 'IMAGE' AND "section" = 'UNILIFE'
    AND "imageUrl" LIKE 'https://%' AND "imagePublicId" IS NOT NULL AND "imageFormat" IS NOT NULL
    AND "imageWidth" > 0 AND "imageHeight" > 0
    AND (
      ("imageAspect" = 'SQUARE' AND abs("imageWidth"::numeric / "imageHeight" - 1.0) <= 0.01)
      OR ("imageAspect" = 'PORTRAIT' AND abs("imageWidth"::numeric / "imageHeight" - 0.8) <= 0.01)
    )
  )
);

ALTER TABLE "posts" ADD CONSTRAINT "posts_department_section_check"
  CHECK ("departmentId" IS NULL OR "section" = 'UNILEARN');

ALTER TABLE "posts" ADD CONSTRAINT "posts_spots_check" CHECK (
  "spotsTotal" IS NULL
  OR ("spotsTotal" BETWEEN 1 AND 500 AND "type"::text IN ('MEETUP', 'TEAM', 'HACKATHON'))
);

ALTER TABLE "posts" ADD CONSTRAINT "posts_participant_count_check" CHECK ("participantCount" >= 0);

ALTER TABLE "posts" ADD CONSTRAINT "posts_status_check"
  CHECK ("status" = 'OPEN' OR "type"::text IN ('MEETUP', 'TEAM', 'HACKATHON'));

ALTER TABLE "join_requests" ADD CONSTRAINT "join_requests_message_check"
  CHECK (char_length(btrim("message")) BETWEEN 1 AND 500);

ALTER TABLE "join_requests" ADD CONSTRAINT "join_requests_skills_check"
  CHECK (cardinality("skills") <= 10);

-- A UniLearn post's department is always its author's, read from the database - never a
-- client value. The section never changes after creation, and a confession can never be
-- turned into a named post (or the other way round).
CREATE OR REPLACE FUNCTION posts_section_rules() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW."section" = 'UNILEARN' THEN
      SELECT "departmentId" INTO NEW."departmentId" FROM "users" WHERE "id" = NEW."authorId";
    ELSE
      NEW."departmentId" := NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW."section" IS DISTINCT FROM OLD."section" THEN
    RAISE EXCEPTION 'A post cannot move between UniLife and UniLearn' USING ERRCODE = 'check_violation';
  END IF;
  IF (NEW."type"::text = 'CONFESSION') IS DISTINCT FROM (OLD."type"::text = 'CONFESSION') THEN
    RAISE EXCEPTION 'A confession cannot become a named post' USING ERRCODE = 'check_violation';
  END IF;
  NEW."departmentId" := OLD."departmentId";
  RETURN NEW;
END
$$;

CREATE TRIGGER "posts_section_rules"
BEFORE INSERT OR UPDATE OF "section", "type", "departmentId", "authorId" ON "posts"
FOR EACH ROW EXECUTE FUNCTION posts_section_rules();

-- Joining: only meetups, team calls and hackathon teams; never your own; never a closed or
-- deleted post; never past spotsTotal. The post row is locked first, so two people taking the
-- last place at once are serialised and exactly one succeeds. A team / hackathon member must
-- have an ACCEPTED join request; a meetup that has started cannot be joined.
CREATE OR REPLACE FUNCTION post_participants_rules() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  target RECORD;
BEGIN
  SELECT "type"::text AS kind, "authorId", "status", "isDeleted", "spotsTotal", "participantCount", "eventAt"
    INTO target
    FROM "posts" WHERE "id" = NEW."postId"
     FOR UPDATE;

  IF target.kind IS NULL OR target.kind NOT IN ('MEETUP', 'TEAM', 'HACKATHON') THEN
    RAISE EXCEPTION 'Only meetups and team posts can be joined' USING ERRCODE = 'check_violation';
  END IF;
  IF target."isDeleted" OR target."status" <> 'OPEN' THEN
    RAISE EXCEPTION 'This post is closed' USING ERRCODE = 'check_violation';
  END IF;
  IF target."authorId" = NEW."userId" THEN
    RAISE EXCEPTION 'You cannot join your own post' USING ERRCODE = 'check_violation';
  END IF;
  IF target."spotsTotal" IS NOT NULL AND target."participantCount" >= target."spotsTotal" THEN
    RAISE EXCEPTION 'This post is full' USING ERRCODE = 'check_violation';
  END IF;
  IF target.kind = 'MEETUP' AND target."eventAt" IS NOT NULL AND target."eventAt" < now() THEN
    RAISE EXCEPTION 'This meetup has already happened' USING ERRCODE = 'check_violation';
  END IF;
  IF target.kind IN ('TEAM', 'HACKATHON') AND NOT EXISTS (
    SELECT 1 FROM "join_requests"
     WHERE "postId" = NEW."postId" AND "applicantId" = NEW."userId" AND "status" = 'ACCEPTED'
  ) THEN
    RAISE EXCEPTION 'Team members join through an accepted request' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER "post_participants_rules"
BEFORE INSERT ON "post_participants"
FOR EACH ROW EXECUTE FUNCTION post_participants_rules();

CREATE TRIGGER "post_participants_immutable"
BEFORE UPDATE ON "post_participants"
FOR EACH ROW EXECUTE FUNCTION forbid_update();

-- participantCount follows post_participants exactly; a team / hackathon post closes itself
-- when its last place is taken.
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

CREATE TRIGGER "post_participants_count"
AFTER INSERT OR DELETE ON "post_participants"
FOR EACH ROW EXECUTE FUNCTION post_participants_count();

-- Join requests only on team / hackathon posts, and never to your own.
CREATE OR REPLACE FUNCTION join_requests_rules() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  kind TEXT;
  author UUID;
BEGIN
  SELECT "type"::text, "authorId" INTO kind, author FROM "posts" WHERE "id" = NEW."postId";
  IF kind IS NULL OR kind NOT IN ('TEAM', 'HACKATHON') THEN
    RAISE EXCEPTION 'Join requests are only for team posts' USING ERRCODE = 'check_violation';
  END IF;
  IF author = NEW."applicantId" THEN
    RAISE EXCEPTION 'You cannot ask to join your own post' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER "join_requests_rules"
BEFORE INSERT OR UPDATE OF "postId", "applicantId" ON "join_requests"
FOR EACH ROW EXECUTE FUNCTION join_requests_rules();

-- Defense in depth, as for every other table: RLS on, no policies, no anon/authenticated grants.
ALTER TABLE "post_participants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "join_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "join_requests" FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  REVOKE ALL ON "post_participants", "join_requests" FROM anon, authenticated;
EXCEPTION WHEN undefined_object THEN
  NULL;
END
$$;
