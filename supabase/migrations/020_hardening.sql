-- =============================================================================
-- MIGRATION: 020_hardening.sql
-- Advisor fixes, atomic account delete, idempotent interest accrual
-- =============================================================================
-- WHY
--   1. Supabase advisor findings.
--      a. pg_graphql exposes every public table to anon/authenticated via
--         /graphql/v1. The app never uses GraphQL (PostgREST + RPC only).
--      b. The five 002 RPCs are SECURITY DEFINER (they bypass RLS and rely only
--         on their own auth.uid() filter). The app doesn't call them; they
--         already filter by auth.uid(), so running them as the caller under
--         RLS changes nothing for a legitimate user.
--      c. anon holds Supabase's default grants on every table/sequence/
--         function in public. The app touches tables only while signed in;
--         edge functions use the caller's JWT or the service role; the
--         auth.users → handle_new_user trigger runs as its definer. With RLS
--         as the only wall, one policy mistake would be readable by anyone
--         holding the (public) anon key — remove the privilege outright.
--   2. Review H5: deleting an account cascaded its transactions but left the
--      OTHER leg of each transfer as a phantom in another account, and
--      orphaned the receipt objects in storage. delete_account() does the
--      whole thing in one transaction and returns what the client must clean
--      up (transaction ids for the store, object keys for storage).
--   3. Review M3: "Accrue interest" posted a row per tap. A per-person,
--      per-month unique key makes the second accrual fail (23505) instead of
--      double-charging. occurred_at can't be used (date_trunc on timestamptz
--      isn't immutable, and the month is the user's LOCAL month), so the
--      client stamps interest_month = local 'YYYY-MM'.
--
-- NOT DONE
--   Existing interest rows are not backfilled: duplicates may already exist
--   (that is the bug), and a backfill would fail on them. They keep
--   interest_month NULL, which the unique index ignores.
--
-- Idempotent: IF [NOT] EXISTS / CREATE OR REPLACE / re-runnable REVOKEs.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1a. Drop GraphQL
-- -----------------------------------------------------------------------------
DROP EXTENSION IF EXISTS pg_graphql;

-- -----------------------------------------------------------------------------
-- 1b. 002 RPCs → SECURITY INVOKER (search_path stays pinned to public)
-- -----------------------------------------------------------------------------
ALTER FUNCTION public.get_monthly_spending(integer, integer) SECURITY INVOKER;
ALTER FUNCTION public.get_dashboard_stats()                  SECURITY INVOKER;
ALTER FUNCTION public.recalculate_account_balance(uuid)      SECURITY INVOKER;
ALTER FUNCTION public.get_spending_trend(integer)            SECURITY INVOKER;
ALTER FUNCTION public.get_people_summary()                   SECURITY INVOKER;

ALTER FUNCTION public.get_monthly_spending(integer, integer) SET search_path TO 'public';
ALTER FUNCTION public.get_dashboard_stats()                  SET search_path TO 'public';
ALTER FUNCTION public.recalculate_account_balance(uuid)      SET search_path TO 'public';
ALTER FUNCTION public.get_spending_trend(integer)            SET search_path TO 'public';
ALTER FUNCTION public.get_people_summary()                   SET search_path TO 'public';

-- -----------------------------------------------------------------------------
-- 1c. No privileges for anon in public
-- -----------------------------------------------------------------------------
-- Functions: EXECUTE is granted to PUBLIC by default and anon inherits it, so
-- revoke from PUBLIC too — but only on our own functions, not on members of
-- an extension that happens to live in public (their grants belong to the
-- extension). Every RPC the app calls has an explicit authenticated grant
-- (008/010/015/018 and below); trigger functions don't need EXECUTE at fire
-- time.
REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;

DO $$
DECLARE
  v_fn regprocedure;
BEGIN
  FOR v_fn IN
    SELECT p.oid::regprocedure
      FROM pg_proc p
     WHERE p.pronamespace = 'public'::regnamespace
       AND NOT EXISTS (
         SELECT 1 FROM pg_depend d
          WHERE d.classid = 'pg_proc'::regclass
            AND d.objid = p.oid
            AND d.deptype = 'e'
       )
  LOOP
    EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', v_fn);
  END LOOP;
END $$;

-- Re-assert the app's RPC grants (no-ops when already present).
GRANT EXECUTE ON FUNCTION public.reorder_categories(jsonb)   TO authenticated;
GRANT EXECUTE ON FUNCTION public.restore_backup(jsonb)       TO authenticated;
GRANT EXECUTE ON FUNCTION public.account_balance_deltas()    TO authenticated;
GRANT EXECUTE ON FUNCTION public.person_net_balances()       TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_monthly_spending(integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_dashboard_stats()                  TO authenticated;
GRANT EXECUTE ON FUNCTION public.recalculate_account_balance(uuid)      TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_spending_trend(integer)            TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_people_summary()                   TO authenticated;

-- Future objects. Migrations run as postgres; Supabase also sets defaults for
-- supabase_admin, which postgres may not be allowed to alter — try, don't fail.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES    FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, PUBLIC;

DO $$
BEGIN
  ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public REVOKE ALL ON TABLES    FROM anon;
  ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
  ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, PUBLIC;
EXCEPTION
  WHEN insufficient_privilege OR undefined_object THEN
    RAISE NOTICE 'Skipped supabase_admin default privileges (%): %', SQLSTATE, SQLERRM;
END $$;

-- -----------------------------------------------------------------------------
-- 2. delete_account(p_account_id)
-- -----------------------------------------------------------------------------
-- In one transaction, as the caller (RLS applies):
--   * collect the account's transactions + the other (non-deleted) leg of each
--     of its transfers (same metadata->>'transfer_id', different account);
--   * collect their receipt object keys BEFORE anything is deleted;
--   * soft-delete the paired legs (their rows stay, like deleteTransfer);
--   * delete the attachments rows of all of them;
--   * delete the account — the FK cascade hard-deletes its own transactions,
--     so soft-deleting them first would only double the audit rows.
-- Returns one row: affected transaction ids, receipt object keys (bucket
-- 'attachments', the only one the app writes).
CREATE OR REPLACE FUNCTION public.delete_account(p_account_id uuid)
 RETURNS TABLE(transaction_ids uuid[], object_keys text[])
 LANGUAGE plpgsql
 VOLATILE
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid    uuid := (SELECT auth.uid());
  v_own    uuid[];
  v_paired uuid[];
  v_keys   text[];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  PERFORM 1 FROM public.accounts a
   WHERE a.id = p_account_id AND a.user_id = v_uid
     FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Account % not found', p_account_id USING ERRCODE = 'P0002';
  END IF;

  SELECT COALESCE(array_agg(t.id), '{}')
    INTO v_own
    FROM public.transactions t
   WHERE t.account_id = p_account_id
     AND t.user_id = v_uid;

  SELECT COALESCE(array_agg(t.id), '{}')
    INTO v_paired
    FROM public.transactions t
   WHERE t.user_id = v_uid
     AND t.account_id <> p_account_id
     AND t.is_deleted = false
     AND t.metadata->>'transfer_id' IN (
       SELECT o.metadata->>'transfer_id'
         FROM public.transactions o
        WHERE o.id = ANY (v_own)
          AND o.metadata->>'transfer_id' IS NOT NULL
     );

  SELECT COALESCE(array_agg(at.object_key), '{}')
    INTO v_keys
    FROM public.attachments at
   WHERE at.transaction_id = ANY (v_own || v_paired);

  UPDATE public.transactions
     SET is_deleted = true
   WHERE id = ANY (v_paired);

  DELETE FROM public.attachments
   WHERE transaction_id = ANY (v_own || v_paired);

  DELETE FROM public.accounts WHERE id = p_account_id;

  RETURN QUERY SELECT v_own || v_paired, v_keys;
END;
$function$;

COMMENT ON FUNCTION public.delete_account(uuid) IS
  'Delete the caller''s account atomically: cascades its transactions, soft-deletes the other leg of its transfers, removes their attachments rows. Returns affected transaction ids and receipt object keys for client cleanup. SECURITY INVOKER; RLS applies.';

REVOKE EXECUTE ON FUNCTION public.delete_account(uuid) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.delete_account(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. One interest accrual per person per (local) month
-- -----------------------------------------------------------------------------
ALTER TABLE public.people_transactions
  ADD COLUMN IF NOT EXISTS interest_month char(7);

ALTER TABLE public.people_transactions
  DROP CONSTRAINT IF EXISTS people_transactions_interest_month_check;
ALTER TABLE public.people_transactions
  ADD CONSTRAINT people_transactions_interest_month_check
  CHECK (interest_month IS NULL OR interest_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');

COMMENT ON COLUMN public.people_transactions.interest_month IS
  'Interest rows only: the local month (YYYY-MM) the accrual is for. Unique per person among interest rows; NULL on older rows.';

CREATE UNIQUE INDEX IF NOT EXISTS uq_people_transactions_interest_month
  ON public.people_transactions (person_id, interest_month)
  WHERE category = 'interest' AND interest_month IS NOT NULL;
