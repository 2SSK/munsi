/**
 * Mock Data Service
 * 
 * Centralized mock data for development and testing.
 * Organized by domain (personal finance, business, people).
 * 
 * @module services/mock
 */

import { LucideIcon } from 'lucide-react-native';
import { 
  Utensils, 
  ShoppingBag, 
  Car, 
  Coffee, 
  Home, 
  Smartphone, 
  Plane, 
  Heart,
  MoreHorizontal,
  DollarSign,
  TrendingUp,
  CreditCard,
  Leaf,
  Music,
  GraduationCap,
  Briefcase,
  Wifi,
  Zap,
  Droplets,
  Shirt,
  Gamepad2,
  BookOpen,
  Hotel,
  Gift,
  Stethoscope,
  Pill,
  Dumbbell,
  Clapperboard,
  Bike,
  Bus,
  Fuel,
  Pizza,
  Salad,
  ShoppingCart,
  Monitor,
  Sofa,
} from 'lucide-react-native';

// ==========================================
// Type Definitions
// ==========================================

export interface Account {
  id: string;
  name: string;
  type: 'bank' | 'cash' | 'credit' | 'wallet' | 'investment' | 'other';
  balance: number;
  pending?: number;
  color?: string;
  currency?: string;
  creditLimit?: number;
  isActive?: boolean;
}

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  accountId: string;
  account: string;
  date: string;
}

export type CategoryType = 'expense' | 'income' | 'transfer';

export interface Category {
  id: string;
  name: string;
  icon: LucideIcon;
  color: string;
  type: CategoryType;
  parentId?: string | null;
}

// ==========================================
// Personal Finance Mock Data
// ==========================================

export const mockAccounts: Account[] = [
  { id: '1', name: 'Main Checking', type: 'bank', balance: 5420.75, pending: 125.00, color: '#004B8D', currency: 'USD' },
  { id: '2', name: 'Savings', type: 'bank', balance: 12850.00, color: '#10B981', currency: 'USD' },
  { id: '3', name: 'Cash', type: 'cash', balance: 340.00, color: '#F59E0B', currency: 'USD' },
  { id: '4', name: 'Apple Card', type: 'credit', balance: -1245.32, creditLimit: 5000, color: '#F58220', currency: 'USD' },
  { id: '5', name: 'Venmo', type: 'wallet', balance: 89.50, color: '#008CFF', currency: 'USD' },
  { id: '6', name: 'PayPal', type: 'wallet', balance: 215.80, color: '#003087', currency: 'USD' },
];

export const mockTransactions: Transaction[] = [
  { id: '1', description: 'Whole Foods Market', amount: 89.42, type: 'expense', category: 'food_groceries', accountId: '4', account: 'Apple Card', date: '2025-01-15' },
  { id: '2', description: 'Monthly Salary', amount: 5200.00, type: 'income', category: 'salary', accountId: '1', account: 'Main Checking', date: '2025-01-15' },
  { id: '3', description: 'Uber Ride', amount: 24.50, type: 'expense', category: 'transport_taxi', accountId: '4', account: 'Apple Card', date: '2025-01-15' },
  { id: '4', description: 'Blue Bottle Coffee', amount: 6.75, type: 'expense', category: 'food_coffee', accountId: '3', account: 'Cash', date: '2025-01-14' },
  { id: '5', description: 'Netflix Subscription', amount: 15.99, type: 'expense', category: 'entertainment_movies', accountId: '1', account: 'Main Checking', date: '2025-01-14' },
  { id: '6', description: 'Rent Payment', amount: 2100.00, type: 'expense', category: 'bills_rent', accountId: '1', account: 'Main Checking', date: '2025-01-13' },
  { id: '7', description: 'Amazon Purchase', amount: 45.99, type: 'expense', category: 'shopping_electronics', accountId: '4', account: 'Apple Card', date: '2025-01-13' },
  { id: '8', description: 'Gym Membership', amount: 49.00, type: 'expense', category: 'health_gym', accountId: '1', account: 'Main Checking', date: '2025-01-12' },
  { id: '9', description: 'Freelance Payment', amount: 850.00, type: 'income', category: 'freelance', accountId: '6', account: 'PayPal', date: '2025-01-12' },
  { id: '10', description: 'Delta Airlines', amount: 320.00, type: 'expense', category: 'travel_flights', accountId: '4', account: 'Apple Card', date: '2025-01-11' },
  // Additional transactions for February 2026
  { id: '11', description: 'Grocery Shopping', amount: 156.89, type: 'expense', category: 'food_groceries', accountId: '1', account: 'Main Checking', date: '2026-02-15' },
  { id: '12', description: 'Salary Deposit', amount: 5500.00, type: 'income', category: 'salary', accountId: '1', account: 'Main Checking', date: '2026-02-01' },
  { id: '13', description: 'Electric Bill', amount: 89.32, type: 'expense', category: 'bills_electric', accountId: '1', account: 'Main Checking', date: '2026-02-10' },
  { id: '14', description: 'Gas Station', amount: 45.00, type: 'expense', category: 'transport_fuel', accountId: '3', account: 'Cash', date: '2026-02-12' },
];

export const mockCategories: Category[] = [
  // Expense parent categories
  { id: 'food', name: 'Food & Dining', icon: Utensils, color: '#f97316', type: 'expense' },
  { id: 'food_groceries', name: 'Groceries', icon: ShoppingCart, color: '#fb923c', type: 'expense', parentId: 'food' },
  { id: 'food_restaurants', name: 'Restaurants', icon: Pizza, color: '#fdba74', type: 'expense', parentId: 'food' },
  { id: 'food_coffee', name: 'Coffee & Snacks', icon: Coffee, color: '#fed7aa', type: 'expense', parentId: 'food' },
  { id: 'food_salad', name: 'Healthy Food', icon: Salad, color: '#f59e0b', type: 'expense', parentId: 'food' },

  { id: 'transport', name: 'Transportation', icon: Car, color: '#3b82f6', type: 'expense' },
  { id: 'transport_fuel', name: 'Fuel', icon: Fuel, color: '#60a5fa', type: 'expense', parentId: 'transport' },
  { id: 'transport_public', name: 'Public Transit', icon: Bus, color: '#93c5fd', type: 'expense', parentId: 'transport' },
  { id: 'transport_taxi', name: 'Taxi & Rideshare', icon: Car, color: '#bfdbfe', type: 'expense', parentId: 'transport' },
  { id: 'transport_bike', name: 'Bike Sharing', icon: Bike, color: '#6366f1', type: 'expense', parentId: 'transport' },

  { id: 'shopping', name: 'Shopping', icon: ShoppingBag, color: '#ec4899', type: 'expense' },
  { id: 'shopping_clothes', name: 'Clothing', icon: Shirt, color: '#f472b6', type: 'expense', parentId: 'shopping' },
  { id: 'shopping_electronics', name: 'Electronics', icon: Monitor, color: '#f9a8d4', type: 'expense', parentId: 'shopping' },
  { id: 'shopping_home', name: 'Home & Garden', icon: Sofa, color: '#fbcfe8', type: 'expense', parentId: 'shopping' },

  { id: 'bills', name: 'Bills & Utilities', icon: CreditCard, color: '#8b5cf6', type: 'expense' },
  { id: 'bills_electric', name: 'Electricity', icon: Zap, color: '#a78bfa', type: 'expense', parentId: 'bills' },
  { id: 'bills_water', name: 'Water', icon: Droplets, color: '#c4b5fd', type: 'expense', parentId: 'bills' },
  { id: 'bills_internet', name: 'Internet & Phone', icon: Wifi, color: '#ddd6fe', type: 'expense', parentId: 'bills' },
  { id: 'bills_rent', name: 'Rent / Mortgage', icon: Home, color: '#ede9fe', type: 'expense', parentId: 'bills' },

  { id: 'health', name: 'Health & Fitness', icon: Heart, color: '#10b981', type: 'expense' },
  { id: 'health_medical', name: 'Medical', icon: Stethoscope, color: '#34d399', type: 'expense', parentId: 'health' },
  { id: 'health_pharmacy', name: 'Pharmacy', icon: Pill, color: '#6ee7b7', type: 'expense', parentId: 'health' },
  { id: 'health_gym', name: 'Gym & Sports', icon: Dumbbell, color: '#a7f3d0', type: 'expense', parentId: 'health' },

  { id: 'entertainment', name: 'Entertainment', icon: MoreHorizontal, color: '#f43f5e', type: 'expense' },
  { id: 'entertainment_movies', name: 'Movies & Shows', icon: Clapperboard, color: '#fb7185', type: 'expense', parentId: 'entertainment' },
  { id: 'entertainment_games', name: 'Games', icon: Gamepad2, color: '#fda4af', type: 'expense', parentId: 'entertainment' },
  { id: 'entertainment_music', name: 'Music', icon: Music, color: '#fecdd3', type: 'expense', parentId: 'entertainment' },

  { id: 'education', name: 'Education', icon: GraduationCap, color: '#0ea5e9', type: 'expense' },
  { id: 'education_courses', name: 'Courses', icon: BookOpen, color: '#38bdf8', type: 'expense', parentId: 'education' },
  { id: 'education_books', name: 'Books', icon: BookOpen, color: '#7dd3fc', type: 'expense', parentId: 'education' },

  { id: 'travel', name: 'Travel', icon: Plane, color: '#14b8a6', type: 'expense' },
  { id: 'travel_flights', name: 'Flights', icon: Plane, color: '#2dd4bf', type: 'expense', parentId: 'travel' },
  { id: 'travel_hotels', name: 'Hotels', icon: Hotel, color: '#5eead4', type: 'expense', parentId: 'travel' },

  { id: 'personal_care', name: 'Personal Care', icon: Leaf, color: '#059669', type: 'expense' },

  // Income categories
  { id: 'salary', name: 'Salary', icon: Briefcase, color: '#22c55e', type: 'income' },
  { id: 'freelance', name: 'Freelance', icon: DollarSign, color: '#4ade80', type: 'income' },
  { id: 'investment', name: 'Investments', icon: TrendingUp, color: '#86efac', type: 'income' },
  { id: 'gifts', name: 'Gifts', icon: Gift, color: '#bbf7d0', type: 'income' },

  // Other
  { id: 'other', name: 'Other', icon: MoreHorizontal, color: '#6b7280', type: 'expense' },
];

// ==========================================
// Utility Functions
// ==========================================

export interface TransactionGroup {
  date: string;
  label: string;
  transactions: Transaction[];
  data: Transaction[]; // Required by SectionList
}

/**
 * Groups transactions by date and sorts them in descending order
 * @param transactions - Array of transactions to group
 * @returns Grouped transactions with formatted date labels
 */
export function groupTransactionsByDate(transactions: Transaction[]): TransactionGroup[] {
  const groups: Record<string, Transaction[]> = {};
  
  transactions.forEach((t) => {
    if (!groups[t.date]) {
      groups[t.date] = [];
    }
    groups[t.date].push(t);
  });
  
  return Object.entries(groups)
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, items]) => ({
      date,
      label: formatDateLabel(date),
      transactions: items,
      data: items,
    }));
}

/**
 * Formats a date string into a human-readable label
 * @param dateStr - ISO date string (YYYY-MM-DD)
 * @returns Formatted label (Today, Yesterday, or weekday/date)
 */
function formatDateLabel(dateStr: string): string {
  const date = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  if (dateStr === today.toISOString().split('T')[0]) {
    return 'Today';
  }
  if (dateStr === yesterday.toISOString().split('T')[0]) {
    return 'Yesterday';
  }
  
  return date.toLocaleDateString('en-US', { 
    weekday: 'short', 
    month: 'short', 
    day: 'numeric' 
  });
}
