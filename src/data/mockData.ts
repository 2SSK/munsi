/**
 * @deprecated Use @/services/mock instead
 * This file is kept for backward compatibility during migration
 * 
 * Migration guide:
 * - Replace: import { mockTransactions } from '@/data/mockData'
 * - With: import { mockTransactions } from '@/services/mock'
 */

export {
  mockAccounts,
  mockTransactions,
  mockCategories,
  groupTransactionsByDate,
} from '@/services/mock';

export type {
  Account,
  Transaction,
  Category,
  TransactionGroup,
} from '@/services/mock';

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

