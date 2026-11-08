-- =============================================================================
-- Munsi — Business transactions move to the shared categories tree
-- =============================================================================
-- WHY
--   Business transactions currently carry a mock-era `category` TEXT key
--   ('coal', 'clay', 'sales', ...) while personal transactions reference the
--   shared `categories` tree via category_id. Phase 3.5d unifies them: business
--   transactions gain a real category_id FK, the kiln/business categories are
--   seeded into the shared tree as system rows (user_id IS NULL, id-identical
--   to src/services/mock/data/categories.ts) and the legacy TEXT column is
--   dropped after backfilling.
--
-- NEW SYSTEM CATEGORIES (id layout matches 004 / seed_demo_data.sql)
--   ....00010A Business & Kiln (expense parent, position 10)
--   ....0002A1 Coal            ....0002A2 Clay        ....0002A3 Labour
--   ....0002A4 Transport       ....0002A5 Utilities   ....0002A6 Maintenance
--   ....0002A7 Software
--   ....000315 Sales           ....000316 Rental Income  ....000317 Consulting
--   (income leaves under parent ....000301, positions 5-7)
--
-- LEGACY KEY MAPPING (backfill)
--   'sales'           -> ....0315  'rent'      -> ....0316  'consulting' -> ....0317
--   'dividend'        -> ....0313  'project'   -> ....0312  'coal'       -> ....02A1
--   'clay'            -> ....02A2  'labour'    -> ....02A3  'transport'  -> ....02A4
--   'utilities'       -> ....02A5  'maintenance'-> ....02A6 'software'   -> ....02A7
--   'other'           -> ....0109
--
-- IDEMPOTENT
--   Category seed mirrors 004's ON CONFLICT (id) DO UPDATE guarded by
--   user_id IS NULL. Column changes use ADD COLUMN IF NOT EXISTS / DROP COLUMN
--   IF EXISTS so a re-run is safe.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Seed business categories into the shared tree (system rows)
-- -----------------------------------------------------------------------------
INSERT INTO categories (id, user_id, parent_id, name, type, icon, color, position)
VALUES
  -- expense parent
  ('00000000-0000-4000-8000-00000000010A', NULL, NULL, 'Business & Kiln', 'expense', 'hammer', '#f59e0b', 10),

  -- expense leaves: Business & Kiln
  ('00000000-0000-4000-8000-0000000002A1', NULL, '00000000-0000-4000-8000-00000000010A', 'Coal',       'expense', 'fuel',   '#b45309', 1),
  ('00000000-0000-4000-8000-0000000002A2', NULL, '00000000-0000-4000-8000-00000000010A', 'Clay',       'expense', 'droplets','#92400e', 2),
  ('00000000-0000-4000-8000-0000000002A3', NULL, '00000000-0000-4000-8000-00000000010A', 'Labour',     'expense', 'wallet', '#78716c', 3),
  ('00000000-0000-4000-8000-0000000002A4', NULL, '00000000-0000-4000-8000-00000000010A', 'Transport',  'expense', 'truck',  '#0ea5e9', 4),
  ('00000000-0000-4000-8000-0000000002A5', NULL, '00000000-0000-4000-8000-00000000010A', 'Utilities',  'expense', 'zap',    '#f59e0b', 5),
  ('00000000-0000-4000-8000-0000000002A6', NULL, '00000000-0000-4000-8000-00000000010A', 'Maintenance','expense', 'wrench', '#64748b', 6),
  ('00000000-0000-4000-8000-0000000002A7', NULL, '00000000-0000-4000-8000-00000000010A', 'Software',   'expense', 'monitor','#6366f1', 7),

  -- income leaves under the existing Income parent (....000301)
  ('00000000-0000-4000-8000-000000000315', NULL, '00000000-0000-4000-8000-000000000301', 'Sales',          'income', 'trending-up', '#2dd4bf', 5),
  ('00000000-0000-4000-8000-000000000316', NULL, '00000000-0000-4000-8000-000000000301', 'Rental Income',  'income', 'home',         '#34d399', 6),
  ('00000000-0000-4000-8000-000000000317', NULL, '00000000-0000-4000-8000-000000000301', 'Consulting',     'income', 'briefcase',    '#6ee7b7', 7)
ON CONFLICT (id) DO UPDATE
  SET name      = EXCLUDED.name,
      type      = EXCLUDED.type,
      color     = EXCLUDED.color,
      icon      = EXCLUDED.icon,
      position  = EXCLUDED.position,
      parent_id = EXCLUDED.parent_id
  -- Only ever sync rows that are still system-owned, so a re-run can never
  -- rewrite a category a user has since taken ownership of.
  WHERE categories.user_id IS NULL;

-- -----------------------------------------------------------------------------
-- 2) Add category_id column (mirrors transactions.category_id, 001:130)
-- -----------------------------------------------------------------------------
ALTER TABLE public.business_transactions
  ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_business_transactions_category_id
  ON public.business_transactions (category_id);

-- -----------------------------------------------------------------------------
-- 3) Backfill category_id from the legacy mock-era text key
-- -----------------------------------------------------------------------------
-- Guarded: on a re-run the legacy column is already gone (step 4).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'business_transactions' AND column_name = 'category'
  ) THEN
    UPDATE public.business_transactions
    SET category_id = (
      CASE category
        WHEN 'sales'       THEN '00000000-0000-4000-8000-000000000315'::uuid
        WHEN 'rent'        THEN '00000000-0000-4000-8000-000000000316'::uuid
        WHEN 'consulting'  THEN '00000000-0000-4000-8000-000000000317'::uuid
        WHEN 'dividend'    THEN '00000000-0000-4000-8000-000000000313'::uuid
        WHEN 'project'     THEN '00000000-0000-4000-8000-000000000312'::uuid
        WHEN 'coal'        THEN '00000000-0000-4000-8000-0000000002A1'::uuid
        WHEN 'clay'        THEN '00000000-0000-4000-8000-0000000002A2'::uuid
        WHEN 'labour'      THEN '00000000-0000-4000-8000-0000000002A3'::uuid
        WHEN 'transport'   THEN '00000000-0000-4000-8000-0000000002A4'::uuid
        WHEN 'utilities'   THEN '00000000-0000-4000-8000-0000000002A5'::uuid
        WHEN 'maintenance' THEN '00000000-0000-4000-8000-0000000002A6'::uuid
        WHEN 'software'    THEN '00000000-0000-4000-8000-0000000002A7'::uuid
        WHEN 'other'       THEN '00000000-0000-4000-8000-000000000109'::uuid
        ELSE NULL
      END
    )
    WHERE category IS NOT NULL;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 4) Drop the legacy TEXT column (the actual "unify": one source of truth)
-- -----------------------------------------------------------------------------
ALTER TABLE public.business_transactions
  DROP COLUMN IF EXISTS category;
