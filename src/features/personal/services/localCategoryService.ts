import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CategoryLocal } from '@/types/category';
import { CATEGORIES_STORAGE_KEY } from '@/types/category';

/**
 * Default categories seeded on first app launch.
 * Includes common expense and income categories with subcategories.
 * Each category has a `type` matching the DB schema.
 */
const DEFAULT_CATEGORIES: CategoryLocal[] = [
  // Expense categories
  { id: 'cat_food', name: 'Food & Dining', type: 'expense', color: '#f97316', parentId: null },
  { id: 'cat_food_groceries', name: 'Groceries', type: 'expense', color: '#fb923c', parentId: 'cat_food' },
  { id: 'cat_food_restaurants', name: 'Restaurants', type: 'expense', color: '#fdba74', parentId: 'cat_food' },
  { id: 'cat_food_coffee', name: 'Coffee & Snacks', type: 'expense', color: '#fed7aa', parentId: 'cat_food' },

  { id: 'cat_transport', name: 'Transportation', type: 'expense', color: '#3b82f6', parentId: null },
  { id: 'cat_transport_fuel', name: 'Fuel', type: 'expense', color: '#60a5fa', parentId: 'cat_transport' },
  { id: 'cat_transport_public', name: 'Public Transit', type: 'expense', color: '#93c5fd', parentId: 'cat_transport' },
  { id: 'cat_transport_taxi', name: 'Taxi & Rideshare', type: 'expense', color: '#bfdbfe', parentId: 'cat_transport' },

  { id: 'cat_shopping', name: 'Shopping', type: 'expense', color: '#ec4899', parentId: null },
  { id: 'cat_shopping_clothes', name: 'Clothing', type: 'expense', color: '#f472b6', parentId: 'cat_shopping' },
  { id: 'cat_shopping_electronics', name: 'Electronics', type: 'expense', color: '#f9a8d4', parentId: 'cat_shopping' },
  { id: 'cat_shopping_home', name: 'Home & Garden', type: 'expense', color: '#fbcfe8', parentId: 'cat_shopping' },

  { id: 'cat_bills', name: 'Bills & Utilities', type: 'expense', color: '#8b5cf6', parentId: null },
  { id: 'cat_bills_electric', name: 'Electricity', type: 'expense', color: '#a78bfa', parentId: 'cat_bills' },
  { id: 'cat_bills_water', name: 'Water', type: 'expense', color: '#c4b5fd', parentId: 'cat_bills' },
  { id: 'cat_bills_internet', name: 'Internet & Phone', type: 'expense', color: '#ddd6fe', parentId: 'cat_bills' },
  { id: 'cat_bills_rent', name: 'Rent / Mortgage', type: 'expense', color: '#ede9fe', parentId: 'cat_bills' },

  { id: 'cat_health', name: 'Health & Fitness', type: 'expense', color: '#10b981', parentId: null },
  { id: 'cat_health_medical', name: 'Medical', type: 'expense', color: '#34d399', parentId: 'cat_health' },
  { id: 'cat_health_pharmacy', name: 'Pharmacy', type: 'expense', color: '#6ee7b7', parentId: 'cat_health' },
  { id: 'cat_health_gym', name: 'Gym & Sports', type: 'expense', color: '#a7f3d0', parentId: 'cat_health' },

  { id: 'cat_entertainment', name: 'Entertainment', type: 'expense', color: '#f43f5e', parentId: null },
  { id: 'cat_entertainment_movies', name: 'Movies & Shows', type: 'expense', color: '#fb7185', parentId: 'cat_entertainment' },
  { id: 'cat_entertainment_games', name: 'Games', type: 'expense', color: '#fda4af', parentId: 'cat_entertainment' },
  { id: 'cat_entertainment_subscriptions', name: 'Subscriptions', type: 'expense', color: '#fecdd3', parentId: 'cat_entertainment' },

  { id: 'cat_education', name: 'Education', type: 'expense', color: '#0ea5e9', parentId: null },
  { id: 'cat_education_courses', name: 'Courses', type: 'expense', color: '#38bdf8', parentId: 'cat_education' },
  { id: 'cat_education_books', name: 'Books', type: 'expense', color: '#7dd3fc', parentId: 'cat_education' },

  { id: 'cat_travel', name: 'Travel', type: 'expense', color: '#14b8a6', parentId: null },
  { id: 'cat_travel_flights', name: 'Flights', type: 'expense', color: '#2dd4bf', parentId: 'cat_travel' },
  { id: 'cat_travel_hotels', name: 'Hotels', type: 'expense', color: '#5eead4', parentId: 'cat_travel' },

  // Income categories
  { id: 'cat_income', name: 'Income', type: 'income', color: '#22c55e', parentId: null },
  { id: 'cat_income_salary', name: 'Salary', type: 'income', color: '#4ade80', parentId: 'cat_income' },
  { id: 'cat_income_freelance', name: 'Freelance', type: 'income', color: '#86efac', parentId: 'cat_income' },
  { id: 'cat_income_investment', name: 'Investments', type: 'income', color: '#bbf7d0', parentId: 'cat_income' },
  { id: 'cat_income_gifts', name: 'Gifts', type: 'income', color: '#dcfce7', parentId: 'cat_income' },

  // more food
  { id: 'cat_food_breakfast', name: 'Breakfast', type: 'expense', color: '#f59e0b', iconName: 'sun', parentId: 'cat_food' },
  { id: 'cat_food_lunch', name: 'Lunch', type: 'expense', color: '#65a30d', iconName: 'salad', parentId: 'cat_food' },
  { id: 'cat_food_dinner', name: 'Dinner', type: 'expense', color: '#ea580c', iconName: 'utensils', parentId: 'cat_food' },
  { id: 'cat_food_fast_food', name: 'Fast Food', type: 'expense', color: '#ef4444', iconName: 'pizza', parentId: 'cat_food' },
  { id: 'cat_food_cold_drinks_juice', name: 'Cold Drinks & Juice', type: 'expense', color: '#06b6d4', iconName: 'droplets', parentId: 'cat_food' },
  { id: 'cat_food_fruits', name: 'Fruits', type: 'expense', color: '#16a34a', iconName: 'leaf', parentId: 'cat_food' },
  { id: 'cat_food_milk_curd_eggs', name: 'Milk, Curd & Eggs', type: 'expense', color: '#60a5fa', iconName: 'droplets', parentId: 'cat_food' },
  { id: 'cat_food_sweets_desserts', name: 'Sweets & Desserts', type: 'expense', color: '#ec4899', iconName: 'ice-cream', parentId: 'cat_food' },
  { id: 'cat_food_food_delivery', name: 'Food Delivery', type: 'expense', color: '#f43f5e', iconName: 'bike', parentId: 'cat_food' },

  // more transport
  { id: 'cat_transport_auto_rickshaw', name: 'Auto & Rickshaw', type: 'expense', color: '#eab308', iconName: 'car', parentId: 'cat_transport' },
  { id: 'cat_transport_bike_taxi', name: 'Bike Taxi', type: 'expense', color: '#f59e0b', iconName: 'bike', parentId: 'cat_transport' },
  { id: 'cat_transport_parking_tolls', name: 'Parking & Tolls', type: 'expense', color: '#6366f1', iconName: 'credit-card', parentId: 'cat_transport' },
  { id: 'cat_transport_vehicle_service', name: 'Vehicle Service', type: 'expense', color: '#64748b', iconName: 'wrench', parentId: 'cat_transport' },

  // more shopping
  { id: 'cat_shopping_footwear', name: 'Footwear', type: 'expense', color: '#a855f7', iconName: 'shopping-bag', parentId: 'cat_shopping' },
  { id: 'cat_shopping_bags_accessories', name: 'Bags & Accessories', type: 'expense', color: '#db2777', iconName: 'umbrella', parentId: 'cat_shopping' },
  { id: 'cat_shopping_tailoring', name: 'Tailoring', type: 'expense', color: '#be185d', iconName: 'shirt', parentId: 'cat_shopping' },
  { id: 'cat_shopping_device_repair', name: 'Device Repair', type: 'expense', color: '#64748b', iconName: 'wrench', parentId: 'cat_shopping' },

  // more bills
  { id: 'cat_bills_mobile_recharge', name: 'Mobile Recharge', type: 'expense', color: '#7c3aed', iconName: 'smartphone', parentId: 'cat_bills' },
  { id: 'cat_bills_data_add_on', name: 'Data Add-on', type: 'expense', color: '#0ea5e9', iconName: 'wifi', parentId: 'cat_bills' },
  { id: 'cat_bills_pg_hostel', name: 'PG / Hostel', type: 'expense', color: '#8b5cf6', iconName: 'hotel', parentId: 'cat_bills' },
  { id: 'cat_bills_cooking_gas', name: 'Cooking Gas', type: 'expense', color: '#f97316', iconName: 'fuel', parentId: 'cat_bills' },
  { id: 'cat_bills_dth_cable', name: 'DTH & Cable', type: 'expense', color: '#6366f1', iconName: 'tv', parentId: 'cat_bills' },

  // more health
  { id: 'cat_health_lab_tests', name: 'Lab Tests', type: 'expense', color: '#0d9488', iconName: 'flask-conical', parentId: 'cat_health' },
  { id: 'cat_health_supplements', name: 'Supplements', type: 'expense', color: '#22c55e', iconName: 'salad', parentId: 'cat_health' },
  { id: 'cat_health_eye_dental_care', name: 'Eye & Dental Care', type: 'expense', color: '#0ea5e9', iconName: 'heart-pulse', parentId: 'cat_health' },

  // more entertainment
  { id: 'cat_entertainment_parties_outings', name: 'Parties & Outings', type: 'expense', color: '#f43f5e', iconName: 'cake', parentId: 'cat_entertainment' },
  { id: 'cat_entertainment_hobbies', name: 'Hobbies', type: 'expense', color: '#a855f7', iconName: 'palette', parentId: 'cat_entertainment' },

  // more education
  { id: 'cat_education_college_fees', name: 'College Fees', type: 'expense', color: '#0284c7', iconName: 'graduation-cap', parentId: 'cat_education' },
  { id: 'cat_education_exam_fees', name: 'Exam Fees', type: 'expense', color: '#0369a1', iconName: 'school', parentId: 'cat_education' },
  { id: 'cat_education_stationery', name: 'Stationery', type: 'expense', color: '#0891b2', iconName: 'palette', parentId: 'cat_education' },
  { id: 'cat_education_printing_xerox', name: 'Printing & Xerox', type: 'expense', color: '#64748b', iconName: 'monitor', parentId: 'cat_education' },

  // more travel
  { id: 'cat_travel_train_tickets', name: 'Train Tickets', type: 'expense', color: '#0d9488', iconName: 'train-front', parentId: 'cat_travel' },
  { id: 'cat_travel_bus_tickets', name: 'Bus Tickets', type: 'expense', color: '#0891b2', iconName: 'bus', parentId: 'cat_travel' },
  { id: 'cat_travel_sightseeing', name: 'Sightseeing', type: 'expense', color: '#14b8a6', iconName: 'compass', parentId: 'cat_travel' },

  { id: 'cat_personal', name: 'Personal Care', type: 'expense', color: '#d946ef', iconName: 'flower-2', parentId: null },
  { id: 'cat_personal_haircut_salon', name: 'Haircut & Salon', type: 'expense', color: '#c026d3', iconName: 'flower-2', parentId: 'cat_personal' },
  { id: 'cat_personal_toiletries', name: 'Toiletries', type: 'expense', color: '#a21caf', iconName: 'droplets', parentId: 'cat_personal' },
  { id: 'cat_personal_skin_care', name: 'Skin Care', type: 'expense', color: '#e879a6', iconName: 'sun', parentId: 'cat_personal' },

  { id: 'cat_household', name: 'Household', type: 'expense', color: '#ca8a04', iconName: 'home', parentId: null },
  { id: 'cat_household_laundry_cleaning', name: 'Laundry & Cleaning', type: 'expense', color: '#0ea5e9', iconName: 'droplets', parentId: 'cat_household' },
  { id: 'cat_household_kitchen_items', name: 'Kitchen Items', type: 'expense', color: '#ca8a04', iconName: 'utensils', parentId: 'cat_household' },
  { id: 'cat_household_bedding_furniture', name: 'Bedding & Furniture', type: 'expense', color: '#a16207', iconName: 'sofa', parentId: 'cat_household' },
  { id: 'cat_household_repairs_hardware', name: 'Repairs & Hardware', type: 'expense', color: '#78716c', iconName: 'hammer', parentId: 'cat_household' },

  { id: 'cat_family', name: 'Family', type: 'expense', color: '#e11d48', iconName: 'heart', parentId: null },
  { id: 'cat_family_parents', name: 'Parents', type: 'expense', color: '#e11d48', iconName: 'heart', parentId: 'cat_family' },
  { id: 'cat_family_siblings', name: 'Siblings', type: 'expense', color: '#f472b6', iconName: 'life-buoy', parentId: 'cat_family' },
  { id: 'cat_family_pocket_money', name: 'Pocket Money', type: 'expense', color: '#fb7185', iconName: 'wallet', parentId: 'cat_family' },

  { id: 'cat_giving', name: 'Gifts & Giving', type: 'expense', color: '#f43f5e', iconName: 'gift', parentId: null },
  { id: 'cat_giving_gifts_given', name: 'Gifts Given', type: 'expense', color: '#f43f5e', iconName: 'gift', parentId: 'cat_giving' },
  { id: 'cat_giving_festivals', name: 'Festivals', type: 'expense', color: '#f59e0b', iconName: 'sun', parentId: 'cat_giving' },
  { id: 'cat_giving_temple_donations', name: 'Temple & Donations', type: 'expense', color: '#ea580c', iconName: 'landmark', parentId: 'cat_giving' },

  { id: 'cat_savings', name: 'Savings', type: 'expense', color: '#059669', iconName: 'piggy-bank', parentId: null },
  { id: 'cat_savings_sip_mutual_funds', name: 'SIP & Mutual Funds', type: 'expense', color: '#059669', iconName: 'trending-up', parentId: 'cat_savings' },
  { id: 'cat_savings_stocks', name: 'Stocks', type: 'expense', color: '#10b981', iconName: 'trending-up', parentId: 'cat_savings' },
  { id: 'cat_savings_fixed_deposit', name: 'Fixed Deposit', type: 'expense', color: '#047857', iconName: 'piggy-bank', parentId: 'cat_savings' },

  { id: 'cat_finance', name: 'Finance', type: 'expense', color: '#475569', iconName: 'landmark', parentId: null },
  { id: 'cat_finance_insurance_lic', name: 'Insurance & LIC', type: 'expense', color: '#475569', iconName: 'umbrella', parentId: 'cat_finance' },
  { id: 'cat_finance_loans_emi', name: 'Loans & EMI', type: 'expense', color: '#b45309', iconName: 'banknote', parentId: 'cat_finance' },
  { id: 'cat_finance_bank_charges', name: 'Bank Charges', type: 'expense', color: '#64748b', iconName: 'landmark', parentId: 'cat_finance' },
  { id: 'cat_finance_taxes', name: 'Taxes', type: 'expense', color: '#334155', iconName: 'dollar-sign', parentId: 'cat_finance' },

  // more income
  { id: 'cat_income_refunds_cashback', name: 'Refunds & Cashback', type: 'income', color: '#14b8a6', iconName: 'repeat', parentId: 'cat_income' },
  { id: 'cat_income_bank_interest', name: 'Bank Interest', type: 'income', color: '#22c55e', iconName: 'landmark', parentId: 'cat_income' },
  { id: 'cat_income_from_family', name: 'From Family', type: 'income', color: '#f472b6', iconName: 'heart', parentId: 'cat_income' },
  { id: 'cat_income_bonus', name: 'Bonus', type: 'income', color: '#84cc16', iconName: 'banknote', parentId: 'cat_income' },

  // Other
  { id: 'cat_other', name: 'Other', type: 'expense', color: '#6b7280', parentId: null },
];

const SEEDED_FLAG_KEY = 'munsi:categories:seeded';

export const localCategoryService = {
  async fetchAll(): Promise<CategoryLocal[]> {
    try {
      const raw = await AsyncStorage.getItem(CATEGORIES_STORAGE_KEY);
      if (!raw) return [];
      return JSON.parse(raw) as CategoryLocal[];
    } catch (e) {
      console.error('[LocalCategoryService] fetchAll failed', e);
      return [];
    }
  },

  async persistAll(categories: CategoryLocal[]): Promise<void> {
    try {
      await AsyncStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(categories));
    } catch (e) {
      console.error('[LocalCategoryService] persistAll failed', e);
    }
  },

  /**
   * Seed default categories if this is the first launch.
   * Returns true if seeding occurred, false if already seeded.
   */
  async seedDefaultsIfNeeded(): Promise<boolean> {
    try {
      const seeded = await AsyncStorage.getItem(SEEDED_FLAG_KEY);
      if (seeded === 'true') return false;

      const existing = await this.fetchAll();
      if (existing.length > 0) {
        // User already has categories, mark as seeded
        await AsyncStorage.setItem(SEEDED_FLAG_KEY, 'true');
        return false;
      }

      // Seed defaults
      await this.persistAll(DEFAULT_CATEGORIES);
      await AsyncStorage.setItem(SEEDED_FLAG_KEY, 'true');
      return true;
    } catch (e) {
      console.error('[LocalCategoryService] seedDefaultsIfNeeded failed', e);
      return false;
    }
  },
};
