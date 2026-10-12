-- Legal consent records, account deletion requests, push tokens and notification preferences
-- (13 Oct 2026). Generated with `prisma migrate diff`, then extended by hand with the CHECKs,
-- the append-only trigger on user_consents and RLS. Purely additive.
-- The new OtpPurpose value is never *used* in this file: PostgreSQL refuses an enum value added
-- in the same transaction.
-- Rollback: rollback.sql in this folder.

-- CreateEnum
CREATE TYPE "DeletionRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ConsentSource" AS ENUM ('SIGNUP', 'REPROMPT');

-- CreateEnum
CREATE TYPE "PushPlatform" AS ENUM ('IOS', 'ANDROID');

-- AlterEnum
ALTER TYPE "OtpPurpose" ADD VALUE 'REAUTH';

-- CreateTable
CREATE TABLE "user_consents" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "termsVersion" TEXT NOT NULL,
    "privacyVersion" TEXT NOT NULL,
    "ageConfirmed" BOOLEAN NOT NULL,
    "source" "ConsentSource" NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "acceptedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deletion_requests" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "email" TEXT NOT NULL,
    "reason" TEXT,
    "status" "DeletionRequestStatus" NOT NULL DEFAULT 'PENDING',
    "pendingKey" TEXT,
    "requestedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" TIMESTAMPTZ(6),
    "processedById" UUID,
    "processedAt" TIMESTAMPTZ(6),
    "notes" TEXT,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "deletion_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_tokens" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "platform" "PushPlatform" NOT NULL,
    "appVersion" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "userId" UUID NOT NULL,
    "messages" BOOLEAN NOT NULL DEFAULT true,
    "announcements" BOOLEAN NOT NULL DEFAULT true,
    "connections" BOOLEAN NOT NULL DEFAULT true,
    "likes" BOOLEAN NOT NULL DEFAULT true,
    "teams" BOOLEAN NOT NULL DEFAULT true,
    "postReminders" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "user_consents_userId_acceptedAt_idx" ON "user_consents"("userId", "acceptedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "deletion_requests_pendingKey_key" ON "deletion_requests"("pendingKey");

-- CreateIndex
CREATE INDEX "deletion_requests_status_requestedAt_idx" ON "deletion_requests"("status", "requestedAt");

-- CreateIndex
CREATE INDEX "deletion_requests_userId_requestedAt_idx" ON "deletion_requests"("userId", "requestedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "push_tokens_token_key" ON "push_tokens"("token");

-- CreateIndex
CREATE INDEX "push_tokens_userId_idx" ON "push_tokens"("userId");

-- AddForeignKey
ALTER TABLE "user_consents" ADD CONSTRAINT "user_consents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deletion_requests" ADD CONSTRAINT "deletion_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deletion_requests" ADD CONSTRAINT "deletion_requests_processedById_fkey" FOREIGN KEY ("processedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_tokens" ADD CONSTRAINT "push_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------------------------
-- Rules the database enforces whatever the code path (the API checks first for clear 4xx errors)
-- ---------------------------------------------------------------------------------------------

ALTER TABLE "user_consents" ADD CONSTRAINT "user_consents_versions_check"
  CHECK (length("termsVersion") BETWEEN 1 AND 20 AND length("privacyVersion") BETWEEN 1 AND 20);

-- Exactly one pending request per user: pendingKey is the user id while PENDING and NULL after.
ALTER TABLE "deletion_requests" ADD CONSTRAINT "deletion_requests_pending_key_check"
  CHECK (("status" = 'PENDING') = ("pendingKey" IS NOT NULL)
         AND ("pendingKey" IS NULL OR "userId" IS NULL OR "pendingKey" = "userId"::text));
ALTER TABLE "deletion_requests" ADD CONSTRAINT "deletion_requests_reason_check"
  CHECK ("reason" IS NULL OR length("reason") <= 500);
ALTER TABLE "deletion_requests" ADD CONSTRAINT "deletion_requests_notes_check"
  CHECK ("notes" IS NULL OR length("notes") <= 1000);
ALTER TABLE "deletion_requests" ADD CONSTRAINT "deletion_requests_cancelled_check"
  CHECK (("status" = 'CANCELLED') = ("cancelledAt" IS NOT NULL));
ALTER TABLE "deletion_requests" ADD CONSTRAINT "deletion_requests_processed_check"
  CHECK (("status" IN ('APPROVED', 'REJECTED', 'COMPLETED')) = ("processedAt" IS NOT NULL));

ALTER TABLE "push_tokens" ADD CONSTRAINT "push_tokens_token_check"
  CHECK (length("token") BETWEEN 10 AND 255);

-- Consent rows are evidence: never edited after the fact.
CREATE OR REPLACE FUNCTION user_consents_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'user_consents rows are append-only' USING ERRCODE = 'check_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER user_consents_immutable
  BEFORE UPDATE ON "user_consents"
  FOR EACH ROW EXECUTE FUNCTION user_consents_immutable();

-- ---------------------------------------------------------------------------------------------
-- RLS: deny-by-default, like every other table (Express is the authorization boundary).
-- ---------------------------------------------------------------------------------------------
ALTER TABLE public.user_consents            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deletion_requests        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_tokens              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_consents            FORCE ROW LEVEL SECURITY;
ALTER TABLE public.deletion_requests        FORCE ROW LEVEL SECURITY;
ALTER TABLE public.push_tokens              FORCE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences FORCE ROW LEVEL SECURITY;

DO $$
DECLARE
  target text;
BEGIN
  FOREACH target IN ARRAY ARRAY[
    'public.user_consents', 'public.deletion_requests', 'public.push_tokens',
    'public.notification_preferences'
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
