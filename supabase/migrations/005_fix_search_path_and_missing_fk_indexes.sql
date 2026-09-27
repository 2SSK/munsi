-- =============================================================================
-- MIGRATION: 005_fix_search_path_and_missing_fk_indexes.sql
-- Phase 3.0 — Reconstructed local record of live migration
--             20260313171913_fix_search_path_and_missing_fk_indexes
-- Agent: backend-developer
-- =============================================================================
-- This file exists so the local migration history matches the live database.
-- It is fully idempotent: applying it to the live project is a no-op, and it is
-- safe to run against a fresh database created from 001–004.
--
-- Two hardening fixes, both verified against the live project:
--
-- 1. public.handle_updated_at() was created in 001 as a plain plpgsql function
--    with no SECURITY DEFINER and no pinned search_path. It is SECURITY
--    DEFINER now with `search_path = public` so a trigger firing cannot be
--    influenced by a caller-controlled search_path (CVE-class definer risk).
--
-- 2. Four foreign-key columns had no supporting index. Postgres does not index
--    the referencing side of a FK, so joins and RLS-scoped lookups on those
--    columns were doing sequential scans:
--      transactions.category_id
--      budgets.category_id
--      recurring_transactions.account_id
--      recurring_transactions.category_id
-- =============================================================================

-- -----------------------------------------------------------------------------
-- FIX 1: pin search_path on the updated_at trigger function
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$;

-- -----------------------------------------------------------------------------
-- FIX 2: index the unindexed foreign-key columns
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_transactions_category_id
  ON public.transactions (category_id);

CREATE INDEX IF NOT EXISTS idx_budgets_category_id
  ON public.budgets (category_id);

CREATE INDEX IF NOT EXISTS idx_recurring_transactions_account_id
  ON public.recurring_transactions (account_id);

CREATE INDEX IF NOT EXISTS idx_recurring_transactions_category_id
  ON public.recurring_transactions (category_id);
