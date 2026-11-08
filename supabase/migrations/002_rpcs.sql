-- =============================================================================
-- MIGRATION: 002_rpcs.sql
-- Phase 2 — Server-side RPC functions for Munsi finance app
-- Agent: backend-dev
-- =============================================================================
-- RPC functions created:
--   get_monthly_spending(year, month) — per-category spending totals
--   get_dashboard_stats() — headline income/expenses/balance for home screen
--   recalculate_account_balance(account_id) — repair/consistency tool
--   get_spending_trend(months) — monthly income/expense chart data
--   get_people_summary() — outstanding lend/borrow totals per person
-- =============================================================================

-- -----------------------------------------------------------------------------
-- FUNCTION: get_monthly_spending
-- Returns per-category spending totals for a given year/month
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_monthly_spending(p_year integer, p_month integer)
 RETURNS TABLE(category_id uuid, category_name text, total_amount numeric, transaction_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    c.id                    AS category_id,
    c.name                  AS category_name,
    COALESCE(SUM(t.amount), 0)  AS total_amount,
    COUNT(t.id)             AS transaction_count
  FROM categories c
  LEFT JOIN transactions t
    ON  t.category_id = c.id
    AND t.user_id     = (SELECT auth.uid())
    AND t.is_deleted  = FALSE
    AND t.type        = 'expense'
    AND EXTRACT(YEAR  FROM t.occurred_at) = p_year
    AND EXTRACT(MONTH FROM t.occurred_at) = p_month
  WHERE
    (c.user_id = (SELECT auth.uid()) OR c.user_id IS NULL)
    AND c.deleted_at IS NULL
  GROUP BY c.id, c.name
  ORDER BY total_amount DESC;
$function$;

GRANT EXECUTE ON FUNCTION public.get_monthly_spending TO authenticated;

-- -----------------------------------------------------------------------------
-- FUNCTION: get_dashboard_stats
-- Returns headline income/expenses/balance for home screen
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_dashboard_stats()
 RETURNS TABLE(total_income numeric, total_expenses numeric, net_balance numeric, active_accounts bigint, transactions_this_month bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH current_month AS (
    SELECT
      COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END), 0) AS income,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expenses,
      COUNT(*) AS tx_count
    FROM transactions
    WHERE
      user_id    = (SELECT auth.uid())
      AND is_deleted = FALSE
      AND EXTRACT(YEAR  FROM occurred_at) = EXTRACT(YEAR  FROM NOW())
      AND EXTRACT(MONTH FROM occurred_at) = EXTRACT(MONTH FROM NOW())
  ),
  accounts_summary AS (
    SELECT COUNT(*) AS active_count
    FROM accounts
    WHERE user_id = (SELECT auth.uid()) AND is_active = TRUE
  )
  SELECT
    cm.income,
    cm.expenses,
    cm.income - cm.expenses AS net_balance,
    acs.active_count,
    cm.tx_count
  FROM current_month cm, accounts_summary acs;
$function$;

GRANT EXECUTE ON FUNCTION public.get_dashboard_stats TO authenticated;

-- -----------------------------------------------------------------------------
-- FUNCTION: recalculate_account_balance
-- Repair tool to recalculate account balance from transaction history
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recalculate_account_balance(p_account_id uuid)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_balance NUMERIC;
  v_user_id UUID;
BEGIN
  -- Ensure the account belongs to the calling user
  SELECT user_id INTO v_user_id FROM accounts WHERE id = p_account_id;
  IF v_user_id IS DISTINCT FROM (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT
    COALESCE(SUM(
      CASE
        WHEN type = 'income'   THEN  amount
        WHEN type = 'expense'  THEN -amount
        WHEN type = 'transfer' THEN  0
        ELSE 0
      END
    ), 0)
  INTO v_balance
  FROM transactions
  WHERE account_id = p_account_id
    AND is_deleted = FALSE;

  UPDATE accounts SET balance = v_balance WHERE id = p_account_id;
  RETURN v_balance;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.recalculate_account_balance TO authenticated;

-- -----------------------------------------------------------------------------
-- FUNCTION: get_spending_trend
-- Returns monthly income/expense chart data for the past N months
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_spending_trend(p_months integer DEFAULT 6)
 RETURNS TABLE(year integer, month integer, income numeric, expenses numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH months AS (
    SELECT
      EXTRACT(YEAR  FROM gs)::INT AS year,
      EXTRACT(MONTH FROM gs)::INT AS month
    FROM generate_series(
      date_trunc('month', NOW()) - (p_months - 1) * INTERVAL '1 month',
      date_trunc('month', NOW()),
      '1 month'
    ) gs
  )
  SELECT
    m.year,
    m.month,
    COALESCE(SUM(CASE WHEN t.type = 'income'  THEN t.amount ELSE 0 END), 0) AS income,
    COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0) AS expenses
  FROM months m
  LEFT JOIN transactions t
    ON  t.user_id    = (SELECT auth.uid())
    AND t.is_deleted = FALSE
    AND EXTRACT(YEAR  FROM t.occurred_at) = m.year
    AND EXTRACT(MONTH FROM t.occurred_at) = m.month
  GROUP BY m.year, m.month
  ORDER BY m.year, m.month;
$function$;

GRANT EXECUTE ON FUNCTION public.get_spending_trend TO authenticated;

-- -----------------------------------------------------------------------------
-- FUNCTION: get_people_summary
-- Returns outstanding lend/borrow totals per person
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_people_summary()
 RETURNS TABLE(person_id uuid, person_name text, total_lent numeric, total_borrowed numeric, net_balance numeric, last_transaction timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    p.id                         AS person_id,
    p.name                       AS person_name,
    COALESCE(SUM(CASE WHEN pt.type = 'lent'     THEN pt.amount ELSE 0 END), 0) AS total_lent,
    COALESCE(SUM(CASE WHEN pt.type = 'borrowed' THEN pt.amount ELSE 0 END), 0) AS total_borrowed,
    p.balance                    AS net_balance,
    MAX(pt.occurred_at)          AS last_transaction
  FROM people p
  LEFT JOIN people_transactions pt ON pt.person_id = p.id
  WHERE p.user_id = (SELECT auth.uid())
  GROUP BY p.id, p.name, p.balance
  ORDER BY ABS(p.balance) DESC;
$function$;

GRANT EXECUTE ON FUNCTION public.get_people_summary TO authenticated;
