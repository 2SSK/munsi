import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CategoryLocal } from '@/types/category';
import { CATEGORIES_STORAGE_KEY } from '@/types/category';

/**
 * Default categories seeded on first app launch.
 * Includes common expense and income categories with subcategories.
 */
const DEFAULT_CATEGORIES: CategoryLocal[] = [
  // Expense categories
  { id: 'cat_food', name: 'Food & Dining', color: '#f97316', parentId: null },
  { id: 'cat_food_groceries', name: 'Groceries', color: '#fb923c', parentId: 'cat_food' },
  { id: 'cat_food_restaurants', name: 'Restaurants', color: '#fdba74', parentId: 'cat_food' },
  { id: 'cat_food_coffee', name: 'Coffee & Snacks', color: '#fed7aa', parentId: 'cat_food' },

  { id: 'cat_transport', name: 'Transportation', color: '#3b82f6', parentId: null },
  { id: 'cat_transport_fuel', name: 'Fuel', color: '#60a5fa', parentId: 'cat_transport' },
  { id: 'cat_transport_public', name: 'Public Transit', color: '#93c5fd', parentId: 'cat_transport' },
  { id: 'cat_transport_taxi', name: 'Taxi & Rideshare', color: '#bfdbfe', parentId: 'cat_transport' },

  { id: 'cat_shopping', name: 'Shopping', color: '#ec4899', parentId: null },
  { id: 'cat_shopping_clothes', name: 'Clothing', color: '#f472b6', parentId: 'cat_shopping' },
  { id: 'cat_shopping_electronics', name: 'Electronics', color: '#f9a8d4', parentId: 'cat_shopping' },
  { id: 'cat_shopping_home', name: 'Home & Garden', color: '#fbcfe8', parentId: 'cat_shopping' },

  { id: 'cat_bills', name: 'Bills & Utilities', color: '#8b5cf6', parentId: null },
  { id: 'cat_bills_electric', name: 'Electricity', color: '#a78bfa', parentId: 'cat_bills' },
  { id: 'cat_bills_water', name: 'Water', color: '#c4b5fd', parentId: 'cat_bills' },
  { id: 'cat_bills_internet', name: 'Internet & Phone', color: '#ddd6fe', parentId: 'cat_bills' },
  { id: 'cat_bills_rent', name: 'Rent / Mortgage', color: '#ede9fe', parentId: 'cat_bills' },

  { id: 'cat_health', name: 'Health & Fitness', color: '#10b981', parentId: null },
  { id: 'cat_health_medical', name: 'Medical', color: '#34d399', parentId: 'cat_health' },
  { id: 'cat_health_pharmacy', name: 'Pharmacy', color: '#6ee7b7', parentId: 'cat_health' },
  { id: 'cat_health_gym', name: 'Gym & Sports', color: '#a7f3d0', parentId: 'cat_health' },

  { id: 'cat_entertainment', name: 'Entertainment', color: '#f43f5e', parentId: null },
  { id: 'cat_entertainment_movies', name: 'Movies & Shows', color: '#fb7185', parentId: 'cat_entertainment' },
  { id: 'cat_entertainment_games', name: 'Games', color: '#fda4af', parentId: 'cat_entertainment' },
  { id: 'cat_entertainment_subscriptions', name: 'Subscriptions', color: '#fecdd3', parentId: 'cat_entertainment' },

  { id: 'cat_education', name: 'Education', color: '#0ea5e9', parentId: null },
  { id: 'cat_education_courses', name: 'Courses', color: '#38bdf8', parentId: 'cat_education' },
  { id: 'cat_education_books', name: 'Books', color: '#7dd3fc', parentId: 'cat_education' },

  { id: 'cat_travel', name: 'Travel', color: '#14b8a6', parentId: null },
  { id: 'cat_travel_flights', name: 'Flights', color: '#2dd4bf', parentId: 'cat_travel' },
  { id: 'cat_travel_hotels', name: 'Hotels', color: '#5eead4', parentId: 'cat_travel' },

  // Income categories
  { id: 'cat_income', name: 'Income', color: '#22c55e', parentId: null },
  { id: 'cat_income_salary', name: 'Salary', color: '#4ade80', parentId: 'cat_income' },
  { id: 'cat_income_freelance', name: 'Freelance', color: '#86efac', parentId: 'cat_income' },
  { id: 'cat_income_investment', name: 'Investments', color: '#bbf7d0', parentId: 'cat_income' },
  { id: 'cat_income_gifts', name: 'Gifts', color: '#dcfce7', parentId: 'cat_income' },

  // Other
  { id: 'cat_other', name: 'Other', color: '#6b7280', parentId: null },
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
