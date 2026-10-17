-- =============================================================================
-- Munsi — Demo seed data (personal finance sample)
-- =============================================================================
-- Target schema: supabase/migrations/001_init_schema.sql
--
-- HOW TO RUN
--   psql "$DATABASE_URL" \
--     -v user_id="<uuid-of-an-auth-users-row>" \
--     -f supabase/seed/seed_demo_data.sql
--
--   For a local dev stack (Supabase CLI):
--     supabase start
--     supabase db reset   # applies migrations
--     # then run the psql command above against the local db
--
-- IDEMPOTENT
--   Every INSERT uses fixed ids + ON CONFLICT (id) DO NOTHING, so re-running
--   is safe. To fully reset the demo rows first, run the commented-out
--   DELETE block at the bottom, then re-run this file.
--
-- SCOPE + FIDELITY NOTES
--   * This is a REPRESENTATIVE subset aligned with the app's mock data
--     (src/services/mock/data/*), NOT a byte-for-byte copy:
--       - categories: 26 rows (7 expense parents + leaves + 3 income +
--         1 transfer) vs the app's ~43-node mock tree
--       - transactions: the 20 rows from data/transactions.ts + 1 transfer row
--       - people / businesses: representative row sets whose trigger-derived
--         balances match the mock files' totals (row counts differ)
--   * All amounts are demos and are NOT real financial data.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Accounts  (6 — names/balances/colors mirror data/accounts.ts, currency INR)
-- -----------------------------------------------------------------------------
INSERT INTO accounts (id, user_id, name, type, balance, currency, color, is_active, credit_limit)
VALUES
  ('00000000-0000-4000-8000-000000000001', :user_id::uuid, 'HDFC Savings',   'bank',     156420.50, 'INR', '#004B8D', true, NULL),
  ('00000000-0000-4000-8000-000000000002', :user_id::uuid, 'ICICI Credit',   'credit',  -24875.00, 'INR', '#F58220', true, 300000),
  ('00000000-0000-4000-8000-000000000003', :user_id::uuid, 'Cash',           'cash',      8500.00, 'INR', '#10B981', true, NULL),
  ('00000000-0000-4000-8000-000000000004', :user_id::uuid, 'Paytm Wallet',   'wallet',    2450.75, 'INR', '#00BAF2', true, NULL),
  ('00000000-0000-4000-8000-000000000005', :user_id::uuid, 'GPay Wallet',    'wallet',    1230.00, 'INR', '#4285F4', true, NULL),
  ('00000000-0000-4000-8000-000000000006', :user_id::uuid, 'SBI Fixed Deposit', 'bank', 500000.00, 'INR', '#1E3A8A', true, NULL)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- Categories  (26 — representative expense tree + income + transfer)
--   id layout: .........001x = expense parents, 002x = expense leaves,
--               003x = income, 0041 = transfer
--   user_id is NULL for system rows so ALL users' apps can read them (RLS).
--   icon strings are best-effort Lucide-style names; the app falls back
--   to a default when a name is unknown.
-- -----------------------------------------------------------------------------
INSERT INTO categories (id, user_id, parent_id, name, type, icon, color, position)
VALUES
  -- expense parents
  ('00000000-0000-4000-8000-000000000101', NULL, NULL, 'Food & Dining',       'expense', 'utensils-crossed', '#F59E0B', 1),
  ('00000000-0000-4000-8000-000000000102', NULL, NULL, 'Transport',           'expense', 'car-front',        '#3B82F6', 2),
  ('00000000-0000-4000-8000-000000000103', NULL, NULL, 'Home & Rent',         'expense', 'house',            '#8B5CF6', 3),
  ('00000000-0000-4000-8000-000000000104', NULL, NULL, 'Shopping',            'expense', 'shopping-bag',     '#EC4899', 4),
  ('00000000-0000-4000-8000-000000000105', NULL, NULL, 'Health & Fitness',    'expense', 'heart-pulse',      '#EF4444', 5),
  ('00000000-0000-4000-8000-000000000106', NULL, NULL, 'Entertainment',       'expense', 'clapperboard',     '#F97316', 6),
  ('00000000-0000-4000-8000-000000000107', NULL, NULL, 'Travel',              'expense', 'plane',            '#06B6D4', 7),
  -- expense leaves (match the mock transaction.category strings)
  ('00000000-0000-4000-8000-000000000201', NULL, '00000000-0000-4000-8000-000000000101', 'Food',        'expense', 'utensils',     '#F59E0B', 1),
  ('00000000-0000-4000-8000-000000000202', NULL, '00000000-0000-4000-8000-000000000101', 'Restaurants', 'expense', 'wine',         '#F59E0B', 2),
  ('00000000-0000-4000-8000-000000000203', NULL, '00000000-0000-4000-8000-000000000101', 'Coffee',      'expense', 'coffee',       '#B45309', 3),
  ('00000000-0000-4000-8000-000000000211', NULL, '00000000-0000-4000-8000-000000000102', 'Transport',   'expense', 'bus',          '#3B82F6', 1),
  ('00000000-0000-4000-8000-000000000212', NULL, '00000000-0000-4000-8000-000000000102', 'Taxi',        'expense', 'car',          '#3B82F6', 2),
  ('00000000-0000-4000-8000-000000000213', NULL, '00000000-0000-4000-8000-000000000102', 'Fuel',        'expense', 'fuel',         '#1D4ED8', 3),
  ('00000000-0000-4000-8000-000000000221', NULL, '00000000-0000-4000-8000-000000000103', 'Home',        'expense', 'home',         '#8B5CF6', 1),
  ('00000000-0000-4000-8000-000000000222', NULL, '00000000-0000-4000-8000-000000000103', 'Rent',        'expense', 'key-round',    '#7C3AED', 2),
  ('00000000-0000-4000-8000-000000000223', NULL, '00000000-0000-4000-8000-000000000103', 'Utilities',   'expense', 'plug-zap',     '#8B5CF6', 3),
  ('00000000-0000-4000-8000-000000000231', NULL, '00000000-0000-4000-8000-000000000104', 'Tech',        'expense', 'laptop',       '#EC4899', 1),
  ('00000000-0000-4000-8000-000000000232', NULL, '00000000-0000-4000-8000-000000000104', 'Shopping',    'expense', 'shirt',        '#DB2777', 2),
  ('00000000-0000-4000-8000-000000000241', NULL, '00000000-0000-4000-8000-000000000105', 'Health',      'expense', 'cross',        '#EF4444', 1),
  ('00000000-0000-4000-8000-000000000242', NULL, '00000000-0000-4000-8000-000000000105', 'Fitness',     'expense', 'dumbbell',     '#DC2626', 2),
  ('00000000-0000-4000-8000-000000000261', NULL, '00000000-0000-4000-8000-000000000106', 'Entertainment','expense','popcorn',      '#F97316', 1),
  ('00000000-0000-4000-8000-000000000271', NULL, '00000000-0000-4000-8000-000000000107', 'Travel',      'expense', 'ticket',       '#06B6D4', 1),
  -- income
  ('00000000-0000-4000-8000-000000000301', NULL, NULL, 'Salary',     'income', 'briefcase-business', '#10B981', 1),
  ('00000000-0000-4000-8000-000000000302', NULL, NULL, 'Freelance',  'income', 'laptop',             '#10B981', 2),
  ('00000000-0000-4000-8000-000000000303', NULL, NULL, 'Investment', 'income', 'trending-up',        '#10B981', 3),
  -- transfer
  ('00000000-0000-4000-8000-000000000401', NULL, NULL, 'Transfers',  'transfer', 'arrow-right-left', '#64748B', 1)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- Transactions (21 — the 20 rows from data/transactions.ts + 1 transfer row)
--   account_id  -> fixed account uuid above
--   category_id -> fixed category uuid above (0x02/0x03 series match the
--                  mock transaction.category strings)
--   occurred_at stored as timestamptz at 10:00 local-ish (UTC-noon) so the
--   app's date slice(0,10) is stable.
-- -----------------------------------------------------------------------------
INSERT INTO transactions (id, user_id, account_id, category_id, amount, type, description, occurred_at)
VALUES
  -- February 2026
  ('00000000-0000-4000-8000-000000000501', :user_id::uuid, '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000301',  75000.00, 'income',  'Salary - February',                  '2026-02-01 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000502', :user_id::uuid, '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000222',  22000.00, 'expense', 'Apartment Rent',                     '2026-02-01 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000503', :user_id::uuid, '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000201',   3847.00, 'expense', 'BigBasket Grocery',                  '2026-02-03 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000504', :user_id::uuid, '00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000202',    542.00, 'expense', 'Swiggy Food Order',                  '2026-02-04 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000505', :user_id::uuid, '00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000212',    285.00, 'expense', 'Uber Ride to Office',                '2026-02-05 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000506', :user_id::uuid, '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000231',   1499.00, 'expense', 'Amazon Prime Subscription',          '2026-02-06 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000507', :user_id::uuid, '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000223',   2150.00, 'expense', 'Electricity Bill - BESCOM',           '2026-02-07 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000508', :user_id::uuid, '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000302',  25000.00, 'income',  'Freelance Payment - Client XYZ',      '2026-02-10 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000509', :user_id::uuid, '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000241',   1250.00, 'expense', 'Medplus Medicines',                  '2026-02-12 10:00:00+00'),
  ('00000000-0000-4000-8000-00000000050a', :user_id::uuid, '00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000201',    680.00, 'expense', 'Zomato Order',                       '2026-02-14 10:00:00+00'),
  ('00000000-0000-4000-8000-00000000050b', :user_id::uuid, '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000271',   6500.00, 'expense', 'Indigo Flight Booking',              '2026-02-15 10:00:00+00'),
  ('00000000-0000-4000-8000-00000000050c', :user_id::uuid, '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000213',   1500.00, 'expense', 'Petrol - Shell',                      '2026-02-16 10:00:00+00'),
  ('00000000-0000-4000-8000-00000000050d', :user_id::uuid, '00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000203',    250.00, 'expense', 'Cafe Coffee Day',                     '2026-02-17 10:00:00+00'),
  ('00000000-0000-4000-8000-00000000050e', :user_id::uuid, '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000242',  12999.00, 'expense', 'Cult.fit Gym Membership',             '2026-02-18 10:00:00+00'),
  ('00000000-0000-4000-8000-00000000050f', :user_id::uuid, '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000232',   3249.00, 'expense', 'Myntra Shopping',                     '2026-02-19 10:00:00+00'),
  -- transfer row (no equivalent in mock data; real API maps type 'transfer' -> 'expense' client-side)
  ('00000000-0000-4000-8000-000000000510', :user_id::uuid, '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000401',   5000.00, 'transfer', 'Transfer to ICICI Credit',          '2026-02-20 10:00:00+00'),
  -- January 2026
  ('00000000-0000-4000-8000-000000000511', :user_id::uuid, '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000301',  75000.00, 'income',  'Salary - January',                    '2026-01-01 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000512', :user_id::uuid, '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000222',  22000.00, 'expense', 'Apartment Rent',                      '2026-01-01 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000513', :user_id::uuid, '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000303',   3500.00, 'income',  'Dividend - Mutual Funds',             '2026-01-15 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000514', :user_id::uuid, '00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000231',    239.00, 'expense', 'Mobile Recharge - Jio',               '2026-01-20 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000515', :user_id::uuid, '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000202',   2800.00, 'expense', 'Dinner at Restaurant',                '2026-01-25 10:00:00+00')
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- People (5) + people_transactions
--   The DB trigger set_people_balance maintains people.balance =
--     SUM(credit) - SUM(debit) over people_transactions.
--   Current-file balances are reproduced exactly:
--     p1 Alice Johnson  +850  (credits 1450 - debits 600)
--     p2 Bob Smith     -1200  (debits 2400 - credits 1200)
--     p3 Carol Davis   +2500  (credit 5000 - debit 2500)
--     p4 David Wilson   -500  (debit 1000 - credit 500)
--     p5 Eve Martinez      0  (debit 800 = credit 800)
--   Row counts are representative (mock files hold more rows).
--   interest_rate is left NULL (mock-only at the app layer).
-- -----------------------------------------------------------------------------
INSERT INTO people (id, user_id, name, balance, interest_rate)
VALUES
  ('00000000-0000-4000-8000-000000000601', :user_id::uuid, 'Alice Johnson', 0.00,  NULL),
  ('00000000-0000-4000-8000-000000000602', :user_id::uuid, 'Bob Smith',     0.00,  NULL),
  ('00000000-0000-4000-8000-000000000603', :user_id::uuid, 'Carol Davis',   0.00,  NULL),
  ('00000000-0000-4000-8000-000000000604', :user_id::uuid, 'David Wilson',  0.00,  NULL),
  ('00000000-0000-4000-8000-000000000605', :user_id::uuid, 'Eve Martinez',  0.00,  NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO people_transactions (id, user_id, person_id, description, amount, type, occurred_at)
VALUES
  -- p1 Alice Johnson -> +850 (5 rows)
  ('00000000-0000-4000-8000-000000000701', :user_id::uuid, '00000000-0000-4000-8000-000000000601', 'Logo design payment',        500.00, 'credit', '2026-01-05 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000702', :user_id::uuid, '00000000-0000-4000-8000-000000000601', 'Partial payment received',   300.00, 'credit', '2026-01-12 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000703', :user_id::uuid, '00000000-0000-4000-8000-000000000601', 'Materials reimbursement',    300.00, 'debit',  '2026-01-18 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000704', :user_id::uuid, '00000000-0000-4000-8000-000000000601', 'Website design advance',     650.00, 'credit', '2026-02-02 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000705', :user_id::uuid, '00000000-0000-4000-8000-000000000601', 'Design refund',              300.00, 'debit',  '2026-02-09 10:00:00+00'),
  -- p2 Bob Smith -> -1200 (4 rows)
  ('00000000-0000-4000-8000-000000000711', :user_id::uuid, '00000000-0000-4000-8000-000000000602', 'Jan rent',                  1200.00, 'debit',  '2026-01-01 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000712', :user_id::uuid, '00000000-0000-4000-8000-000000000602', 'Security deposit',           600.00, 'credit', '2026-01-02 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000713', :user_id::uuid, '00000000-0000-4000-8000-000000000602', 'Maintenance advance',        600.00, 'credit', '2026-01-08 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000714', :user_id::uuid, '00000000-0000-4000-8000-000000000602', 'Feb rent',                  1200.00, 'debit',  '2026-02-01 10:00:00+00'),
  -- p3 Carol Davis -> +2500 (2 rows)
  ('00000000-0000-4000-8000-000000000721', :user_id::uuid, '00000000-0000-4000-8000-000000000603', 'Partnership investment',    5000.00, 'credit', '2026-01-10 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000722', :user_id::uuid, '00000000-0000-4000-8000-000000000603', 'Profit share payout',       2500.00, 'debit',  '2026-02-05 10:00:00+00'),
  -- p4 David Wilson -> -500 (2 rows)
  ('00000000-0000-4000-8000-000000000731', :user_id::uuid, '00000000-0000-4000-8000-000000000604', 'Loan taken',                500.00,  'credit', '2026-01-15 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000732', :user_id::uuid, '00000000-0000-4000-8000-000000000604', 'Loan repayment',           1000.00,  'debit',  '2026-02-15 10:00:00+00'),
  -- p5 Eve Martinez -> 0 (2 rows)
  ('00000000-0000-4000-8000-000000000741', :user_id::uuid, '00000000-0000-4000-8000-000000000605', 'Shared expense',            800.00,  'debit',  '2026-01-20 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000742', :user_id::uuid, '00000000-0000-4000-8000-000000000605', 'Shared expense repaid',     800.00,  'credit', '2026-02-01 10:00:00+00')
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- Businesses (5) + business_transactions
--   The DB trigger set_business_aggregates/maintains total_income =
--     SUM(amount where type='income'), transaction_count = COUNT(*),
--     last_activity = MAX(occurred_at).
--   Final values match the mock businessApi.ts totals:
--     b1 Freelance Design   42000 income (2500+1200+38300), count 3
--     b2 Rental Property    21600 income (1800+1800+18000), count 3
--     b3 Stock Portfolio     5400 income (120+85+5195),     count 3
--     b4 Shah''s Brick Kiln 222000 income (45000+177000),   count 6 (incl. 4 expenses)
--     b5 Consulting         15000 income, count 1, is_active = false
--   category_id left NULL (category is mock-only; column is nullable).
-- -----------------------------------------------------------------------------
INSERT INTO businesses (id, user_id, name, type, description, monthly_income, total_income, transaction_count, last_activity, is_active)
VALUES
  ('00000000-0000-4000-8000-000000000801', :user_id::uuid, 'Freelance Design', 'freelance', 'UI/UX design services for startups',        3500.00, 42000.00, 3, '2026-02-12 10:00:00+00', true),
  ('00000000-0000-4000-8000-000000000802', :user_id::uuid, 'Rental Property',  'rental',     'Downtown apartment rental',                1800.00, 21600.00, 3, '2026-02-01 10:00:00+00', true),
  ('00000000-0000-4000-8000-000000000803', :user_id::uuid, 'Stock Portfolio',  'investment', 'Dividend stocks and index funds',          450.00,  5400.00,  3, '2026-01-15 10:00:00+00', true),
  ('00000000-0000-4000-8000-000000000804', :user_id::uuid, 'Shah''s Brick Kiln', 'business', 'Brick manufacturing - coal, clay, labour', 18500.00, 222000.00, 6, '2026-02-10 10:00:00+00', true),
  ('00000000-0000-4000-8000-000000000805', :user_id::uuid, 'Consulting',       'business',   'IT consulting - paused',                   0.00,   15000.00,  1, '2023-06-15 10:00:00+00', false)
ON CONFLICT (id) DO NOTHING;

-- NOTE: business_transactions now references the shared categories tree via
-- category_id (FK); values mirror businessApi.ts mock bt_* rows.
INSERT INTO business_transactions (id, user_id, business_id, description, amount, type, category_id, notes, occurred_at)
VALUES
  -- b1 Freelance Design -> +42000 income (3 rows)
  ('00000000-0000-4000-8000-000000000901', :user_id::uuid, '00000000-0000-4000-8000-000000000801', 'Website design project',            2500.00,  'income',  '00000000-0000-4000-8000-000000000312',    NULL, '2026-02-05 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000902', :user_id::uuid, '00000000-0000-4000-8000-000000000801', 'Mobile app design',                  1200.00,  'income',  '00000000-0000-4000-8000-000000000312',    NULL, '2026-02-09 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000903', :user_id::uuid, '00000000-0000-4000-8000-000000000801', 'Settlement - Q1 client invoices',   38300.00, 'income',  '00000000-0000-4000-8000-000000000312',    NULL, '2026-02-12 10:00:00+00'),
  -- b2 Rental Property -> +21600 income (3 rows)
  ('00000000-0000-4000-8000-000000000911', :user_id::uuid, '00000000-0000-4000-8000-000000000802', 'January rent',                      1800.00,  'income',  '00000000-0000-4000-8000-000000000316',       NULL, '2026-01-01 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000912', :user_id::uuid, '00000000-0000-4000-8000-000000000802', 'Lease renewal bonus',              18000.00, 'income',  '00000000-0000-4000-8000-000000000316',       NULL, '2026-01-20 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000913', :user_id::uuid, '00000000-0000-4000-8000-000000000802', 'February rent',                     1800.00,  'income',  '00000000-0000-4000-8000-000000000316',       NULL, '2026-02-01 10:00:00+00'),
  -- b3 Stock Portfolio -> +5400 income (3 rows)
  ('00000000-0000-4000-8000-000000000921', :user_id::uuid, '00000000-0000-4000-8000-000000000803', 'Q4 dividend - Apple',                120.00,  'income',  '00000000-0000-4000-8000-000000000313',   NULL, '2026-01-10 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000922', :user_id::uuid, '00000000-0000-4000-8000-000000000803', 'Q4 dividend - Microsoft',             85.00,  'income',  '00000000-0000-4000-8000-000000000313',   NULL, '2026-01-10 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000923', :user_id::uuid, '00000000-0000-4000-8000-000000000803', 'Dividend payout - quarter',         5195.00,  'income',  '00000000-0000-4000-8000-000000000313',   NULL, '2026-01-15 10:00:00+00'),
  -- b4 Brick Kiln -> +222000 income (6 rows: 2 income + 4 expense)
  ('00000000-0000-4000-8000-000000000931', :user_id::uuid, '00000000-0000-4000-8000-000000000804', 'Coal purchase',                     8500.00,  'expense', '00000000-0000-4000-8000-0000000002a1',       NULL, '2026-01-05 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000932', :user_id::uuid, '00000000-0000-4000-8000-000000000804', 'Clay sourcing',                     3200.00,  'expense', '00000000-0000-4000-8000-0000000002a2',       NULL, '2026-01-06 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000933', :user_id::uuid, '00000000-0000-4000-8000-000000000804', 'Brick sales - January batch',      45000.00, 'income',  '00000000-0000-4000-8000-000000000315',      NULL, '2026-01-20 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000934', :user_id::uuid, '00000000-0000-4000-8000-000000000804', 'Trucking to depot',                 2800.00,  'expense', '00000000-0000-4000-8000-0000000002a4',  NULL, '2026-01-21 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000935', :user_id::uuid, '00000000-0000-4000-8000-000000000804', 'Labour wages - January',           12000.00, 'expense', '00000000-0000-4000-8000-0000000002a3',     NULL, '2026-01-28 10:00:00+00'),
  ('00000000-0000-4000-8000-000000000936', :user_id::uuid, '00000000-0000-4000-8000-000000000804', 'Brick sales - February batch',    177000.00, 'income',  '00000000-0000-4000-8000-000000000315',      NULL, '2026-02-10 10:00:00+00'),
  -- b5 Consulting -> +15000 income, inactive (1 row)
  ('00000000-0000-4000-8000-000000000941', :user_id::uuid, '00000000-0000-4000-8000-000000000805', 'Consulting retainers',             15000.00, 'income',  '00000000-0000-4000-8000-000000000317', NULL, '2023-06-15 10:00:00+00')
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- Optional: full reset of these demo rows (run manually, then re-seed)
-- =============================================================================
-- DELETE FROM people_transactions
--   WHERE user_id = :user_id::uuid;
-- DELETE FROM business_transactions
--   WHERE user_id = :user_id::uuid;
-- DELETE FROM transactions
--   WHERE user_id = :user_id::uuid;
-- DELETE FROM people    WHERE user_id = :user_id::uuid;
-- DELETE FROM businesses WHERE user_id = :user_id::uuid;
-- DELETE FROM accounts  WHERE user_id = :user_id::uuid;
-- -- categories are system-owned (user_id IS NULL): leave untouched