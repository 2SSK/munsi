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
