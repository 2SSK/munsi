-- =============================================================================
-- MIGRATION: 007_revoke_trigger_function_execute.sql
-- Phase 3.0 — Security hardening (Supabase advisor lint 0028)
-- Agent: backend-developer
-- Applied to the live project as: revoke_trigger_function_execute
-- =============================================================================
-- Postgres grants EXECUTE on every new function to PUBLIC, and PUBLIC includes
-- both the `anon` and `authenticated` roles. Five SECURITY DEFINER functions in
-- the public schema are trigger functions — they are only ever meant to run
-- from a trigger, never from a client — yet they were callable by an
-- unauthenticated caller via `/rest/v1/rpc/<fn>`:
--
--   public.handle_new_user()        (auth.users INSERT trigger)
--   public.handle_updated_at()      (BEFORE UPDATE trigger, 12 tables)
--   public.log_audit_event()        (AFTER INSERT trigger, audit_logs)
--   public.sync_person_balance()    (AFTER INSERT/UPDATE/DELETE, people)
--   public.sync_business_stats()    (AFTER INSERT/UPDATE/DELETE, businesses)
--
-- Trigger invocation does not check EXECUTE privilege, so revoking these does
-- not affect any trigger.
--
-- !! This migration by itself is INSUFFICIENT. It was applied first and the
-- !! advisor still reported the finding, because Supabase also applies
-- !!   ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO
-- !!   anon, authenticated, service_role
-- !! which leaves *explicit* `anon=X` / `authenticated=X` ACL entries that a
-- !! PUBLIC-only revoke does not remove. 008 completes the fix. Kept verbatim
-- !! so the local history matches what the live database actually ran.
-- =============================================================================

REVOKE EXECUTE ON FUNCTION public.handle_new_user()     FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_updated_at()   FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.log_audit_event()     FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.sync_person_balance() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.sync_business_stats() FROM PUBLIC;
