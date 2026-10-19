-- Defense-in-depth only. Express is the real authorization boundary in this architecture;
-- this file makes Postgres deny everything to the anon/authenticated PostgREST roles so a
-- leaked Supabase anon key cannot read or write the database directly.
--
-- The API connects as the database owner / service role, which BYPASSES RLS, so these
-- policies do not affect the Node server.
--
-- Apply with:  npm run db:rls

ALTER TABLE public.universities   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_codes      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refresh_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_requests     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_likes           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_upranks         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_options         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_keys            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_votes           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_participants    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.join_requests        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connections          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_ratings      ENABLE ROW LEVEL SECURITY;

-- Force RLS even for the table owner, so nothing but an explicit BYPASSRLS role gets through.
ALTER TABLE public.otp_codes      FORCE ROW LEVEL SECURITY;
ALTER TABLE public.refresh_tokens FORCE ROW LEVEL SECURITY;
-- Private conversations are as sensitive as credentials.
ALTER TABLE public.conversations        FORCE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members FORCE ROW LEVEL SECURITY;
ALTER TABLE public.messages             FORCE ROW LEVEL SECURITY;
ALTER TABLE public.message_requests     FORCE ROW LEVEL SECURITY;
-- Quiz answer keys, who voted/answered what, and personal notifications.
ALTER TABLE public.quiz_keys            FORCE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts        FORCE ROW LEVEL SECURITY;
ALTER TABLE public.poll_votes           FORCE ROW LEVEL SECURITY;
ALTER TABLE public.notifications        FORCE ROW LEVEL SECURITY;
ALTER TABLE public.join_requests        FORCE ROW LEVEL SECURITY;
-- Who is connected to whom is never readable outside the API.
ALTER TABLE public.connections          FORCE ROW LEVEL SECURITY;
-- Consent evidence, deletion requests, device push tokens, notification preferences.
ALTER TABLE public.user_consents            FORCE ROW LEVEL SECURITY;
ALTER TABLE public.deletion_requests        FORCE ROW LEVEL SECURITY;
ALTER TABLE public.push_tokens              FORCE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences FORCE ROW LEVEL SECURITY;

-- No CREATE POLICY statements: with RLS enabled and zero policies, every row is invisible
-- and every write is rejected for any role that does not bypass RLS. That is exactly the
-- deny-by-default posture we want.

DO $$
DECLARE
  target text;
BEGIN
  FOREACH target IN ARRAY ARRAY[
    'public.universities', 'public.departments', 'public.users',
    'public.otp_codes', 'public.refresh_tokens', 'public.posts', 'public.comments',
    'public.conversations', 'public.conversation_members', 'public.messages',
    'public.message_requests', 'public.branches', 'public.post_likes', 'public.post_upranks',
    'public.post_options', 'public.quiz_keys', 'public.poll_votes', 'public.quiz_attempts',
    'public.notifications', 'public.post_participants', 'public.join_requests',
    'public.connections', 'public.user_consents', 'public.deletion_requests',
    'public.push_tokens', 'public.notification_preferences', 'public.library_ratings'
  ]
  LOOP
    BEGIN
      EXECUTE format('REVOKE ALL ON %s FROM anon, authenticated', target);
    EXCEPTION WHEN undefined_object THEN
      -- Roles anon/authenticated only exist on Supabase; ignore elsewhere.
      NULL;
    END;
  END LOOP;
END
$$;
