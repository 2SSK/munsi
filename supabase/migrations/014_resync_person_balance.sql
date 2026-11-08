-- =============================================================================
-- MIGRATION: 014_resync_person_balance.sql
-- People — re-assert the balance trigger and backfill people.balance
-- =============================================================================
-- WHY
--   A person with ledger rows "Payment received +5" (credit) and "Gift -100"
--   (debit) showed "All settled ₹0.00". The app re-fetches the person after
--   every write and reads people.balance straight from the row, so a 0 there
--   means the stored column was 0 — the trigger that maintains it did not
--   produce SUM(credit) - SUM(debit) = -95 on the live project. The local
--   history hints the live function has drifted from 001: 007 records
--   sync_person_balance as SECURITY DEFINER (001 does not), the demo seed
--   calls the trigger "set_people_balance", and 002's get_people_summary still
--   sums the pre-001 'lent'/'borrowed' types.
--
--   The app no longer depends on this for the detail screen (it derives the
--   net from the loaded ledger), but the People list and settle-up totals on
--   cold start still read people.balance, so the column has to be right.
--
-- WHAT
--   1. CREATE OR REPLACE the function with 001's arithmetic, pinned the same
--      way 005 pinned handle_updated_at (SECURITY DEFINER, search_path=public).
--   2. Re-create trg_sync_person_balance so it is attached exactly once.
--   3. Backfill balance + transaction_count for every person from the ledger.
--   4. Re-apply 008's EXECUTE revoke (trigger-only function).
--
-- SIGN (unchanged, deliberately)
--   people.balance = SUM(credit) - SUM(debit), where credit = "they gave you"
--   and debit = "you gave them". Positive = YOU owe THEM. The app's convention
--   is the opposite (positive = they owe you); ApiPeopleService.toPerson()
--   negates the column on read. Changing the sign here instead would make the
--   client correct only after this migration is applied, so the storage sign
--   stays as 001 defined it.
--
-- Interest rows (people_transactions.category = 'interest', 009) are ordinary
-- credit/debit rows here, as 009 intended — no category awareness needed.
--
-- Idempotent: safe to re-run; on a healthy database the backfill rewrites the
-- same values.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.sync_person_balance()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_person_id uuid;
BEGIN
  v_person_id := COALESCE(NEW.person_id, OLD.person_id);

  UPDATE public.people
  SET
    balance = (
      SELECT COALESCE(SUM(CASE WHEN type = 'credit' THEN amount ELSE -amount END), 0)
      FROM public.people_transactions
      WHERE person_id = v_person_id
    ),
    transaction_count = (
      SELECT COUNT(*) FROM public.people_transactions WHERE person_id = v_person_id
    ),
    updated_at = NOW()
  WHERE id = v_person_id;

  -- An UPDATE that moves a row to another person must resync the old one too.
  IF TG_OP = 'UPDATE' AND OLD.person_id IS DISTINCT FROM NEW.person_id THEN
    UPDATE public.people
    SET
      balance = (
        SELECT COALESCE(SUM(CASE WHEN type = 'credit' THEN amount ELSE -amount END), 0)
        FROM public.people_transactions
        WHERE person_id = OLD.person_id
      ),
      transaction_count = (
        SELECT COUNT(*) FROM public.people_transactions WHERE person_id = OLD.person_id
      ),
      updated_at = NOW()
    WHERE id = OLD.person_id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$function$;

DROP TRIGGER IF EXISTS trg_sync_person_balance ON public.people_transactions;
CREATE TRIGGER trg_sync_person_balance
  AFTER INSERT OR UPDATE OR DELETE ON public.people_transactions
  FOR EACH ROW EXECUTE FUNCTION public.sync_person_balance();

-- Backfill every person from their ledger (people with no rows → 0 / 0).
UPDATE public.people p
SET
  balance = COALESCE(agg.balance, 0),
  transaction_count = COALESCE(agg.cnt, 0)
FROM public.people p2
LEFT JOIN (
  SELECT
    person_id,
    SUM(CASE WHEN type = 'credit' THEN amount ELSE -amount END) AS balance,
    COUNT(*) AS cnt
  FROM public.people_transactions
  GROUP BY person_id
) agg ON agg.person_id = p2.id
WHERE p.id = p2.id
  AND (p.balance IS DISTINCT FROM COALESCE(agg.balance, 0)
       OR p.transaction_count IS DISTINCT FROM COALESCE(agg.cnt, 0));

REVOKE EXECUTE ON FUNCTION public.sync_person_balance() FROM PUBLIC, anon, authenticated;
