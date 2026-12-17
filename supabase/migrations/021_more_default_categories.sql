-- =============================================================================
-- MIGRATION: 021_more_default_categories.sql
-- More system categories (user_id IS NULL) for daily life in India.
-- =============================================================================
-- Adds 6 top-level categories and 58 subcategories next to the 004/012 seed.
-- Existing rows are untouched, except that "Other" moves to the end of the
-- list. Icons are limited to names shipped app versions already resolve
-- (categoryIcons.ts). Safe to re-run.
-- =============================================================================

BEGIN;

INSERT INTO categories (id, user_id, parent_id, name, type, icon, color, position)
VALUES
  ('00000000-0000-4000-8000-00000000010b', NULL, NULL, 'Personal Care', 'expense', 'flower-2', '#d946ef', 11),
  ('00000000-0000-4000-8000-00000000010c', NULL, NULL, 'Household', 'expense', 'home', '#ca8a04', 12),
  ('00000000-0000-4000-8000-00000000010d', NULL, NULL, 'Family', 'expense', 'heart', '#e11d48', 13),
  ('00000000-0000-4000-8000-00000000010e', NULL, NULL, 'Gifts & Giving', 'expense', 'gift', '#f43f5e', 14),
  ('00000000-0000-4000-8000-00000000010f', NULL, NULL, 'Savings', 'expense', 'piggy-bank', '#059669', 15),
  ('00000000-0000-4000-8000-000000000110', NULL, NULL, 'Finance', 'expense', 'landmark', '#475569', 16)
ON CONFLICT (id) DO UPDATE
  SET name = EXCLUDED.name, type = EXCLUDED.type, icon = EXCLUDED.icon,
      color = EXCLUDED.color, position = EXCLUDED.position, parent_id = EXCLUDED.parent_id
  -- Never rewrite a row a user owns.
  WHERE categories.user_id IS NULL;

INSERT INTO categories (id, user_id, parent_id, name, type, icon, color, position)
VALUES
  -- food
  ('00000000-0000-4000-8000-000000000401', NULL, '00000000-0000-4000-8000-000000000101', 'Breakfast', 'expense', 'sun', '#f59e0b', 4),
  ('00000000-0000-4000-8000-000000000402', NULL, '00000000-0000-4000-8000-000000000101', 'Lunch', 'expense', 'salad', '#65a30d', 5),
  ('00000000-0000-4000-8000-000000000403', NULL, '00000000-0000-4000-8000-000000000101', 'Dinner', 'expense', 'utensils', '#ea580c', 6),
  ('00000000-0000-4000-8000-000000000404', NULL, '00000000-0000-4000-8000-000000000101', 'Fast Food', 'expense', 'pizza', '#ef4444', 7),
  ('00000000-0000-4000-8000-000000000405', NULL, '00000000-0000-4000-8000-000000000101', 'Cold Drinks & Juice', 'expense', 'droplets', '#06b6d4', 8),
  ('00000000-0000-4000-8000-000000000406', NULL, '00000000-0000-4000-8000-000000000101', 'Fruits', 'expense', 'leaf', '#16a34a', 9),
  ('00000000-0000-4000-8000-000000000407', NULL, '00000000-0000-4000-8000-000000000101', 'Milk, Curd & Eggs', 'expense', 'droplets', '#60a5fa', 10),
  ('00000000-0000-4000-8000-000000000408', NULL, '00000000-0000-4000-8000-000000000101', 'Sweets & Desserts', 'expense', 'ice-cream', '#ec4899', 11),
  ('00000000-0000-4000-8000-000000000409', NULL, '00000000-0000-4000-8000-000000000101', 'Food Delivery', 'expense', 'bike', '#f43f5e', 12),

  -- transport
  ('00000000-0000-4000-8000-00000000040a', NULL, '00000000-0000-4000-8000-000000000102', 'Auto & Rickshaw', 'expense', 'car', '#eab308', 4),
  ('00000000-0000-4000-8000-00000000040b', NULL, '00000000-0000-4000-8000-000000000102', 'Bike Taxi', 'expense', 'bike', '#f59e0b', 5),
  ('00000000-0000-4000-8000-00000000040c', NULL, '00000000-0000-4000-8000-000000000102', 'Parking & Tolls', 'expense', 'credit-card', '#6366f1', 6),
  ('00000000-0000-4000-8000-00000000040d', NULL, '00000000-0000-4000-8000-000000000102', 'Vehicle Service', 'expense', 'wrench', '#64748b', 7),

  -- shopping
  ('00000000-0000-4000-8000-00000000040e', NULL, '00000000-0000-4000-8000-000000000103', 'Footwear', 'expense', 'shopping-bag', '#a855f7', 4),
  ('00000000-0000-4000-8000-00000000040f', NULL, '00000000-0000-4000-8000-000000000103', 'Bags & Accessories', 'expense', 'umbrella', '#db2777', 5),
  ('00000000-0000-4000-8000-000000000410', NULL, '00000000-0000-4000-8000-000000000103', 'Tailoring', 'expense', 'shirt', '#be185d', 6),
  ('00000000-0000-4000-8000-000000000411', NULL, '00000000-0000-4000-8000-000000000103', 'Device Repair', 'expense', 'wrench', '#64748b', 7),

  -- bills
  ('00000000-0000-4000-8000-000000000412', NULL, '00000000-0000-4000-8000-000000000104', 'Mobile Recharge', 'expense', 'smartphone', '#7c3aed', 5),
  ('00000000-0000-4000-8000-000000000413', NULL, '00000000-0000-4000-8000-000000000104', 'Data Add-on', 'expense', 'wifi', '#0ea5e9', 6),
  ('00000000-0000-4000-8000-000000000414', NULL, '00000000-0000-4000-8000-000000000104', 'PG / Hostel', 'expense', 'hotel', '#8b5cf6', 7),
  ('00000000-0000-4000-8000-000000000415', NULL, '00000000-0000-4000-8000-000000000104', 'Cooking Gas', 'expense', 'fuel', '#f97316', 8),
  ('00000000-0000-4000-8000-000000000416', NULL, '00000000-0000-4000-8000-000000000104', 'DTH & Cable', 'expense', 'tv', '#6366f1', 9),

  -- health
  ('00000000-0000-4000-8000-000000000417', NULL, '00000000-0000-4000-8000-000000000105', 'Lab Tests', 'expense', 'flask-conical', '#0d9488', 4),
  ('00000000-0000-4000-8000-000000000418', NULL, '00000000-0000-4000-8000-000000000105', 'Supplements', 'expense', 'salad', '#22c55e', 5),
  ('00000000-0000-4000-8000-000000000419', NULL, '00000000-0000-4000-8000-000000000105', 'Eye & Dental Care', 'expense', 'heart-pulse', '#0ea5e9', 6),

  -- entertainment
  ('00000000-0000-4000-8000-00000000041a', NULL, '00000000-0000-4000-8000-000000000106', 'Parties & Outings', 'expense', 'cake', '#f43f5e', 4),
  ('00000000-0000-4000-8000-00000000041b', NULL, '00000000-0000-4000-8000-000000000106', 'Hobbies', 'expense', 'palette', '#a855f7', 5),

  -- education
  ('00000000-0000-4000-8000-00000000041c', NULL, '00000000-0000-4000-8000-000000000107', 'College Fees', 'expense', 'graduation-cap', '#0284c7', 3),
  ('00000000-0000-4000-8000-00000000041d', NULL, '00000000-0000-4000-8000-000000000107', 'Exam Fees', 'expense', 'school', '#0369a1', 4),
  ('00000000-0000-4000-8000-00000000041e', NULL, '00000000-0000-4000-8000-000000000107', 'Stationery', 'expense', 'palette', '#0891b2', 5),
  ('00000000-0000-4000-8000-00000000041f', NULL, '00000000-0000-4000-8000-000000000107', 'Printing & Xerox', 'expense', 'monitor', '#64748b', 6),

  -- travel
  ('00000000-0000-4000-8000-000000000420', NULL, '00000000-0000-4000-8000-000000000108', 'Train Tickets', 'expense', 'train-front', '#0d9488', 3),
  ('00000000-0000-4000-8000-000000000421', NULL, '00000000-0000-4000-8000-000000000108', 'Bus Tickets', 'expense', 'bus', '#0891b2', 4),
  ('00000000-0000-4000-8000-000000000422', NULL, '00000000-0000-4000-8000-000000000108', 'Sightseeing', 'expense', 'compass', '#14b8a6', 5),

  -- personal
  ('00000000-0000-4000-8000-000000000423', NULL, '00000000-0000-4000-8000-00000000010b', 'Haircut & Salon', 'expense', 'flower-2', '#c026d3', 1),
  ('00000000-0000-4000-8000-000000000424', NULL, '00000000-0000-4000-8000-00000000010b', 'Toiletries', 'expense', 'droplets', '#a21caf', 2),
  ('00000000-0000-4000-8000-000000000425', NULL, '00000000-0000-4000-8000-00000000010b', 'Skin Care', 'expense', 'sun', '#e879a6', 3),

  -- household
  ('00000000-0000-4000-8000-000000000426', NULL, '00000000-0000-4000-8000-00000000010c', 'Laundry & Cleaning', 'expense', 'droplets', '#0ea5e9', 1),
  ('00000000-0000-4000-8000-000000000427', NULL, '00000000-0000-4000-8000-00000000010c', 'Kitchen Items', 'expense', 'utensils', '#ca8a04', 2),
  ('00000000-0000-4000-8000-000000000428', NULL, '00000000-0000-4000-8000-00000000010c', 'Bedding & Furniture', 'expense', 'sofa', '#a16207', 3),
  ('00000000-0000-4000-8000-000000000429', NULL, '00000000-0000-4000-8000-00000000010c', 'Repairs & Hardware', 'expense', 'hammer', '#78716c', 4),

  -- family
  ('00000000-0000-4000-8000-00000000042a', NULL, '00000000-0000-4000-8000-00000000010d', 'Parents', 'expense', 'heart', '#e11d48', 1),
  ('00000000-0000-4000-8000-00000000042b', NULL, '00000000-0000-4000-8000-00000000010d', 'Siblings', 'expense', 'life-buoy', '#f472b6', 2),
  ('00000000-0000-4000-8000-00000000042c', NULL, '00000000-0000-4000-8000-00000000010d', 'Pocket Money', 'expense', 'wallet', '#fb7185', 3),

  -- giving
  ('00000000-0000-4000-8000-00000000042d', NULL, '00000000-0000-4000-8000-00000000010e', 'Gifts Given', 'expense', 'gift', '#f43f5e', 1),
  ('00000000-0000-4000-8000-00000000042e', NULL, '00000000-0000-4000-8000-00000000010e', 'Festivals', 'expense', 'sun', '#f59e0b', 2),
  ('00000000-0000-4000-8000-00000000042f', NULL, '00000000-0000-4000-8000-00000000010e', 'Temple & Donations', 'expense', 'landmark', '#ea580c', 3),

  -- savings
  ('00000000-0000-4000-8000-000000000430', NULL, '00000000-0000-4000-8000-00000000010f', 'SIP & Mutual Funds', 'expense', 'trending-up', '#059669', 1),
  ('00000000-0000-4000-8000-000000000431', NULL, '00000000-0000-4000-8000-00000000010f', 'Stocks', 'expense', 'trending-up', '#10b981', 2),
  ('00000000-0000-4000-8000-000000000432', NULL, '00000000-0000-4000-8000-00000000010f', 'Fixed Deposit', 'expense', 'piggy-bank', '#047857', 3),

  -- finance
  ('00000000-0000-4000-8000-000000000433', NULL, '00000000-0000-4000-8000-000000000110', 'Insurance & LIC', 'expense', 'umbrella', '#475569', 1),
  ('00000000-0000-4000-8000-000000000434', NULL, '00000000-0000-4000-8000-000000000110', 'Loans & EMI', 'expense', 'banknote', '#b45309', 2),
  ('00000000-0000-4000-8000-000000000435', NULL, '00000000-0000-4000-8000-000000000110', 'Bank Charges', 'expense', 'landmark', '#64748b', 3),
  ('00000000-0000-4000-8000-000000000436', NULL, '00000000-0000-4000-8000-000000000110', 'Taxes', 'expense', 'dollar-sign', '#334155', 4),

  -- income
  ('00000000-0000-4000-8000-000000000437', NULL, '00000000-0000-4000-8000-000000000301', 'Refunds & Cashback', 'income', 'repeat', '#14b8a6', 8),
  ('00000000-0000-4000-8000-000000000438', NULL, '00000000-0000-4000-8000-000000000301', 'Bank Interest', 'income', 'landmark', '#22c55e', 9),
  ('00000000-0000-4000-8000-000000000439', NULL, '00000000-0000-4000-8000-000000000301', 'From Family', 'income', 'heart', '#f472b6', 10),
  ('00000000-0000-4000-8000-00000000043a', NULL, '00000000-0000-4000-8000-000000000301', 'Bonus', 'income', 'banknote', '#84cc16', 11)
ON CONFLICT (id) DO UPDATE
  SET name = EXCLUDED.name, type = EXCLUDED.type, icon = EXCLUDED.icon,
      color = EXCLUDED.color, position = EXCLUDED.position, parent_id = EXCLUDED.parent_id
  -- Never rewrite a row a user owns.
  WHERE categories.user_id IS NULL;

UPDATE categories SET position = 99
 WHERE id = '00000000-0000-4000-8000-000000000109' AND user_id IS NULL;

COMMIT;
