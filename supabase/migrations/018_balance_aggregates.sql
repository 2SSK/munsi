-- =============================================================================
-- MIGRATION: 018_balance_aggregates.sql
-- Performance — all-time balances without downloading the history
-- =============================================================================
-- WHY
--   The Personal store used to fetch EVERY transaction on launch and after
--   every write, only because account balances (opening balance + Σ income −
--   Σ expense ± transfers) need all-time data. Lists only need a few months,
--   so the app now loads a month window and asks the database for the sums.
--   Same for People: the list netted every ledger row client-side.
--
--   Both full scans were also silently truncated at PostgREST's max_rows
--   (1000 on hosted Supabase), so balances were wrong past 1000 rows.
--
-- WHAT
--   1. account_balance_deltas(): per account, Σ signed amounts of non-deleted
--      transactions. Sign matches the client (features/personal/utils
--      transactionNetDelta): income and transfer legs with
--      metadata.transfer_direction = 'in' add; expenses and outgoing legs
--      (or legacy legs with no direction) subtract.
--   2. person_net_balances(): per person, Σ(debit) − Σ(credit) — the APP sign
--      (positive = they owe you), i.e. −people.balance. Computed from the
--      ledger rather than read from people.balance, so it never depends on the
--      sync_person_balance trigger being healthy (see 014).
--
-- SECURITY
--   SECURITY INVOKER + FORCE RLS on both tables: the functions see exactly the
--   caller's rows. The explicit `user_id = (SELECT auth.uid())` filter is not
--   the security boundary (RLS is); it lets the planner use the user_id-led
--   indexes and caches auth.uid() once per statement.
--   EXECUTE is revoked from PUBLIC/anon BY NAME (Supabase grants each role
--   explicitly — same trap as 007/008/010) and granted to authenticated.
--
-- INDEXES
--   No new index. transactions already has
--     idx_transactions_user_occurred_at (user_id, occurred_at DESC) WHERE NOT is_deleted
--   (001) — it serves both the windowed list query (user_id + occurred_at
--   range) and this aggregate's user filter. people_transactions has
--   idx_people_transactions_user_id (user_id, occurred_at DESC) (001).
--
-- Idempotent (CREATE OR REPLACE). Clients fall back to a client-side
-- computation while this is not applied (PGRST202), so order of deploy
-- doesn't matter.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.account_balance_deltas()
 RETURNS TABLE(account_id uuid, net numeric)
 LANGUAGE sql
 STABLE
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
  SELECT t.account_id,
         SUM(
           CASE
             WHEN t.type = 'income' THEN t.amount
             WHEN t.type = 'transfer'
                  AND COALESCE(t.metadata->>'transfer_direction', 'out') = 'in' THEN t.amount
             ELSE -t.amount
           END
         )::numeric(18,2) AS net
    FROM public.transactions t
   WHERE t.user_id = (SELECT auth.uid())
     AND t.is_deleted = false
   GROUP BY t.account_id;
$function$;

COMMENT ON FUNCTION public.account_balance_deltas() IS
  'All-time signed sum per account of the caller''s non-deleted transactions (balance = accounts.balance + net). SECURITY INVOKER; RLS applies.';

REVOKE EXECUTE ON FUNCTION public.account_balance_deltas() FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.account_balance_deltas() TO authenticated;


CREATE OR REPLACE FUNCTION public.person_net_balances()
 RETURNS TABLE(person_id uuid, net numeric)
 LANGUAGE sql
 STABLE
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
  SELECT pt.person_id,
         SUM(CASE WHEN pt.type = 'debit' THEN pt.amount ELSE -pt.amount END)::numeric(18,2) AS net
    FROM public.people_transactions pt
   WHERE pt.user_id = (SELECT auth.uid())
   GROUP BY pt.person_id;
$function$;

COMMENT ON FUNCTION public.person_net_balances() IS
  'Net per person in the app sign (positive = they owe you) from the caller''s ledger rows. SECURITY INVOKER; RLS applies.';

REVOKE EXECUTE ON FUNCTION public.person_net_balances() FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.person_net_balances() TO authenticated;
