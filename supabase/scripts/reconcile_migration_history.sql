-- =============================================================================
-- Reconcile supabase_migrations.schema_migrations with supabase/migrations/
-- =============================================================================
-- WHY
--   Some migrations were applied through the Supabase MCP (apply_migration),
--   which records a timestamp version (e.g. 20261018…) with the given name.
--   The CLI (`supabase db push`, used by CI) matches versions to the file
--   prefixes (001, 002, …). Without reconciling, `db push` would treat every
--   file as unapplied and try to re-run them all.
--
-- WHAT (one transaction)
--   1. Record every local file version (001 … 021) as applied, if missing.
--   2. Delete history rows whose version is not a local file version BUT whose
--      name matches a local file (the MCP-applied duplicates).
--   3. Abort if any remaining row matches no local file — an unknown
--      migration needs a human decision, so nothing is changed.
--
-- ONLY run this when every local migration is actually applied on the
-- database (verify first with the inspection query below).
--
-- Run: Supabase SQL editor, or the Supabase MCP `execute_sql`. Afterwards
-- `supabase migration list` shows Local = Remote for every row.
-- Regenerate when new migration files are added (scripts/…: this file lists
-- the files that existed when it was written).
-- =============================================================================

-- Inspect first (read-only):
--   SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version;

BEGIN;

CREATE TEMP TABLE local_migrations (version text PRIMARY KEY, name text NOT NULL) ON COMMIT DROP;
INSERT INTO local_migrations (version, name) VALUES
    ('001', 'init_schema'),
    ('002', 'rpcs'),
    ('003', 'storage_policies'),
    ('004', 'seed_default_categories'),
    ('005', 'fix_search_path_and_missing_fk_indexes'),
    ('006', 'realtime_replica_identity'),
    ('007', 'revoke_trigger_function_execute'),
    ('008', 'revoke_trigger_function_execute_roles'),
    ('009', 'people_interest_columns'),
    ('010', 'reorder_categories_rpc'),
    ('011', 'accounts_credit_limit'),
    ('012', 'business_shared_categories'),
    ('013', 'people_phone'),
    ('014', 'resync_person_balance'),
    ('015', 'restore_backup'),
    ('016', 'attachments_transaction_owner'),
    ('017', 'feedback'),
    ('018', 'balance_aggregates'),
    ('019', 'ledger_fk_ownership'),
    ('020', 'hardening'),
    ('021', 'more_default_categories');

-- 1. Local versions recorded as applied.
INSERT INTO supabase_migrations.schema_migrations (version, name)
SELECT l.version, l.name
FROM local_migrations l
WHERE NOT EXISTS (
  SELECT 1 FROM supabase_migrations.schema_migrations s WHERE s.version = l.version
);

-- 2. Drop MCP duplicates (same name as a local file, non-local version).
DELETE FROM supabase_migrations.schema_migrations s
WHERE s.version NOT IN (SELECT version FROM local_migrations)
  AND (
    s.name IN (SELECT name FROM local_migrations)
    OR s.name IN (SELECT version || '_' || name FROM local_migrations)
  );

-- 3. Anything left that isn't a local file? Stop.
DO $$
DECLARE v_unknown text;
BEGIN
  SELECT string_agg(version || ' ' || coalesce(name, '?'), ', ')
    INTO v_unknown
  FROM supabase_migrations.schema_migrations
  WHERE version NOT IN (SELECT version FROM local_migrations);
  IF v_unknown IS NOT NULL THEN
    RAISE EXCEPTION 'Unknown history rows (not in supabase/migrations): % — nothing changed', v_unknown;
  END IF;
END $$;

SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version;

COMMIT;
