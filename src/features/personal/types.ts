import { Transaction, Account, Category } from '@/types';

export interface PersonalState {
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  selectedAccount: string | null;
  currentMonth: Date;
  isLoading: boolean;
  error: string | null;
}

export interface TransactionFilters {
  accountId?: string;
  categoryId?: string;
  type?: 'income' | 'expense';
  startDate?: string;
  endDate?: string;
}

export interface MonthlyStats {
  income: number;
  expenses: number;
  balance: number;
}

export interface TransactionGroup {
  date: string;
  label: string;
  transactions: Transaction[];
  data: Transaction[];
}
