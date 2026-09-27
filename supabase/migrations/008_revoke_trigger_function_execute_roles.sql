-- =============================================================================
-- MIGRATION: 008_revoke_trigger_function_execute_roles.sql
-- Phase 3.0 — Security hardening: completes 007 (advisor lint 0028/0029)
-- Agent: backend-developer
-- Applied to the live project as: revoke_trigger_function_execute_roles
-- =============================================================================
-- 007 removed the `PUBLIC` ACL entry from the five trigger-only SECURITY
-- DEFINER functions, but the advisor still flagged all of them. The reason:
-- Supabase's default privileges grant EXECUTE to each role *explicitly*, so
--
--   has_function_privilege('anon', 'public.handle_updated_at()', 'EXECUTE')
--
-- still returned true after 007. `anon` and `authenticated` therefore have to
-- be revoked by name as well as `PUBLIC`.
--
-- Revoked (trigger-only, never called by the app):
--   public.handle_new_user()      auth.users INSERT trigger
--   public.handle_updated_at()    BEFORE UPDATE trigger, 12 tables
--   public.log_audit_event()      AFTER INSERT trigger -> audit_logs
--   public.sync_person_balance()  people.balance / transaction_count trigger
--   public.sync_business_stats()  business denormalized stat trigger
--
-- `postgres` (owner) and `service_role` keep EXECUTE, so server-side and admin
-- callers are unaffected. Trigger invocation ignores EXECUTE, so no trigger
-- breaks — verified live: all 20 app triggers remain attached and enabled.
--
-- The five read-model RPCs from 002 keep EXECUTE for `authenticated` only: the
-- app calls them deliberately, and each scopes its own rows with
-- `(SELECT auth.uid())`. They remain `SECURITY DEFINER`, so lint 0029
-- intentionally still reports them.
-- =============================================================================

REVOKE EXECUTE ON FUNCTION public.handle_new_user()     FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_updated_at()   FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_audit_event()     FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_person_balance() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_business_stats() FROM PUBLIC, anon, authenticated;

-- Explicit re-grant to the app-facing read-model RPCs so this migration can
-- never accidentally strip a privilege the app needs.
GRANT EXECUTE ON FUNCTION public.get_dashboard_stats()            TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_monthly_spending(integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_people_summary()             TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_spending_trend(integer)      TO authenticated;
GRANT EXECUTE ON FUNCTION public.recalculate_account_balance(uuid) TO authenticated;
