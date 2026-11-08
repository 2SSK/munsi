-- =============================================================================
-- MIGRATION: 019_ledger_fk_ownership.sql
-- Ledger rows may only reference the caller's own parents
-- =============================================================================
-- 001's ledger policies check only user_id, and FK checks bypass RLS, so a
-- client could insert a row pointing at another user's person/business/account.
-- The SECURITY DEFINER stat triggers would then rewrite that user's
-- people.balance / businesses totals. Same fix as 016 for attachments: keep
-- USING, tighten WITH CHECK so every referenced parent belongs to the caller
-- (categories may also be system rows, user_id IS NULL).
--
-- Idempotent: drops and recreates the policies.
-- =============================================================================

DROP POLICY IF EXISTS "transactions_owner" ON public.transactions;
CREATE POLICY "transactions_owner" ON public.transactions FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.accounts a
      WHERE a.id = account_id AND a.user_id = (SELECT auth.uid())
    )
    AND (
      category_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.categories c
        WHERE c.id = category_id
          AND (c.user_id IS NULL OR c.user_id = (SELECT auth.uid()))
      )
    )
  );

DROP POLICY IF EXISTS "people_transactions_owner" ON public.people_transactions;
CREATE POLICY "people_transactions_owner" ON public.people_transactions FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.people p
      WHERE p.id = person_id AND p.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "business_transactions_owner" ON public.business_transactions;
CREATE POLICY "business_transactions_owner" ON public.business_transactions FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_id AND b.user_id = (SELECT auth.uid())
    )
    AND (
      category_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.categories c
        WHERE c.id = category_id
          AND (c.user_id IS NULL OR c.user_id = (SELECT auth.uid()))
      )
    )
  );

DROP POLICY IF EXISTS "recurring_transactions_owner" ON public.recurring_transactions;
CREATE POLICY "recurring_transactions_owner" ON public.recurring_transactions FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      account_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.accounts a
        WHERE a.id = account_id AND a.user_id = (SELECT auth.uid())
      )
    )
    AND (
      category_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.categories c
        WHERE c.id = category_id
          AND (c.user_id IS NULL OR c.user_id = (SELECT auth.uid()))
      )
    )
  );

DROP POLICY IF EXISTS "budgets_owner" ON public.budgets;
CREATE POLICY "budgets_owner" ON public.budgets FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      category_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.categories c
        WHERE c.id = category_id
          AND (c.user_id IS NULL OR c.user_id = (SELECT auth.uid()))
      )
    )
  );
