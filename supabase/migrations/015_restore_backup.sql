-- =============================================================================
-- MIGRATION: 015_restore_backup.sql
-- Phase 4.2 — restore a JSON backup in ONE transaction
-- =============================================================================
-- WHY AN RPC
--   A restore writes seven tables that reference each other (transactions →
--   accounts/categories, people_transactions → people, business_transactions →
--   businesses/categories). PostgREST has no client-side multi-table
--   transaction, so a row-at-a-time client restore that fails half-way would
--   leave a mix of old and restored data. A plpgsql function body runs inside
--   the caller's transaction: any RAISE (or constraint error) rolls back every
--   write made so far, so the restore is all-or-nothing.
--
-- STRATEGY: MERGE BY ID
--   * Every row is upserted (INSERT … ON CONFLICT (id) DO UPDATE) with
--     user_id = auth.uid(). The payload carries no user_id and none is read.
--   * Ids are preserved, so account/category/person/business references and
--     transfer pairs (transactions.metadata.transfer_id) stay valid.
--   * Rows that exist only on the server are left alone. A restored
--     transaction that was soft-deleted on the server is revived
--     (is_deleted = false) because the backup says it exists.
--   * Trigger-maintained totals (people.balance/transaction_count, businesses
--     income/count/last_activity) are not written; the ledger triggers
--     recompute them as the ledger rows land. accounts.balance IS written: it
--     is the opening balance (the app derives the live balance).
--
-- OWNERSHIP
--   SECURITY INVOKER, like 010: RLS (FORCE ROW LEVEL SECURITY) still applies,
--   so this function can never read or write another user's rows. On top of
--   that:
--   * ON CONFLICT … DO UPDATE … WHERE <table>.user_id = auth.uid() skips an id
--     owned by someone else, and the per-table count check then raises
--     (42501) — e.g. restoring user A's file into user B's account while A
--     still exists. Nothing is written in that case.
--   * Foreign keys are checked without RLS, so a crafted file could otherwise
--     point a row at another user's account/person/business by uuid. Every
--     such reference is checked against the caller's own rows (23503).
--   * category_id / parent_id may point at the caller's categories or at
--     system categories (user_id IS NULL); anything else (unknown, deleted
--     from the database, or foreign) is written as NULL, matching the
--     schema's ON DELETE SET NULL.
--   * Payload categories whose id is a system category are skipped (system
--     rows are read-only).
--
-- Statement timeout: the authenticated role's default (8s on Supabase) bounds
-- the whole restore; a backup with tens of thousands of rows may need it
-- raised for this function.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.restore_backup(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid       uuid := auth.uid();
  v_expected  integer;
  v_written   integer;
  v_counts    jsonb := '{}'::jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'restore_backup: not authenticated' USING ERRCODE = '42501';
  END IF;

  IF payload IS NULL OR jsonb_typeof(payload) <> 'object' THEN
    RAISE EXCEPTION 'restore_backup expects a JSON object' USING ERRCODE = '22023';
  END IF;

  IF (payload ->> 'version') IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'restore_backup: unsupported backup version %', payload ->> 'version'
      USING ERRCODE = '22023';
  END IF;

  -- ---------------------------------------------------------------------------
  -- accounts
  -- ---------------------------------------------------------------------------
  v_expected := jsonb_array_length(COALESCE(payload -> 'accounts', '[]'::jsonb));

  INSERT INTO public.accounts AS t
    (id, user_id, name, type, balance, currency, color, is_active, credit_limit, created_at)
  SELECT r.id, v_uid, r.name, COALESCE(r.type, 'cash'), COALESCE(r.balance, 0),
         COALESCE(r.currency, 'INR'), r.color, COALESCE(r.is_active, true), r.credit_limit,
         COALESCE(r.created_at, now())
    FROM jsonb_to_recordset(COALESCE(payload -> 'accounts', '[]'::jsonb)) AS r(
           id uuid, name text, type text, balance numeric, currency text, color text,
           is_active boolean, credit_limit numeric, created_at timestamptz)
  ON CONFLICT (id) DO UPDATE
     SET name = EXCLUDED.name, type = EXCLUDED.type, balance = EXCLUDED.balance,
         currency = EXCLUDED.currency, color = EXCLUDED.color,
         is_active = EXCLUDED.is_active, credit_limit = EXCLUDED.credit_limit
   WHERE t.user_id = v_uid;

  GET DIAGNOSTICS v_written = ROW_COUNT;
  IF v_written <> v_expected THEN
    RAISE EXCEPTION 'restore_backup: % of % accounts belong to another account', v_expected - v_written, v_expected
      USING ERRCODE = '42501';
  END IF;
  v_counts := v_counts || jsonb_build_object('accounts', v_written);

  -- ---------------------------------------------------------------------------
  -- categories (user-owned only). Pass 1 writes rows without parent_id so
  -- file order does not matter; pass 2 links parents.
  -- ---------------------------------------------------------------------------
  SELECT count(*) INTO v_expected
    FROM jsonb_to_recordset(COALESCE(payload -> 'categories', '[]'::jsonb)) AS r(id uuid)
   WHERE NOT EXISTS (
           SELECT 1 FROM public.categories s WHERE s.id = r.id AND s.user_id IS NULL);

  INSERT INTO public.categories AS t
    (id, user_id, name, type, icon, color, parent_id, position, deleted_at, created_at)
  SELECT r.id, v_uid, r.name, COALESCE(r.type, 'expense'), r.icon, r.color, NULL,
         COALESCE(r.position, 0), r.deleted_at, COALESCE(r.created_at, now())
    FROM jsonb_to_recordset(COALESCE(payload -> 'categories', '[]'::jsonb)) AS r(
           id uuid, name text, type text, icon text, color text,
           position integer, deleted_at timestamptz, created_at timestamptz)
   WHERE NOT EXISTS (
           SELECT 1 FROM public.categories s WHERE s.id = r.id AND s.user_id IS NULL)
  ON CONFLICT (id) DO UPDATE
     SET name = EXCLUDED.name, type = EXCLUDED.type, icon = EXCLUDED.icon,
         color = EXCLUDED.color, position = EXCLUDED.position,
         deleted_at = EXCLUDED.deleted_at
   WHERE t.user_id = v_uid;

  GET DIAGNOSTICS v_written = ROW_COUNT;
  IF v_written <> v_expected THEN
    RAISE EXCEPTION 'restore_backup: % of % categories belong to another account', v_expected - v_written, v_expected
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.categories c
     SET parent_id = CASE
           WHEN r.parent_id IS NOT NULL AND r.parent_id <> r.id AND EXISTS (
             SELECT 1 FROM public.categories p
              WHERE p.id = r.parent_id AND (p.user_id = v_uid OR p.user_id IS NULL))
           THEN r.parent_id
         END
    FROM jsonb_to_recordset(COALESCE(payload -> 'categories', '[]'::jsonb)) AS r(
           id uuid, parent_id uuid)
   WHERE c.id = r.id AND c.user_id = v_uid;

  v_counts := v_counts || jsonb_build_object('categories', v_written);

  -- ---------------------------------------------------------------------------
  -- transactions
  -- ---------------------------------------------------------------------------
  IF EXISTS (
    SELECT 1
      FROM jsonb_to_recordset(COALESCE(payload -> 'transactions', '[]'::jsonb)) AS r(account_id uuid)
     WHERE NOT EXISTS (
             SELECT 1 FROM public.accounts a WHERE a.id = r.account_id AND a.user_id = v_uid))
  THEN
    RAISE EXCEPTION 'restore_backup: a transaction references an account that is not in this backup or not yours'
      USING ERRCODE = '23503';
  END IF;

  v_expected := jsonb_array_length(COALESCE(payload -> 'transactions', '[]'::jsonb));

  INSERT INTO public.transactions AS t
    (id, user_id, account_id, category_id, type, amount, currency, description, payee,
     notes, status, occurred_at, is_deleted, metadata, created_at)
  SELECT r.id, v_uid, r.account_id,
         CASE WHEN EXISTS (
                SELECT 1 FROM public.categories c
                 WHERE c.id = r.category_id AND (c.user_id = v_uid OR c.user_id IS NULL))
              THEN r.category_id END,
         r.type, r.amount, COALESCE(r.currency, 'USD'), r.description, r.payee, r.notes,
         COALESCE(r.status, 'posted'), r.occurred_at, false,
         COALESCE(r.metadata, '{}'::jsonb), COALESCE(r.created_at, now())
    FROM jsonb_to_recordset(COALESCE(payload -> 'transactions', '[]'::jsonb)) AS r(
           id uuid, account_id uuid, category_id uuid, type text, amount numeric,
           currency text, description text, payee text, notes text, status text,
           occurred_at timestamptz, metadata jsonb, created_at timestamptz)
  ON CONFLICT (id) DO UPDATE
     SET account_id = EXCLUDED.account_id, category_id = EXCLUDED.category_id,
         type = EXCLUDED.type, amount = EXCLUDED.amount, currency = EXCLUDED.currency,
         description = EXCLUDED.description, payee = EXCLUDED.payee, notes = EXCLUDED.notes,
         status = EXCLUDED.status, occurred_at = EXCLUDED.occurred_at,
         is_deleted = false, metadata = EXCLUDED.metadata
   WHERE t.user_id = v_uid;

  GET DIAGNOSTICS v_written = ROW_COUNT;
  IF v_written <> v_expected THEN
    RAISE EXCEPTION 'restore_backup: % of % transactions belong to another account', v_expected - v_written, v_expected
      USING ERRCODE = '42501';
  END IF;
  v_counts := v_counts || jsonb_build_object('transactions', v_written);

  -- ---------------------------------------------------------------------------
  -- people (balance / transaction_count are trigger-maintained)
  -- ---------------------------------------------------------------------------
  v_expected := jsonb_array_length(COALESCE(payload -> 'people', '[]'::jsonb));

  INSERT INTO public.people AS t (id, user_id, name, note, phone, interest_rate, created_at)
  SELECT r.id, v_uid, r.name, r.note, r.phone, r.interest_rate, COALESCE(r.created_at, now())
    FROM jsonb_to_recordset(COALESCE(payload -> 'people', '[]'::jsonb)) AS r(
           id uuid, name text, note text, phone text, interest_rate numeric,
           created_at timestamptz)
  ON CONFLICT (id) DO UPDATE
     SET name = EXCLUDED.name, note = EXCLUDED.note, phone = EXCLUDED.phone,
         interest_rate = EXCLUDED.interest_rate
   WHERE t.user_id = v_uid;

  GET DIAGNOSTICS v_written = ROW_COUNT;
  IF v_written <> v_expected THEN
    RAISE EXCEPTION 'restore_backup: % of % people belong to another account', v_expected - v_written, v_expected
      USING ERRCODE = '42501';
  END IF;
  v_counts := v_counts || jsonb_build_object('people', v_written);

  -- ---------------------------------------------------------------------------
  -- people_transactions
  -- ---------------------------------------------------------------------------
  IF EXISTS (
    SELECT 1
      FROM jsonb_to_recordset(COALESCE(payload -> 'peopleTransactions', '[]'::jsonb)) AS r(person_id uuid)
     WHERE NOT EXISTS (
             SELECT 1 FROM public.people p WHERE p.id = r.person_id AND p.user_id = v_uid))
  THEN
    RAISE EXCEPTION 'restore_backup: a people entry references a person that is not in this backup or not yours'
      USING ERRCODE = '23503';
  END IF;

  v_expected := jsonb_array_length(COALESCE(payload -> 'peopleTransactions', '[]'::jsonb));

  INSERT INTO public.people_transactions AS t
    (id, user_id, person_id, type, amount, description, category, occurred_at, created_at)
  SELECT r.id, v_uid, r.person_id, r.type, r.amount, COALESCE(r.description, ''), r.category,
         r.occurred_at, COALESCE(r.created_at, now())
    FROM jsonb_to_recordset(COALESCE(payload -> 'peopleTransactions', '[]'::jsonb)) AS r(
           id uuid, person_id uuid, type text, amount numeric, description text,
           category text, occurred_at timestamptz, created_at timestamptz)
  ON CONFLICT (id) DO UPDATE
     SET person_id = EXCLUDED.person_id, type = EXCLUDED.type, amount = EXCLUDED.amount,
         description = EXCLUDED.description, category = EXCLUDED.category,
         occurred_at = EXCLUDED.occurred_at
   WHERE t.user_id = v_uid;

  GET DIAGNOSTICS v_written = ROW_COUNT;
  IF v_written <> v_expected THEN
    RAISE EXCEPTION 'restore_backup: % of % people entries belong to another account', v_expected - v_written, v_expected
      USING ERRCODE = '42501';
  END IF;
  v_counts := v_counts || jsonb_build_object('peopleTransactions', v_written);

  -- ---------------------------------------------------------------------------
  -- businesses (income / count / last_activity are trigger-maintained)
  -- ---------------------------------------------------------------------------
  v_expected := jsonb_array_length(COALESCE(payload -> 'businesses', '[]'::jsonb));

  INSERT INTO public.businesses AS t (id, user_id, name, type, description, is_active, created_at)
  SELECT r.id, v_uid, r.name, COALESCE(r.type, 'other'), r.description,
         COALESCE(r.is_active, true), COALESCE(r.created_at, now())
    FROM jsonb_to_recordset(COALESCE(payload -> 'businesses', '[]'::jsonb)) AS r(
           id uuid, name text, type text, description text, is_active boolean,
           created_at timestamptz)
  ON CONFLICT (id) DO UPDATE
     SET name = EXCLUDED.name, type = EXCLUDED.type, description = EXCLUDED.description,
         is_active = EXCLUDED.is_active
   WHERE t.user_id = v_uid;

  GET DIAGNOSTICS v_written = ROW_COUNT;
  IF v_written <> v_expected THEN
    RAISE EXCEPTION 'restore_backup: % of % Hisaab sources belong to another account', v_expected - v_written, v_expected
      USING ERRCODE = '42501';
  END IF;
  v_counts := v_counts || jsonb_build_object('businesses', v_written);

  -- ---------------------------------------------------------------------------
  -- business_transactions
  -- ---------------------------------------------------------------------------
  IF EXISTS (
    SELECT 1
      FROM jsonb_to_recordset(COALESCE(payload -> 'businessTransactions', '[]'::jsonb)) AS r(business_id uuid)
     WHERE NOT EXISTS (
             SELECT 1 FROM public.businesses b WHERE b.id = r.business_id AND b.user_id = v_uid))
  THEN
    RAISE EXCEPTION 'restore_backup: a Hisaab entry references a source that is not in this backup or not yours'
      USING ERRCODE = '23503';
  END IF;

  v_expected := jsonb_array_length(COALESCE(payload -> 'businessTransactions', '[]'::jsonb));

  INSERT INTO public.business_transactions AS t
    (id, user_id, business_id, category_id, type, amount, description, notes, occurred_at, created_at)
  SELECT r.id, v_uid, r.business_id,
         CASE WHEN EXISTS (
                SELECT 1 FROM public.categories c
                 WHERE c.id = r.category_id AND (c.user_id = v_uid OR c.user_id IS NULL))
              THEN r.category_id END,
         r.type, r.amount, COALESCE(r.description, ''), r.notes, r.occurred_at,
         COALESCE(r.created_at, now())
    FROM jsonb_to_recordset(COALESCE(payload -> 'businessTransactions', '[]'::jsonb)) AS r(
           id uuid, business_id uuid, category_id uuid, type text, amount numeric,
           description text, notes text, occurred_at timestamptz, created_at timestamptz)
  ON CONFLICT (id) DO UPDATE
     SET business_id = EXCLUDED.business_id, category_id = EXCLUDED.category_id,
         type = EXCLUDED.type, amount = EXCLUDED.amount, description = EXCLUDED.description,
         notes = EXCLUDED.notes, occurred_at = EXCLUDED.occurred_at
   WHERE t.user_id = v_uid;

  GET DIAGNOSTICS v_written = ROW_COUNT;
  IF v_written <> v_expected THEN
    RAISE EXCEPTION 'restore_backup: % of % Hisaab entries belong to another account', v_expected - v_written, v_expected
      USING ERRCODE = '42501';
  END IF;
  v_counts := v_counts || jsonb_build_object('businessTransactions', v_written);

  RETURN v_counts;
END;
$function$;

COMMENT ON FUNCTION public.restore_backup(jsonb) IS
  'Restores a Munsi JSON backup (version 1) for auth.uid(): merges by id in one transaction, re-owning every row to the caller. Raises (and writes nothing) if any id belongs to another user or a reference is not the caller''s.';

-- Same trap as 007/008/010: Supabase grants EXECUTE to anon/authenticated by
-- name, so revoke by name too.
REVOKE EXECUTE ON FUNCTION public.restore_backup(jsonb) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.restore_backup(jsonb) TO authenticated;
