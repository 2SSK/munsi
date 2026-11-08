-- =============================================================================
-- RLS cross-user isolation check (ROADMAP Phase 3 acceptance)
-- =============================================================================
-- Proves that a different signed-in user can neither READ nor WRITE another
-- user's rows. Runs entirely inside a transaction that is ROLLED BACK — it
-- changes nothing. Run it in the Supabase SQL editor (or via the Supabase MCP
-- execute_sql) as the default postgres role.
--
-- How: impersonate `authenticated` with a JWT whose `sub` is a random UUID
-- that owns no data ("intruder"), assert every per-user table looks empty and
-- that writing into the real owner's account is rejected; then impersonate
-- the real owner and assert their data is visible (so the check isn't
-- passing vacuously).
--
-- Expected output: a series of NOTICE lines ending in
--   "RLS isolation: PASS (...)"
-- Any isolation failure RAISEs an EXCEPTION naming the table.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_owner     uuid;
  v_intruder  uuid := gen_random_uuid();
  v_account   uuid;
  v_count     bigint;
  v_tbl       text;
  -- Per-user tables (owner column = user_id; profiles uses id).
  v_tables    text[] := ARRAY[
    'accounts', 'transactions', 'people', 'people_transactions',
    'businesses', 'business_transactions', 'attachments', 'budgets',
    'recurring_transactions'
  ];
BEGIN
  -- Pick a real owner who has at least one account.
  SELECT user_id, id INTO v_owner, v_account
    FROM public.accounts ORDER BY created_at LIMIT 1;
  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'No accounts exist; create one in the app first.';
  END IF;
  RAISE NOTICE 'Owner %, intruder %', v_owner, v_intruder;

  -- ---- As the intruder --------------------------------------------------------
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_intruder, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  FOREACH v_tbl IN ARRAY v_tables LOOP
    EXECUTE format('SELECT count(*) FROM public.%I', v_tbl) INTO v_count;
    IF v_count <> 0 THEN
      RAISE EXCEPTION 'ISOLATION FAILURE: intruder can read % row(s) of %', v_count, v_tbl;
    END IF;
    RAISE NOTICE 'read  % : 0 rows visible to intruder  ✓', v_tbl;
  END LOOP;

  SELECT count(*) INTO v_count FROM public.profiles WHERE id = v_owner;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'ISOLATION FAILURE: intruder can read the owner''s profile';
  END IF;
  RAISE NOTICE 'read  profiles : owner profile hidden  ✓';

  -- Categories: system rows (user_id IS NULL) are readable by design; the
  -- owner's own categories must not be.
  SELECT count(*) INTO v_count FROM public.categories WHERE user_id = v_owner;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'ISOLATION FAILURE: intruder can read % owner categories', v_count;
  END IF;
  RAISE NOTICE 'read  categories : owner rows hidden (system rows visible by design)  ✓';

  -- Writes: insert a transaction into the owner's account, claiming the owner.
  BEGIN
    INSERT INTO public.transactions (user_id, account_id, type, amount, description)
    VALUES (v_owner, v_account, 'expense', 1, 'rls-check');
    RAISE EXCEPTION 'ISOLATION FAILURE: intruder inserted into the owner''s transactions';
  EXCEPTION WHEN insufficient_privilege OR check_violation OR foreign_key_violation THEN
    RAISE NOTICE 'write transactions as owner : rejected (%)  ✓', SQLSTATE;
  END;

  -- Updates/deletes on the owner's rows affect nothing.
  UPDATE public.accounts SET name = 'pwned' WHERE id = v_account;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'ISOLATION FAILURE: intruder updated the owner''s account';
  END IF;
  DELETE FROM public.accounts WHERE id = v_account;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'ISOLATION FAILURE: intruder deleted the owner''s account';
  END IF;
  RAISE NOTICE 'update/delete owner account : 0 rows affected  ✓';

  -- ---- As the owner (non-vacuous check) ---------------------------------------
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_count FROM public.accounts;
  IF v_count = 0 THEN
    RAISE EXCEPTION 'Owner sees no accounts — the check would be vacuous';
  END IF;
  RAISE NOTICE 'owner sees % account(s)  ✓', v_count;

  RAISE NOTICE 'RLS isolation: PASS (% tables + profiles + categories + writes)', array_length(v_tables, 1);
END $$;

ROLLBACK;
