-- =============================================================================
-- MIGRATION: 016_attachments_transaction_owner.sql
-- Attachments — tie each row to the caller's own transaction and folder
-- =============================================================================
-- WHY
--   001's "attachments_owner" policy only checks user_id = auth.uid(). A
--   signed-in client could therefore insert an attachments row that points at
--   ANOTHER user's transaction_id (it can't read that transaction, but the row
--   would cascade-delete with it and leaks the reference), or record an
--   object_key outside its own storage folder. Receipt photos are now uploaded
--   by the app (attachmentService), so the table is live — close the gap.
--
-- WHAT
--   Replace the FOR ALL policy with the same USING clause and a stricter
--   WITH CHECK:
--     * transaction_id is NULL or belongs to the caller, and
--     * object_key lives under the caller's folder ({user_id}/...), matching
--       the storage.objects policies in 003.
--
-- Idempotent: drops and recreates the policy.
-- =============================================================================

DROP POLICY IF EXISTS "attachments_owner" ON public.attachments;

CREATE POLICY "attachments_owner" ON public.attachments FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND split_part(object_key, '/', 1) = (SELECT auth.uid())::text
    AND (
      transaction_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.transactions t
        WHERE t.id = transaction_id
          AND t.user_id = (SELECT auth.uid())
      )
    )
  );
