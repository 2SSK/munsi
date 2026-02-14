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
  MoreHorizontal 
} from 'lucide-react-native';

export interface Account {
  id: string;
  name: string;
  type: 'bank' | 'cash' | 'credit' | 'wallet';
  balance: number;
  pending?: number;
}

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  account: string;
  date: string;
}

export const mockAccounts: Account[] = [
  { id: '1', name: 'Main Checking', type: 'bank', balance: 5420.75, pending: 125.00 },
  { id: '2', name: 'Savings', type: 'bank', balance: 12850.00 },
  { id: '3', name: 'Cash', type: 'cash', balance: 340.00 },
  { id: '4', name: 'Apple Card', type: 'credit', balance: -1245.32 },
  { id: '5', name: 'Venmo', type: 'wallet', balance: 89.50 },
  { id: '6', name: 'PayPal', type: 'wallet', balance: 215.80 },
];

export const mockTransactions: Transaction[] = [
  { id: '1', description: 'Whole Foods Market', amount: 89.42, type: 'expense', category: 'food', account: 'Apple Card', date: '2025-01-15' },
  { id: '2', description: 'Monthly Salary', amount: 5200.00, type: 'income', category: 'salary', account: 'Main Checking', date: '2025-01-15' },
  { id: '3', description: 'Uber Ride', amount: 24.50, type: 'expense', category: 'transport', account: 'Apple Card', date: '2025-01-15' },
  { id: '4', description: 'Blue Bottle Coffee', amount: 6.75, type: 'expense', category: 'coffee', account: 'Cash', date: '2025-01-14' },
  { id: '5', description: 'Netflix Subscription', amount: 15.99, type: 'expense', category: 'tech', account: 'Main Checking', date: '2025-01-14' },
  { id: '6', description: 'Rent Payment', amount: 2100.00, type: 'expense', category: 'home', account: 'Main Checking', date: '2025-01-13' },
  { id: '7', description: 'Amazon Purchase', amount: 45.99, type: 'expense', category: 'shopping', account: 'Apple Card', date: '2025-01-13' },
  { id: '8', description: 'Gym Membership', amount: 49.00, type: 'expense', category: 'health', account: 'Main Checking', date: '2025-01-12' },
  { id: '9', description: 'Freelance Payment', amount: 850.00, type: 'income', category: 'salary', account: 'PayPal', date: '2025-01-12' },
  { id: '10', description: 'Delta Airlines', amount: 320.00, type: 'expense', category: 'travel', account: 'Apple Card', date: '2025-01-11' },
];

export const mockCategories = [
  { id: 'food', name: 'Food & Dining', icon: Utensils, color: 'orange' },
  { id: 'shopping', name: 'Shopping', icon: ShoppingBag, color: 'pink' },
  { id: 'transport', name: 'Transport', icon: Car, color: 'blue' },
  { id: 'coffee', name: 'Coffee', icon: Coffee, color: 'amber' },
  { id: 'home', name: 'Home', icon: Home, color: 'emerald' },
  { id: 'tech', name: 'Tech', icon: Smartphone, color: 'violet' },
  { id: 'travel', name: 'Travel', icon: Plane, color: 'cyan' },
  { id: 'health', name: 'Health', icon: Heart, color: 'rose' },
  { id: 'other', name: 'Other', icon: MoreHorizontal, color: 'gray' },
];

export function groupTransactionsByDate(transactions: Transaction[]) {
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
      data: items, // Required by SectionList
    }));
}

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

export const categorySpending = [
  { category: 'Food & Dining', amount: 485.50, percent: 28 },
  { category: 'Transport', amount: 320.00, percent: 18 },
  { category: 'Shopping', amount: 280.00, percent: 16 },
  { category: 'Home', amount: 2100.00, percent: 12 },
  { category: 'Tech', amount: 165.99, percent: 10 },
  { category: 'Other', amount: 280.00, percent: 16 },
];

// People tracking
export interface Person {
  id: string;
  name: string;
  note?: string;
  balance: number; // positive = they owe you, negative = you owe them
  transactionCount: number;
}

export interface PersonTransaction {
  id: string;
  personId: string;
  description: string;
  amount: number;
  type: 'credit' | 'debit'; // credit = they gave you, debit = you gave them
  date: string;
}

export const mockPeople: Person[] = [
  { id: '1', name: 'Alex Chen', note: 'Roommate', balance: 245.00, transactionCount: 5 },
  { id: '2', name: 'Sarah Miller', note: 'Friend', balance: -120.50, transactionCount: 3 },
  { id: '3', name: 'Mike Johnson', balance: 0, transactionCount: 2 },
  { id: '4', name: 'Emma Wilson', note: 'Colleague', balance: 89.00, transactionCount: 4 },
];

export const mockPersonTransactions: PersonTransaction[] = [
  { id: '1', personId: '1', description: 'Split dinner bill', amount: 45.00, type: 'debit', date: 'Jan 15, 2025' },
  { id: '2', personId: '1', description: 'Paid back for groceries', amount: 120.00, type: 'credit', date: 'Jan 14, 2025' },
  { id: '3', personId: '1', description: 'Movie tickets', amount: 30.00, type: 'debit', date: 'Jan 12, 2025' },
  { id: '4', personId: '2', description: 'Birthday gift split', amount: 60.50, type: 'debit', date: 'Jan 13, 2025' },
  { id: '5', personId: '2', description: 'Coffee run', amount: 12.00, type: 'debit', date: 'Jan 11, 2025' },
  { id: '6', personId: '4', description: 'Lunch', amount: 25.00, type: 'credit', date: 'Jan 14, 2025' },
];

// Income sources for Business tab
export interface IncomeSource {
  id: string;
  name: string;
  type: 'salary' | 'business' | 'freelance' | 'investment' | 'other';
  monthlyIncome: number;
  lastActivity: string;
}

export interface SourceTransaction {
  id: string;
  sourceId: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  date: string;
}

export const mockIncomeSources: IncomeSource[] = [
  { id: '1', name: 'Primary Salary', type: 'salary', monthlyIncome: 5200.00, lastActivity: 'Jan 15, 2025' },
  { id: '2', name: 'Brick Kiln', type: 'business', monthlyIncome: 2400.00, lastActivity: 'Jan 14, 2025' },
  { id: '3', name: 'Freelance Design', type: 'freelance', monthlyIncome: 850.00, lastActivity: 'Jan 12, 2025' },
  { id: '4', name: 'Stock Dividends', type: 'investment', monthlyIncome: 125.00, lastActivity: 'Jan 10, 2025' },
];

export const mockSourceTransactions: SourceTransaction[] = [
  { id: '1', sourceId: '1', description: 'January Salary', amount: 5200.00, type: 'income', date: 'Jan 15, 2025' },
  { id: '2', sourceId: '2', description: 'Weekly batch sale', amount: 800.00, type: 'income', date: 'Jan 14, 2025' },
  { id: '3', sourceId: '2', description: 'Raw materials', amount: 320.00, type: 'expense', date: 'Jan 13, 2025' },
  { id: '4', sourceId: '2', description: 'Weekly batch sale', amount: 750.00, type: 'income', date: 'Jan 07, 2025' },
  { id: '5', sourceId: '3', description: 'Logo design project', amount: 450.00, type: 'income', date: 'Jan 12, 2025' },
  { id: '6', sourceId: '3', description: 'Website mockup', amount: 400.00, type: 'income', date: 'Jan 05, 2025' },
  { id: '7', sourceId: '4', description: 'Q4 Dividends', amount: 125.00, type: 'income', date: 'Jan 10, 2025' },
];

