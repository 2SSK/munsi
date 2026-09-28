-- =============================================================================
-- MIGRATION: 010_reorder_categories_rpc.sql
-- Phase 3.5a — the write side of ICategoryService.reorder()
-- =============================================================================
-- The category order has to be persisted in ONE request. categories.position has
-- no UNIQUE constraint (two siblings may legitimately sit at the same slot, and
-- the client writes absolute 0-based positions), so a partially-applied batch is
-- indistinguishable from a successful one: the rows that did update would look
-- reordered, and the ones that didn't would silently keep their old slots. A
-- row-at-a-time client loop would also fire the updated_at trigger and a network
-- round trip per category.
--
-- So this applies the whole batch in a single UPDATE and then insists that every
-- requested id was actually written. The short count is not defensive noise, it
-- is the enforcement of a real rule: system defaults (user_id IS NULL) are
-- read-only, and a batch containing one must fail whole rather than leave a
-- half-applied order behind.
--
-- SECURITY INVOKER, deliberately. The categories RLS policies already scope
-- reads and writes to the caller, and FORCE ROW LEVEL SECURITY is on, so an
-- invoker function inherits exactly the caller's own authorization and cannot be
-- talked into touching a system row. Using DEFINER would buy nothing here and
-- would put the authorization boundary in this function instead of in the
-- policies where it can be read and audited.
--
-- Rows filtered out by RLS are skipped, not rejected, by PostgreSQL — hence the
-- explicit count check rather than trusting the statement to fail. The check
-- raises, and an uncaught exception in plpgsql rolls the function's partial
-- UPDATE back with it, which is what makes the batch atomic.
--
-- Revoking from anon/authenticated BY NAME is required, not optional: Supabase's
-- ALTER DEFAULT PRIVILEGES grants EXECUTE on new functions to each role
-- explicitly, so REVOKE ... FROM PUBLIC alone does nothing. Same trap as 007/008.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.reorder_categories(p_updates jsonb)
 RETURNS uuid[]
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_expected integer;
  v_updated  integer;
  v_ids      uuid[];
BEGIN
  IF p_updates IS NULL OR jsonb_typeof(p_updates) <> 'array' THEN
    RAISE EXCEPTION 'reorder_categories expects a JSON array of {id, position} objects'
      USING ERRCODE = '22023';
  END IF;

  v_expected := jsonb_array_length(p_updates);

  -- Nothing to do. Returning an empty array lets the client skip the request.
  IF v_expected = 0 THEN
    RETURN ARRAY[]::uuid[];
  END IF;

  -- Count and ids are aggregated from the same CTE in the same statement: a CTE
  -- is scoped to its statement, so `upd` cannot be re-read afterwards to build
  -- the return value.
  WITH input AS (
    SELECT
      (u ->> 'id')::uuid     AS id,
      (u ->> 'position')::int AS position
    FROM jsonb_array_elements(p_updates) AS u
  ),
  upd AS (
    UPDATE public.categories c
       SET position = i.position
      FROM input i
     WHERE c.id = i.id
    RETURNING c.id
  ),
  agg AS (
    SELECT count(*)::int AS n,
           COALESCE(array_agg(id), ARRAY[]::uuid[]) AS ids
      FROM upd
  )
  SELECT n, ids INTO v_updated, v_ids FROM agg;

  IF v_updated <> v_expected THEN
    RAISE EXCEPTION
      'reorder_categories: % of % categories could not be reordered (a category may be missing, deleted, or a read-only system default)',
      v_updated, v_expected
      USING ERRCODE = '42501';
  END IF;

  RETURN v_ids;
END;
$function$;

COMMENT ON FUNCTION public.reorder_categories(jsonb) IS
  'Persists a batch of absolute {id, position} category slots atomically. Raises if any id is not writable by the caller (missing, soft-deleted, or a system default).';

REVOKE EXECUTE ON FUNCTION public.reorder_categories(jsonb) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.reorder_categories(jsonb) TO authenticated;
