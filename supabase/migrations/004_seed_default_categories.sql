-- =============================================================================
-- Munsi — Default system categories
-- =============================================================================
-- WHY
--   The Add Expense form shows a category picker, but `categories` is empty on
--   a fresh database, so the picker has nothing to list. These are the same
--   defaults the app ships in mock/local mode
--   (src/features/personal/services/localCategoryService.ts) so the picker
--   looks identical in both modes.
--
-- OWNERSHIP
--   user_id IS NULL marks a row as a system default. The `categories_owner_or_
--   system_read` RLS policy lets every authenticated user read these rows while
--   still restricting writes to the owner, so this seed is readable by all
--   users without being user-specific data.
--
-- ICONS
--   `icon` stores a lucide name that the app resolves through
--   CATEGORY_ICON_COMPONENTS (src/features/personal/constants/categoryIcons.ts).
--   Only names present in that registry are used here; anything else silently
--   degrades to the generic 'more-horizontal' glyph.
--
-- ID LAYOUT (matches supabase/seed/seed_demo_data.sql)
--   ....0001xx = expense parents        ....0002xx = expense leaves
--   ....0003xx = income parent/leafs    parent_id is set explicitly below.
--
-- IDEMPOTENT
--   Re-running syncs name/type/color/icon/position for the same fixed ids
--   (ON CONFLICT (id) DO UPDATE) instead of raising a duplicate-key error.
--   Rows owned by a real user (user_id IS NOT NULL) are never touched.
-- =============================================================================

INSERT INTO categories (id, user_id, parent_id, name, type, icon, color, position)
VALUES
  -- ── expense parents ────────────────────────────────────────────────────────
  ('00000000-0000-4000-8000-000000000101', NULL, NULL, 'Food & Dining',     'expense', 'utensils',        '#f97316', 1),
  ('00000000-0000-4000-8000-000000000102', NULL, NULL, 'Transportation',   'expense', 'car',             '#3b82f6', 2),
  ('00000000-0000-4000-8000-000000000103', NULL, NULL, 'Shopping',         'expense', 'shopping-bag',    '#ec4899', 3),
  ('00000000-0000-4000-8000-000000000104', NULL, NULL, 'Bills & Utilities','expense', 'credit-card',     '#8b5cf6', 4),
  ('00000000-0000-4000-8000-000000000105', NULL, NULL, 'Health & Fitness', 'expense', 'heart-pulse',     '#10b981', 5),
  ('00000000-0000-4000-8000-000000000106', NULL, NULL, 'Entertainment',    'expense', 'clapperboard',    '#f43f5e', 6),
  ('00000000-0000-4000-8000-000000000107', NULL, NULL, 'Education',        'expense', 'graduation-cap',  '#0ea5e9', 7),
  ('00000000-0000-4000-8000-000000000108', NULL, NULL, 'Travel',           'expense', 'plane',           '#14b8a6', 8),
  ('00000000-0000-4000-8000-000000000109', NULL, NULL, 'Other',            'expense', 'more-horizontal', '#6b7280', 9),

  -- ── expense leaves: Food & Dining ──────────────────────────────────────────
  ('00000000-0000-4000-8000-000000000201', NULL, '00000000-0000-4000-8000-000000000101', 'Groceries',        'expense', 'shopping-cart', '#fb923c', 1),
  ('00000000-0000-4000-8000-000000000202', NULL, '00000000-0000-4000-8000-000000000101', 'Restaurants',       'expense', 'pizza',         '#fdba74', 2),
  ('00000000-0000-4000-8000-000000000203', NULL, '00000000-0000-4000-8000-000000000101', 'Coffee & Snacks',  'expense', 'coffee',        '#fed7aa', 3),

  -- ── expense leaves: Transportation ─────────────────────────────────────────
  ('00000000-0000-4000-8000-000000000211', NULL, '00000000-0000-4000-8000-000000000102', 'Fuel',              'expense', 'fuel',          '#60a5fa', 1),
  ('00000000-0000-4000-8000-000000000212', NULL, '00000000-0000-4000-8000-000000000102', 'Public Transit',   'expense', 'bus',           '#93c5fd', 2),
  ('00000000-0000-4000-8000-000000000213', NULL, '00000000-0000-4000-8000-000000000102', 'Taxi & Rideshare', 'expense', 'car',           '#bfdbfe', 3),

  -- ── expense leaves: Shopping ───────────────────────────────────────────────
  ('00000000-0000-4000-8000-000000000221', NULL, '00000000-0000-4000-8000-000000000103', 'Clothing',        'expense', 'shirt',   '#f472b6', 1),
  ('00000000-0000-4000-8000-000000000222', NULL, '00000000-0000-4000-8000-000000000103', 'Electronics',     'expense', 'monitor', '#f9a8d4', 2),
  ('00000000-0000-4000-8000-000000000223', NULL, '00000000-0000-4000-8000-000000000103', 'Home & Garden',   'expense', 'sofa',    '#fbcfe8', 3),

  -- ── expense leaves: Bills & Utilities ──────────────────────────────────────
  ('00000000-0000-4000-8000-000000000231', NULL, '00000000-0000-4000-8000-000000000104', 'Electricity',       'expense', 'zap',    '#a78bfa', 1),
  ('00000000-0000-4000-8000-000000000232', NULL, '00000000-0000-4000-8000-000000000104', 'Water',             'expense', 'droplets','#c4b5fd', 2),
  ('00000000-0000-4000-8000-000000000233', NULL, '00000000-0000-4000-8000-000000000104', 'Internet & Phone',  'expense', 'wifi',   '#ddd6fe', 3),
  ('00000000-0000-4000-8000-000000000234', NULL, '00000000-0000-4000-8000-000000000104', 'Rent / Mortgage',   'expense', 'home',   '#ede9fe', 4),

  -- ── expense leaves: Health & Fitness ───────────────────────────────────────
  ('00000000-0000-4000-8000-000000000241', NULL, '00000000-0000-4000-8000-000000000105', 'Medical',      'expense', 'stethoscope', '#34d399', 1),
  ('00000000-0000-4000-8000-000000000242', NULL, '00000000-0000-4000-8000-000000000105', 'Pharmacy',    'expense', 'pill',         '#6ee7b7', 2),
  ('00000000-0000-4000-8000-000000000243', NULL, '00000000-0000-4000-8000-000000000105', 'Gym & Sports', 'expense', 'dumbbell',     '#a7f3d0', 3),

  -- ── expense leaves: Entertainment ──────────────────────────────────────────
  ('00000000-0000-4000-8000-000000000251', NULL, '00000000-0000-4000-8000-000000000106', 'Movies & Shows', 'expense', 'tv',        '#fb7185', 1),
  ('00000000-0000-4000-8000-000000000252', NULL, '00000000-0000-4000-8000-000000000106', 'Games',         'expense', 'gamepad-2', '#fda4af', 2),
  ('00000000-0000-4000-8000-000000000253', NULL, '00000000-0000-4000-8000-000000000106', 'Subscriptions', 'expense', 'music',     '#fecdd3', 3),

  -- ── expense leaves: Education ──────────────────────────────────────────────
  ('00000000-0000-4000-8000-000000000261', NULL, '00000000-0000-4000-8000-000000000107', 'Courses', 'expense', 'school',    '#38bdf8', 1),
  ('00000000-0000-4000-8000-000000000262', NULL, '00000000-0000-4000-8000-000000000107', 'Books',   'expense', 'book-open', '#7dd3fc', 2),

  -- ── expense leaves: Travel ─────────────────────────────────────────────────
  ('00000000-0000-4000-8000-000000000271', NULL, '00000000-0000-4000-8000-000000000108', 'Flights', 'expense', 'plane', '#2dd4bf', 1),
  ('00000000-0000-4000-8000-000000000272', NULL, '00000000-0000-4000-8000-000000000108', 'Hotels',  'expense', 'hotel', '#5eead4', 2),

  -- ── income parent + leaves ─────────────────────────────────────────────────
  ('00000000-0000-4000-8000-000000000301', NULL, NULL,                            'Income',      'income', 'wallet',      '#22c55e', 1),
  ('00000000-0000-4000-8000-000000000311', NULL, '00000000-0000-4000-8000-000000000301', 'Salary',     'income', 'briefcase',   '#4ade80', 1),
  ('00000000-0000-4000-8000-000000000312', NULL, '00000000-0000-4000-8000-000000000301', 'Freelance',  'income', 'monitor',     '#86efac', 2),
  ('00000000-0000-4000-8000-000000000313', NULL, '00000000-0000-4000-8000-000000000301', 'Investments','income', 'trending-up', '#bbf7d0', 3),
  ('00000000-0000-4000-8000-000000000314', NULL, '00000000-0000-4000-8000-000000000301', 'Gifts',      'income', 'gift',        '#dcfce7', 4)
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
