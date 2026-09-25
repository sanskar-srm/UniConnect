-- Chat: 1-to-1 and group conversations, messages, and message requests.
--
-- Apply with:  node scripts/apply-sql.cjs prisma/migrations/20260922000000_chat/migration.sql --whole
-- (--whole is required: the trigger functions contain $$ bodies, and sending the file as
-- one simple query makes Postgres run it as a single implicit transaction - all or nothing.)

-- User search does substring ILIKE matching on names; a trigram GIN index serves that.
-- Supabase keeps extensions in the "extensions" schema, which is on the search_path.
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- CreateEnum
CREATE TYPE "ConversationType" AS ENUM ('DIRECT', 'GROUP');

-- CreateEnum
CREATE TYPE "ConversationRole" AS ENUM ('OWNER', 'MEMBER');

-- CreateEnum
CREATE TYPE "MessageRequestStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- CreateTable
CREATE TABLE "conversations" (
    "id" UUID NOT NULL,
    "type" "ConversationType" NOT NULL,
    "name" TEXT,
    "directKey" TEXT,
    "createdById" UUID,
    "lastActivityAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_members" (
    "conversationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "ConversationRole" NOT NULL DEFAULT 'MEMBER',
    "joinedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastReadAt" TIMESTAMPTZ(6),

    CONSTRAINT "conversation_members_pkey" PRIMARY KEY ("conversationId","userId")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" UUID NOT NULL,
    "conversationId" UUID NOT NULL,
    "senderId" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_requests" (
    "id" UUID NOT NULL,
    "senderId" UUID NOT NULL,
    "receiverId" UUID NOT NULL,
    "pairKey" TEXT NOT NULL,
    "initialMessage" TEXT NOT NULL,
    "status" "MessageRequestStatus" NOT NULL DEFAULT 'PENDING',
    "conversationId" UUID,
    "respondedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "message_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "conversations_directKey_key" ON "conversations"("directKey");

-- CreateIndex
CREATE INDEX "conversations_lastActivityAt_id_idx" ON "conversations"("lastActivityAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "conversation_members_userId_idx" ON "conversation_members"("userId");

-- CreateIndex
CREATE INDEX "messages_conversationId_createdAt_id_idx" ON "messages"("conversationId", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "messages_senderId_idx" ON "messages"("senderId");

-- CreateIndex
CREATE UNIQUE INDEX "message_requests_pairKey_key" ON "message_requests"("pairKey");

-- CreateIndex
CREATE INDEX "message_requests_receiverId_status_createdAt_idx" ON "message_requests"("receiverId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "message_requests_senderId_status_createdAt_idx" ON "message_requests"("senderId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "users_fullName_trgm_idx" ON "users" USING GIN ("fullName" gin_trgm_ops);

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_members" ADD CONSTRAINT "conversation_members_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_members" ADD CONSTRAINT "conversation_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_requests" ADD CONSTRAINT "message_requests_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_requests" ADD CONSTRAINT "message_requests_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_requests" ADD CONSTRAINT "message_requests_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------------------
-- Integrity rules. The API connects as a role that bypasses RLS, so these constraints and
-- triggers are what the database itself guarantees no matter which code path writes.
-- ---------------------------------------------------------------------------------------

-- A direct chat has a pair key and no name; a group has a name and no pair key.
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_shape_check" CHECK (
  ("type" = 'DIRECT' AND "directKey" IS NOT NULL AND "name" IS NULL)
  OR ("type" = 'GROUP' AND "directKey" IS NULL AND "name" IS NOT NULL
      AND char_length(btrim("name")) BETWEEN 1 AND 80)
);

ALTER TABLE "messages" ADD CONSTRAINT "messages_content_check"
  CHECK (char_length(btrim("content")) BETWEEN 1 AND 4000);

ALTER TABLE "message_requests" ADD CONSTRAINT "message_requests_not_self_check"
  CHECK ("senderId" <> "receiverId");

-- pairKey must be the canonical unordered pair, so A->B and B->A collide on the unique index.
ALTER TABLE "message_requests" ADD CONSTRAINT "message_requests_pair_key_check"
  CHECK ("pairKey" = LEAST("senderId", "receiverId")::text || ':' || GREATEST("senderId", "receiverId")::text);

ALTER TABLE "message_requests" ADD CONSTRAINT "message_requests_message_check"
  CHECK (char_length(btrim("initialMessage")) BETWEEN 1 AND 1000);

-- Only the two users named in a direct chat's pair key can ever be its members. Combined
-- with the (conversationId, userId) primary key this also caps a direct chat at 2 members.
CREATE OR REPLACE FUNCTION public.chat_enforce_member_rules()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  conv_type "ConversationType";
  conv_key  text;
BEGIN
  SELECT "type", "directKey" INTO conv_type, conv_key
    FROM conversations WHERE id = NEW."conversationId";

  IF conv_type = 'DIRECT' AND NOT (NEW."userId"::text = ANY (string_to_array(conv_key, ':'))) THEN
    RAISE EXCEPTION 'user % is not a participant of direct conversation %',
      NEW."userId", NEW."conversationId"
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END
$$;

CREATE TRIGGER conversation_members_rules
  BEFORE INSERT OR UPDATE OF "conversationId", "userId" ON "conversation_members"
  FOR EACH ROW EXECUTE FUNCTION public.chat_enforce_member_rules();

-- A message can only be written by a current member of its conversation.
CREATE OR REPLACE FUNCTION public.chat_enforce_message_sender()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM conversation_members
     WHERE "conversationId" = NEW."conversationId" AND "userId" = NEW."senderId"
  ) THEN
    RAISE EXCEPTION 'sender % is not a member of conversation %',
      NEW."senderId", NEW."conversationId"
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN NEW;
END
$$;

CREATE TRIGGER messages_sender_is_member
  BEFORE INSERT OR UPDATE OF "conversationId", "senderId" ON "messages"
  FOR EACH ROW EXECUTE FUNCTION public.chat_enforce_message_sender();

-- Inbox ordering follows the newest message. GREATEST keeps it monotonic when an accepted
-- request back-fills its (older) opening message.
CREATE OR REPLACE FUNCTION public.chat_touch_conversation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE conversations
     SET "lastActivityAt" = GREATEST("lastActivityAt", NEW."createdAt")
   WHERE id = NEW."conversationId";
  RETURN NULL;
END
$$;

CREATE TRIGGER messages_touch_conversation
  AFTER INSERT ON "messages"
  FOR EACH ROW EXECUTE FUNCTION public.chat_touch_conversation();

-- ---------------------------------------------------------------------------------------
-- Row level security: deny-by-default, same posture as prisma/rls.sql. No policies means
-- the anon/authenticated PostgREST roles can read and write nothing, so a leaked Supabase
-- anon key exposes no private conversation. Express is the authorization boundary.
-- ---------------------------------------------------------------------------------------
ALTER TABLE "conversations"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "conversation_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "messages"             ENABLE ROW LEVEL SECURITY;
ALTER TABLE "message_requests"     ENABLE ROW LEVEL SECURITY;

ALTER TABLE "conversations"        FORCE ROW LEVEL SECURITY;
ALTER TABLE "conversation_members" FORCE ROW LEVEL SECURITY;
ALTER TABLE "messages"             FORCE ROW LEVEL SECURITY;
ALTER TABLE "message_requests"     FORCE ROW LEVEL SECURITY;

-- Supabase grants default privileges on new public tables to anon/authenticated; take them back.
DO $$
DECLARE
  target text;
BEGIN
  FOREACH target IN ARRAY ARRAY[
    'public.conversations', 'public.conversation_members',
    'public.messages', 'public.message_requests'
  ]
  LOOP
    BEGIN
      EXECUTE format('REVOKE ALL ON %s FROM anon, authenticated', target);
    EXCEPTION WHEN undefined_object THEN
      NULL; -- anon/authenticated only exist on Supabase
    END;
  END LOOP;
END
$$;
