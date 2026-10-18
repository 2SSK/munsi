-- =============================================================================
-- MIGRATION: 017_feedback.sql
-- Feedback — in-app feedback (rating, type, message) with device context
-- =============================================================================
-- WHY
--   Settings → Feedback only logged to the console. The app now saves each
--   submission here (feedbackService), then asks the `feedback-notify` Edge
--   Function to email the owner. Email is best-effort; this row is the record.
--
-- WHAT
--   public.feedback, one row per submission:
--     * user_id    — defaults to auth.uid(); the caller never has to send it.
--     * email      — defaults to the signed-in user's JWT email claim. The app
--                    also sends the session email; the Edge Function replies to
--                    the email verified by auth.getUser(), not this column.
--     * rating     — optional 1–5 stars (NULL = not rated).
--     * type       — bug / idea / praise / other.
--     * message    — 1..4000 characters.
--     * app_version, platform, os_version, device, locale — context for
--       triage; length-capped so a modified client can't store blobs.
--
--   user_id ON DELETE CASCADE (not SET NULL):
--     * user_id is NOT NULL, so SET NULL would make deleting a profile fail.
--     * A row carries personal data (email, device, free text). When a user
--       deletes their account, their feedback should go with it, like every
--       other user-owned table in 001.
--
-- RLS (enabled + forced)
--   authenticated may INSERT rows for themselves and SELECT their own rows
--   (needed for insert ... returning). No UPDATE / DELETE policy: submitted
--   feedback is immutable from the client. The Edge Function reads with the
--   service role, which bypasses RLS.
--
-- INDEXES
--   (user_id, created_at DESC) — RLS column + the Edge Function's per-user
--   "how many in the last hour" rate-limit count.
--   (created_at DESC)          — the owner browsing newest feedback.
--
-- Idempotent: IF NOT EXISTS everywhere; the policies are dropped and recreated.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.feedback (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL DEFAULT auth.uid()
                           REFERENCES public.profiles(id) ON DELETE CASCADE,
  email        text        DEFAULT (auth.jwt() ->> 'email'),
  rating       smallint    CHECK (rating BETWEEN 1 AND 5),
  type         text        NOT NULL CHECK (type IN ('bug', 'idea', 'praise', 'other')),
  message      text        NOT NULL CHECK (char_length(message) BETWEEN 1 AND 4000),
  app_version  text        CHECK (char_length(app_version) <= 64),
  platform     text        CHECK (char_length(platform) <= 32),
  os_version   text        CHECK (char_length(os_version) <= 64),
  device       text        CHECK (char_length(device) <= 128),
  locale       text        CHECK (char_length(locale) <= 35),
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT feedback_email_length CHECK (char_length(email) <= 320)
);

COMMENT ON TABLE public.feedback IS
  'In-app feedback from Settings → Feedback. Insert/select own rows only; immutable from the client. The feedback-notify Edge Function emails the owner.';
COMMENT ON COLUMN public.feedback.rating IS 'Optional star rating 1–5; NULL = not rated.';
COMMENT ON COLUMN public.feedback.email IS 'Submitter email (JWT claim by default). Informational; replies use the auth-verified address.';
COMMENT ON COLUMN public.feedback.device IS 'Device model where available without extra native modules (Android manufacturer + model, iOS idiom).';

ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "feedback_insert_own" ON public.feedback;
CREATE POLICY "feedback_insert_own" ON public.feedback FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "feedback_select_own" ON public.feedback;
CREATE POLICY "feedback_select_own" ON public.feedback FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Belt and braces: no policy allows these, but don't leave the grants around.
REVOKE UPDATE, DELETE, TRUNCATE ON public.feedback FROM anon, authenticated;
REVOKE ALL ON public.feedback FROM anon;

CREATE INDEX IF NOT EXISTS idx_feedback_user_created
  ON public.feedback (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_created
  ON public.feedback (created_at DESC);
