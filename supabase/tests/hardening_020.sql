-- =============================================================================
-- 020_hardening acceptance check
-- =============================================================================
-- Proves, for migration 020:
--   1. anon has no access to public tables (SELECT on transactions is denied);
--      pg_graphql is gone; the 002 RPCs are SECURITY INVOKER.
--   2. delete_account() deletes the account, soft-deletes the OTHER leg of a
--      transfer in another account, removes the attachments rows, and returns
--      both leg ids and the receipt object key.
--   3. A second interest row for the same person + interest_month fails with
--      unique_violation.
--
-- Runs entirely inside a transaction that is ROLLED BACK — it changes nothing.
-- Run it in the Supabase SQL editor (or via the Supabase MCP execute_sql) as
-- the default postgres role, like rls_isolation.sql. Fixtures are created as
-- a real user (the first profile) by impersonating `authenticated`.
--
-- Expected output: NOTICE lines ending in "020 hardening: PASS".
-- Any failure RAISEs an EXCEPTION naming the check.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_owner     uuid;
  v_count     bigint;
  v_acc_a     uuid;
  v_acc_b     uuid;
  v_out       uuid;
  v_in        uuid;
  v_transfer  text := gen_random_uuid()::text;
  v_key       text;
  v_ids       uuid[];
  v_keys      text[];
  v_deleted   boolean;
  v_person    uuid;
BEGIN
  SELECT id INTO v_owner FROM public.profiles ORDER BY created_at LIMIT 1;
  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'No profiles exist; sign in to the app once first.';
  END IF;
  RAISE NOTICE 'Owner %', v_owner;

  -- ---- 1. Advisor fixes (as postgres) ----------------------------------------
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_graphql') THEN
    RAISE EXCEPTION 'FAIL: pg_graphql is still installed';
  END IF;
  RAISE NOTICE 'pg_graphql : not installed  ✓';

  SELECT count(*) INTO v_count
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname IN ('get_monthly_spending', 'get_dashboard_stats',
                     'recalculate_account_balance', 'get_spending_trend',
                     'get_people_summary')
     AND (prosecdef OR NOT ('search_path=public' = ANY (coalesce(proconfig, '{}'))));
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL: % of the 002 RPCs are still SECURITY DEFINER or lost their search_path', v_count;
  END IF;
  RAISE NOTICE '002 RPCs : SECURITY INVOKER, search_path pinned  ✓';

  -- ---- 1c. anon is denied ----------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  SET LOCAL ROLE anon;
  BEGIN
    SELECT count(*) INTO v_count FROM public.transactions;
    RAISE EXCEPTION 'FAIL: anon could select from public.transactions (% rows visible)', v_count;
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'anon select transactions : denied (%)  ✓', SQLSTATE;
  END;
  BEGIN
    PERFORM public.delete_account(gen_random_uuid());
    RAISE EXCEPTION 'FAIL: anon could execute delete_account';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'anon execute delete_account : denied (%)  ✓', SQLSTATE;
  END;
  RESET ROLE;

  -- ---- 2. delete_account (as the owner) --------------------------------------
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  INSERT INTO public.accounts (user_id, name, type) VALUES (v_owner, 'hardening-020 A', 'cash')
    RETURNING id INTO v_acc_a;
  INSERT INTO public.accounts (user_id, name, type) VALUES (v_owner, 'hardening-020 B', 'bank')
    RETURNING id INTO v_acc_b;

  INSERT INTO public.transactions (user_id, account_id, type, amount, description, metadata)
  VALUES (v_owner, v_acc_a, 'transfer', 100, 'hardening-020 out',
          jsonb_build_object('transfer_id', v_transfer, 'transfer_direction', 'out'))
  RETURNING id INTO v_out;
  INSERT INTO public.transactions (user_id, account_id, type, amount, description, metadata)
  VALUES (v_owner, v_acc_b, 'transfer', 100, 'hardening-020 in',
          jsonb_build_object('transfer_id', v_transfer, 'transfer_direction', 'in'))
  RETURNING id INTO v_in;

  v_key := v_owner::text || '/' || v_out::text || '/receipt.jpg';
  INSERT INTO public.attachments (user_id, transaction_id, object_key)
  VALUES (v_owner, v_out, v_key);

  SELECT r.transaction_ids, r.object_keys INTO v_ids, v_keys
    FROM public.delete_account(v_acc_a) r;

  IF NOT (v_out = ANY (v_ids) AND v_in = ANY (v_ids)) THEN
    RAISE EXCEPTION 'FAIL: delete_account returned % (expected both legs % and %)', v_ids, v_out, v_in;
  END IF;
  IF NOT (v_key = ANY (v_keys)) THEN
    RAISE EXCEPTION 'FAIL: delete_account returned keys % (expected %)', v_keys, v_key;
  END IF;
  RAISE NOTICE 'delete_account : returned both legs and the receipt key  ✓';

  IF EXISTS (SELECT 1 FROM public.accounts WHERE id = v_acc_a) THEN
    RAISE EXCEPTION 'FAIL: account A still exists';
  END IF;
  IF EXISTS (SELECT 1 FROM public.transactions WHERE id = v_out) THEN
    RAISE EXCEPTION 'FAIL: the out leg (account A) still exists';
  END IF;
  SELECT is_deleted INTO v_deleted FROM public.transactions WHERE id = v_in;
  IF v_deleted IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'FAIL: the in leg in account B is not soft-deleted (is_deleted = %)', v_deleted;
  END IF;
  IF EXISTS (SELECT 1 FROM public.attachments WHERE object_key = v_key) THEN
    RAISE EXCEPTION 'FAIL: the attachments row survived';
  END IF;
  RAISE NOTICE 'delete_account : account + out leg gone, in leg soft-deleted, attachment row gone  ✓';

  BEGIN
    PERFORM public.delete_account(v_acc_a);
    RAISE EXCEPTION 'FAIL: deleting a missing account succeeded';
  EXCEPTION WHEN no_data_found THEN
    RAISE NOTICE 'delete_account : missing account → P0002  ✓';
  END;

  -- ---- 3. One interest row per person per month -------------------------------
  INSERT INTO public.people (user_id, name) VALUES (v_owner, 'hardening-020 person')
    RETURNING id INTO v_person;

  INSERT INTO public.people_transactions
    (user_id, person_id, description, amount, type, category, interest_month)
  VALUES (v_owner, v_person, 'Interest 1', 10, 'debit', 'interest', '2099-01');

  BEGIN
    INSERT INTO public.people_transactions
      (user_id, person_id, description, amount, type, category, interest_month)
    VALUES (v_owner, v_person, 'Interest 2', 10, 'debit', 'interest', '2099-01');
    RAISE EXCEPTION 'FAIL: a second interest row for the same month was accepted';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'interest_month : duplicate month rejected (%)  ✓', SQLSTATE;
  END;

  -- Other months and principal rows are unaffected.
  INSERT INTO public.people_transactions
    (user_id, person_id, description, amount, type, category, interest_month)
  VALUES (v_owner, v_person, 'Interest next month', 10, 'debit', 'interest', '2099-02');
  INSERT INTO public.people_transactions
    (user_id, person_id, description, amount, type, category)
  VALUES (v_owner, v_person, 'Principal', 10, 'debit', 'principal'),
         (v_owner, v_person, 'Principal again', 10, 'debit', 'principal');
  RAISE NOTICE 'interest_month : next month and principal rows accepted  ✓';

  RESET ROLE;
  RAISE NOTICE '020 hardening: PASS';
END $$;

ROLLBACK;
