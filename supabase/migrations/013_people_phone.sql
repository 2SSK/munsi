-- =============================================================================
-- MIGRATION: 013_people_phone.sql
-- People — a phone number per person, for the call button on the detail screen
-- =============================================================================
-- The person detail header gains a call action (tel: link) and the add/edit
-- person sheets gain an optional "Phone" field. Nothing stored it yet.
--
-- `people.phone`
--   Free-form text as the user typed it (+91 98765 43210, 040-1234567, ...).
--   Not normalised or validated here: the dialer accepts all of these, and a
--   CHECK would reject legitimate local formats. Nullable: NULL = no phone,
--   which hides the call button.
--
-- Rollout: the app ships BEFORE this migration is applied. ApiPeopleService
-- reads with select('*') (never names the column) and, if a write naming
-- `phone` is rejected (PGRST204 / 42703), retries without it and stops
-- sending it for the session. So applying this late is safe, and once it is
-- applied phone starts persisting with no app change.
--
-- RLS: the existing people_owner policy (001) covers every column, so no
-- policy change. No index: phone is never filtered or joined on.
-- Idempotent: ADD COLUMN IF NOT EXISTS, so a re-run is a no-op.
-- =============================================================================

ALTER TABLE public.people
  ADD COLUMN IF NOT EXISTS phone text;

COMMENT ON COLUMN public.people.phone IS
  'Optional phone number as entered by the user (free-form). NULL = none; hides the call button.';
