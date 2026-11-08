-- =============================================================================
-- MIGRATION: 009_people_interest_columns.sql
-- Phase 3.5b — persists the ByajKhata (lend/borrow interest) flow built in 1.2
-- =============================================================================
-- Phase 1.2 built the whole interest + settle-up experience in the store and the
-- UI: a per-person monthly rate, `recomputeInterest()`, and a ledger that shows
-- accrued interest. Only the persistence was missing, so every write silently
-- dropped the interest fields. ApiPeopleService already reads and writes both
-- columns below, and the demo seed already INSERTs people.interest_rate — which
-- means the seed could not run against a database without this migration.
--
-- `people.interest_rate`
--   Monthly percentage, e.g. 2 = 2% per month. Nullable: NULL means "no rate
--   set", which is what the store's guard (recomputeInterest throws) checks
--   before accruing. numeric rather than float to match the money columns.
--
-- `people_transactions.category`
--   'principal' for a lent/borrowed movement, 'interest' for an accrual row
--   created by recomputeInterest(). Nullable: rows written before this
--   migration, and settle-up payments, have no category, and the app treats
--   NULL as principal.
--
-- NOT added: a separate `people_transactions.interest` amount column, which the
-- Phase 3.5 plan listed. The app's PersonTransaction has no such field — an
-- accrual stores the interest in `amount` and is distinguished by `category`,
-- so the extra column would be write-only dead schema. Recomputing the total
-- interest for a statement is SUM(amount) FILTER (WHERE category = 'interest').
--
-- No balance arithmetic changes. An accrual is an ordinary credit/debit row as
-- far as the sync_person_balance trigger is concerned, so the trigger needs no
-- category awareness and keeps working untouched.
-- =============================================================================

ALTER TABLE public.people
  ADD COLUMN IF NOT EXISTS interest_rate numeric(5,2);

ALTER TABLE public.people_transactions
  ADD COLUMN IF NOT EXISTS category text;

-- Constrain only once every existing row is NULL or valid, so the CHECK can be
-- added without a rewrite failing on pre-existing data.
ALTER TABLE public.people_transactions
  DROP CONSTRAINT IF EXISTS people_transactions_category_check;

ALTER TABLE public.people_transactions
  ADD CONSTRAINT people_transactions_category_check
  CHECK (category IS NULL OR category IN ('principal', 'interest'));

COMMENT ON COLUMN public.people.interest_rate IS
  'Monthly interest percentage applied to the outstanding balance (2 = 2%/month). NULL = no rate set.';

COMMENT ON COLUMN public.people_transactions.category IS
  'Ledger entry kind: principal = lent/borrowed movement, interest = accrual. NULL is treated as principal.';

-- Ledger reads filter/aggregate on category, and the people detail screen loads
-- a whole ledger per person, so this serves the hot path.
CREATE INDEX IF NOT EXISTS idx_people_transactions_person_category
  ON public.people_transactions (person_id, category);
