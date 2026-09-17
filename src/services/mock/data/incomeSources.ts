/**
 * Income Sources Mock Data
 *
 * Mock income sources and source transactions for the Business tab and detail screen.
 *
 * @module services/mock/data
 */

// ==========================================
// Income Source Types
// ==========================================

export type IncomeSourceType = 'salary' | 'business' | 'freelance' | 'investment' | 'rental' | 'other';

export interface IncomeSource {
  id: string;
  name: string;
  type: IncomeSourceType;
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

// ==========================================
// Income Source Mock Data
// ==========================================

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