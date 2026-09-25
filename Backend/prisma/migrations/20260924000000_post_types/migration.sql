-- Post types (poll, quiz, announcement), likes, upranks + feed ranking, notifications,
-- branches, and faculty registration fields.
--
-- Apply with:  node scripts/apply-sql.cjs prisma/migrations/20260924000000_post_types/migration.sql --whole
-- (--whole runs the file as one implicit transaction: all of it applies, or none of it.)
--
-- Additive except for users.branch (free text), which is replaced by users.branchId after
-- existing values are mapped - see the data section below.

-- CreateEnum
CREATE TYPE "PostType" AS ENUM ('POST', 'POLL', 'QUIZ', 'ANNOUNCEMENT');

-- CreateEnum
CREATE TYPE "AnnouncementAudience" AS ENUM ('ALL', 'DEPARTMENT');

-- CreateEnum
CREATE TYPE "NamePrefix" AS ENUM ('MR', 'MS', 'DR', 'PROF');

-- CreateEnum
CREATE TYPE "FacultyDesignation" AS ENUM ('ASSISTANT_PROFESSOR', 'ASSOCIATE_PROFESSOR', 'HOD', 'DEAN');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('ANNOUNCEMENT');

-- AlterTable
ALTER TABLE "departments" ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "posts" ADD COLUMN     "audience" "AnnouncementAudience",
ADD COLUMN     "audienceDepartmentId" UUID,
ADD COLUMN     "rankedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "type" "PostType" NOT NULL DEFAULT 'POST',
ADD COLUMN     "uprankCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "branchId" UUID,
ADD COLUMN     "designation" "FacultyDesignation",
ADD COLUMN     "namePrefix" "NamePrefix";

-- CreateTable
CREATE TABLE "branches" (
    "id" UUID NOT NULL,
    "departmentId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "branches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "post_likes" (
    "postId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "post_likes_pkey" PRIMARY KEY ("postId","userId")
);

-- CreateTable
CREATE TABLE "post_upranks" (
    "postId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "post_upranks_pkey" PRIMARY KEY ("postId","userId")
);

-- CreateTable
CREATE TABLE "post_options" (
    "id" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "voteCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "post_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_keys" (
    "postId" UUID NOT NULL,
    "correctOptionId" UUID NOT NULL,

    CONSTRAINT "quiz_keys_pkey" PRIMARY KEY ("postId")
);

-- CreateTable
CREATE TABLE "poll_votes" (
    "postId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "optionId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "poll_votes_pkey" PRIMARY KEY ("postId","userId")
);

-- CreateTable
CREATE TABLE "quiz_attempts" (
    "postId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "optionId" UUID NOT NULL,
    "isCorrect" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quiz_attempts_pkey" PRIMARY KEY ("postId","userId")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "recipientId" UUID NOT NULL,
    "actorId" UUID,
    "type" "NotificationType" NOT NULL,
    "postId" UUID NOT NULL,
    "readAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "branches_departmentId_shortName_key" ON "branches"("departmentId", "shortName");

-- CreateIndex
CREATE UNIQUE INDEX "branches_id_departmentId_key" ON "branches"("id", "departmentId");

-- CreateIndex
CREATE INDEX "post_likes_userId_idx" ON "post_likes"("userId");

-- CreateIndex
CREATE INDEX "post_upranks_userId_idx" ON "post_upranks"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "post_options_postId_position_key" ON "post_options"("postId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "post_options_id_postId_key" ON "post_options"("id", "postId");

-- CreateIndex
CREATE INDEX "quiz_keys_correctOptionId_postId_idx" ON "quiz_keys"("correctOptionId", "postId");

-- CreateIndex
CREATE INDEX "poll_votes_userId_idx" ON "poll_votes"("userId");

-- CreateIndex
CREATE INDEX "poll_votes_optionId_postId_idx" ON "poll_votes"("optionId", "postId");

-- CreateIndex
CREATE INDEX "quiz_attempts_userId_idx" ON "quiz_attempts"("userId");

-- CreateIndex
CREATE INDEX "quiz_attempts_optionId_postId_idx" ON "quiz_attempts"("optionId", "postId");

-- CreateIndex
CREATE INDEX "notifications_recipientId_createdAt_id_idx" ON "notifications"("recipientId", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "notifications_postId_idx" ON "notifications"("postId");

-- CreateIndex
CREATE INDEX "notifications_actorId_idx" ON "notifications"("actorId");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_recipientId_type_postId_key" ON "notifications"("recipientId", "type", "postId");

-- CreateIndex
CREATE INDEX "posts_universityId_rankedAt_id_idx" ON "posts"("universityId", "rankedAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "posts_universityId_type_rankedAt_id_idx" ON "posts"("universityId", "type", "rankedAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "posts_audienceDepartmentId_idx" ON "posts"("audienceDepartmentId");

-- CreateIndex
CREATE INDEX "users_branchId_departmentId_idx" ON "users"("branchId", "departmentId");

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_branchId_departmentId_fkey" FOREIGN KEY ("branchId", "departmentId") REFERENCES "branches"("id", "departmentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_audienceDepartmentId_fkey" FOREIGN KEY ("audienceDepartmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_likes" ADD CONSTRAINT "post_likes_postId_fkey" FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_likes" ADD CONSTRAINT "post_likes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_upranks" ADD CONSTRAINT "post_upranks_postId_fkey" FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_upranks" ADD CONSTRAINT "post_upranks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_options" ADD CONSTRAINT "post_options_postId_fkey" FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_keys" ADD CONSTRAINT "quiz_keys_postId_fkey" FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_keys" ADD CONSTRAINT "quiz_keys_correctOptionId_postId_fkey" FOREIGN KEY ("correctOptionId", "postId") REFERENCES "post_options"("id", "postId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_postId_fkey" FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_optionId_postId_fkey" FOREIGN KEY ("optionId", "postId") REFERENCES "post_options"("id", "postId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_postId_fkey" FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_optionId_postId_fkey" FOREIGN KEY ("optionId", "postId") REFERENCES "post_options"("id", "postId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_postId_fkey" FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- =======================================================================================
-- Data: the four schools and Engineering's branches
-- =======================================================================================
-- The original seed created CSE / ECE / IT / MECH - all engineering disciplines. The
-- registration form now offers four schools (Engineering, Science and Humanities, Law,
-- Management) and Engineering has a fixed branch list. For every university that still has
-- those legacy rows: create the schools and branches, move users onto Engineering (mapping a
-- free-text branch only where it names an Engineering branch unambiguously), then drop the
-- legacy rows. On a fresh database nothing matches here and `npm run db:seed` creates the
-- same rows - both paths upsert on (universityId, shortName).

INSERT INTO "departments" ("id", "universityId", "name", "shortName", "sortOrder", "createdAt")
SELECT gen_random_uuid(), u."id", d.name, d.short_name, d.sort_order, CURRENT_TIMESTAMP
FROM "universities" u
CROSS JOIN (VALUES
  ('Engineering', 'ENGG', 1),
  ('Science and Humanities', 'S&H', 2),
  ('Law', 'LAW', 3),
  ('Management', 'MGMT', 4)
) AS d(name, short_name, sort_order)
WHERE EXISTS (
  SELECT 1 FROM "departments" legacy
  WHERE legacy."universityId" = u."id" AND legacy."shortName" IN ('CSE', 'ECE', 'IT', 'MECH')
)
ON CONFLICT ("universityId", "shortName") DO NOTHING;

INSERT INTO "branches" ("id", "departmentId", "name", "shortName", "sortOrder", "createdAt")
SELECT gen_random_uuid(), eng."id", b.name, b.short_name, b.sort_order, CURRENT_TIMESTAMP
FROM "departments" eng
CROSS JOIN (VALUES
  ('CSE CORE', 'CSE_CORE', 1),
  ('CSE DSAI', 'CSE_DSAI', 2),
  ('CSE CS', 'CSE_CS', 3),
  ('CSE CEDA', 'CSE_CEDA', 4),
  ('CSE AIML', 'CSE_AIML', 5),
  ('Mechanical', 'MECH', 6),
  ('Electrical and Electronics', 'EEE', 7),
  ('Biomedical', 'BME', 8)
) AS b(name, short_name, sort_order)
WHERE eng."shortName" = 'ENGG'
ON CONFLICT ("departmentId", "shortName") DO NOTHING;

-- Move users off the legacy departments. Only students carry a branch now; a legacy
-- free-text branch is kept only when it maps to exactly one Engineering branch.
UPDATE "users" AS usr
SET "departmentId" = eng."id",
    "branchId" = CASE WHEN usr."role" = 'STUDENT' THEN (
      SELECT b."id"
      FROM "branches" b
      JOIN (VALUES
        ('CSE', 'CORE', 'CSE_CORE'),
        ('CSE', 'CSE CORE', 'CSE_CORE'),
        ('CSE', 'DSAI', 'CSE_DSAI'),
        ('CSE', 'CSE DSAI', 'CSE_DSAI'),
        ('CSE', 'CSE CS', 'CSE_CS'),
        ('CSE', 'CEDA', 'CSE_CEDA'),
        ('CSE', 'CSE CEDA', 'CSE_CEDA'),
        ('CSE', 'AIML', 'CSE_AIML'),
        ('CSE', 'CSE AIML', 'CSE_AIML'),
        ('MECH', NULL, 'MECH')
      ) AS m(legacy, label, target) ON m.target = b."shortName"
      WHERE b."departmentId" = eng."id"
        AND m.legacy = legacy."shortName"
        AND (m.label IS NULL OR m.label = upper(btrim(coalesce(usr."branch", ''))))
      LIMIT 1
    ) END
FROM "departments" AS legacy
JOIN "departments" AS eng
  ON eng."universityId" = legacy."universityId" AND eng."shortName" = 'ENGG'
WHERE usr."departmentId" = legacy."id"
  AND legacy."shortName" IN ('CSE', 'ECE', 'IT', 'MECH');

DELETE FROM "departments" legacy
WHERE legacy."shortName" IN ('CSE', 'ECE', 'IT', 'MECH')
  AND EXISTS (
    SELECT 1 FROM "departments" eng
    WHERE eng."universityId" = legacy."universityId" AND eng."shortName" = 'ENGG'
  );

-- The free-text branch is replaced by users.branchId (its CHECK goes with the column).
ALTER TABLE "users" DROP COLUMN "branch";

-- Existing posts rank from their own creation time, not from the moment this ran.
UPDATE "posts" SET "rankedAt" = "createdAt";

-- =======================================================================================
-- Integrity rules that bind every role, including the API's BYPASSRLS role
-- =======================================================================================

-- A student-domain account can never hold the faculty status (the existing
-- users_faculty_role_verified_check covers the other direction).
ALTER TABLE "users" ADD CONSTRAINT "users_student_role_verified_check" CHECK (
  "role" <> 'STUDENT' OR "verificationStatus" <> 'VERIFIED_FACULTY'
);

-- Prefix and designation belong to faculty profiles only.
ALTER TABLE "users" ADD CONSTRAINT "users_faculty_fields_check" CHECK (
  "role" = 'FACULTY' OR ("namePrefix" IS NULL AND "designation" IS NULL)
);

-- Branch belongs to student profiles, and needs a department (the composite foreign key
-- then pins it to that department - MATCH SIMPLE skips the key when departmentId is NULL,
-- which is why this CHECK is needed).
ALTER TABLE "users" ADD CONSTRAINT "users_branch_check" CHECK (
  "branchId" IS NULL OR ("role" = 'STUDENT' AND "departmentId" IS NOT NULL)
);

ALTER TABLE "branches" ADD CONSTRAINT "branches_name_check" CHECK (
  char_length(btrim("name")) BETWEEN 1 AND 80
);

-- An announcement always names its audience; nothing else carries one.
ALTER TABLE "posts" ADD CONSTRAINT "posts_announcement_audience_check" CHECK (
  ("type" = 'ANNOUNCEMENT') = ("audience" IS NOT NULL)
);

-- A department audience always names the department; ALL never does.
ALTER TABLE "posts" ADD CONSTRAINT "posts_audience_department_check" CHECK (
  ("audience" IS NOT DISTINCT FROM 'DEPARTMENT') = ("audienceDepartmentId" IS NOT NULL)
);

ALTER TABLE "post_options" ADD CONSTRAINT "post_options_position_check" CHECK (
  "position" BETWEEN 0 AND 19
);

ALTER TABLE "post_options" ADD CONSTRAINT "post_options_text_check" CHECK (
  char_length(btrim("text")) BETWEEN 1 AND 200
);

ALTER TABLE "notifications" ADD CONSTRAINT "notifications_not_self_check" CHECK (
  "actorId" IS NULL OR "actorId" <> "recipientId"
);

-- ---------------------------------------------------------------------------------------
-- Ranking. A post's rank time is its creation time pushed forward by upranks on a log
-- scale - the approach Reddit's "hot" sort uses: the first uprank moves a post ~3.8 hours
-- up the feed, 9 upranks ~12.5 hours, 99 upranks ~25 hours. Newer posts still overtake
-- old popular ones, so the feed stays roughly chronological. It is a pure function of
-- (createdAt, uprankCount), stored in posts.rankedAt so the feed can page on a keyset.
-- ---------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION post_rank_time(created TIMESTAMPTZ, upranks INTEGER)
RETURNS TIMESTAMPTZ
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT created + make_interval(secs => 45000 * log(10, (1 + GREATEST(upranks, 0))::numeric)::double precision)
$$;

-- Rank time on insert, and the announcement rules on every write that could change them.
CREATE OR REPLACE FUNCTION posts_before_write() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  author_role "UserRole";
  author_status "VerificationStatus";
  author_department UUID;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW."rankedAt" := post_rank_time(NEW."createdAt", NEW."uprankCount");
  END IF;

  IF NEW."type" = 'ANNOUNCEMENT' THEN
    SELECT "role", "verificationStatus", "departmentId"
      INTO author_role, author_status, author_department
      FROM "users" WHERE "id" = NEW."authorId";

    IF author_role IS DISTINCT FROM 'FACULTY' OR author_status IS DISTINCT FROM 'VERIFIED_FACULTY' THEN
      RAISE EXCEPTION 'Only verified faculty can post announcements'
        USING ERRCODE = 'check_violation';
    END IF;

    IF NEW."audience" = 'DEPARTMENT' AND NEW."audienceDepartmentId" IS DISTINCT FROM author_department THEN
      RAISE EXCEPTION 'A department announcement can only target the author''s own department'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END
$$;

CREATE TRIGGER "posts_before_write"
BEFORE INSERT OR UPDATE OF "type", "audience", "audienceDepartmentId", "authorId" ON "posts"
FOR EACH ROW EXECUTE FUNCTION posts_before_write();

-- likeCount follows post_likes exactly. INSERT ... ON CONFLICT DO NOTHING inserts no row
-- and fires nothing, so a repeated like cannot double count.
CREATE OR REPLACE FUNCTION post_likes_count() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE "posts" SET "likeCount" = "likeCount" + 1 WHERE "id" = NEW."postId";
  ELSE
    UPDATE "posts" SET "likeCount" = GREATEST("likeCount" - 1, 0) WHERE "id" = OLD."postId";
  END IF;
  RETURN NULL;
END
$$;

CREATE TRIGGER "post_likes_count"
AFTER INSERT OR DELETE ON "post_likes"
FOR EACH ROW EXECUTE FUNCTION post_likes_count();

-- Upranking your own post would let anyone push themselves up the feed.
CREATE OR REPLACE FUNCTION post_upranks_guard() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "posts" WHERE "id" = NEW."postId" AND "authorId" = NEW."userId") THEN
    RAISE EXCEPTION 'You cannot uprank your own post' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER "post_upranks_guard"
BEFORE INSERT OR UPDATE ON "post_upranks"
FOR EACH ROW EXECUTE FUNCTION post_upranks_guard();

-- uprankCount and rankedAt move together, in the same row update.
CREATE OR REPLACE FUNCTION post_upranks_count() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE "posts"
       SET "uprankCount" = "uprankCount" + 1,
           "rankedAt" = post_rank_time("createdAt", "uprankCount" + 1)
     WHERE "id" = NEW."postId";
  ELSE
    UPDATE "posts"
       SET "uprankCount" = GREATEST("uprankCount" - 1, 0),
           "rankedAt" = post_rank_time("createdAt", GREATEST("uprankCount" - 1, 0))
     WHERE "id" = OLD."postId";
  END IF;
  RETURN NULL;
END
$$;

CREATE TRIGGER "post_upranks_count"
AFTER INSERT OR DELETE ON "post_upranks"
FOR EACH ROW EXECUTE FUNCTION post_upranks_count();

-- Options' voteCount follows poll_votes and quiz_attempts.
CREATE OR REPLACE FUNCTION post_option_votes_count() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE "post_options" SET "voteCount" = "voteCount" + 1 WHERE "id" = NEW."optionId";
  ELSE
    UPDATE "post_options" SET "voteCount" = GREATEST("voteCount" - 1, 0) WHERE "id" = OLD."optionId";
  END IF;
  RETURN NULL;
END
$$;

-- Votes and attempts are final: once cast they are never edited, only removed with the post.
CREATE OR REPLACE FUNCTION forbid_update() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% rows cannot be changed once written', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END
$$;

CREATE OR REPLACE FUNCTION poll_votes_rules() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "posts" WHERE "id" = NEW."postId" AND "type" = 'POLL') THEN
    RAISE EXCEPTION 'Votes can only be cast on polls' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER "poll_votes_rules"
BEFORE INSERT ON "poll_votes"
FOR EACH ROW EXECUTE FUNCTION poll_votes_rules();

CREATE TRIGGER "poll_votes_immutable"
BEFORE UPDATE ON "poll_votes"
FOR EACH ROW EXECUTE FUNCTION forbid_update();

CREATE TRIGGER "poll_votes_count"
AFTER INSERT OR DELETE ON "poll_votes"
FOR EACH ROW EXECUTE FUNCTION post_option_votes_count();

-- Correctness is decided here, from quiz_keys - never taken from the caller.
CREATE OR REPLACE FUNCTION quiz_attempts_rules() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  post_type "PostType";
  post_author UUID;
  correct_option UUID;
BEGIN
  SELECT p."type", p."authorId", k."correctOptionId"
    INTO post_type, post_author, correct_option
    FROM "posts" p
    LEFT JOIN "quiz_keys" k ON k."postId" = p."id"
   WHERE p."id" = NEW."postId";

  IF post_type IS DISTINCT FROM 'QUIZ' OR correct_option IS NULL THEN
    RAISE EXCEPTION 'Answers can only be submitted to quizzes' USING ERRCODE = 'check_violation';
  END IF;

  IF post_author = NEW."userId" THEN
    RAISE EXCEPTION 'You cannot answer your own quiz' USING ERRCODE = 'check_violation';
  END IF;

  NEW."isCorrect" := (NEW."optionId" = correct_option);
  RETURN NEW;
END
$$;

CREATE TRIGGER "quiz_attempts_rules"
BEFORE INSERT ON "quiz_attempts"
FOR EACH ROW EXECUTE FUNCTION quiz_attempts_rules();

CREATE TRIGGER "quiz_attempts_immutable"
BEFORE UPDATE ON "quiz_attempts"
FOR EACH ROW EXECUTE FUNCTION forbid_update();

CREATE TRIGGER "quiz_attempts_count"
AFTER INSERT OR DELETE ON "quiz_attempts"
FOR EACH ROW EXECUTE FUNCTION post_option_votes_count();

-- A quiz's answer key cannot move once people have answered against it.
CREATE OR REPLACE FUNCTION quiz_keys_rules() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "posts" WHERE "id" = NEW."postId" AND "type" = 'QUIZ') THEN
    RAISE EXCEPTION 'Only quizzes have an answer key' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'UPDATE' AND EXISTS (SELECT 1 FROM "quiz_attempts" WHERE "postId" = NEW."postId") THEN
    RAISE EXCEPTION 'The answer key cannot change after the quiz has been answered'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER "quiz_keys_rules"
BEFORE INSERT OR UPDATE ON "quiz_keys"
FOR EACH ROW EXECUTE FUNCTION quiz_keys_rules();

-- =======================================================================================
-- Row level security (defense in depth - Express is the authorization boundary)
-- =======================================================================================
ALTER TABLE "branches"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "post_likes"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "post_upranks"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "post_options"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quiz_keys"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "poll_votes"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quiz_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;

-- Answer keys and who-answered-what are as sensitive as credentials.
ALTER TABLE "quiz_keys"     FORCE ROW LEVEL SECURITY;
ALTER TABLE "quiz_attempts" FORCE ROW LEVEL SECURITY;
ALTER TABLE "poll_votes"    FORCE ROW LEVEL SECURITY;
ALTER TABLE "notifications" FORCE ROW LEVEL SECURITY;

DO $$
DECLARE
  target text;
BEGIN
  FOREACH target IN ARRAY ARRAY[
    'public.branches', 'public.post_likes', 'public.post_upranks', 'public.post_options',
    'public.quiz_keys', 'public.poll_votes', 'public.quiz_attempts', 'public.notifications'
  ]
  LOOP
    BEGIN
      EXECUTE format('REVOKE ALL ON %s FROM anon, authenticated', target);
    EXCEPTION WHEN undefined_object THEN
      NULL;
    END;
  END LOOP;
END
$$;
