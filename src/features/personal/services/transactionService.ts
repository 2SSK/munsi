import { Transaction, Account } from '@/types';
import { mockTransactions, mockAccounts, mockCategories } from '@/data/mockData';

interface CategoryWithIcon {
  id: string;
  name: string;
  icon: any;
  color: string;
}

class TransactionService {
  async fetchTransactions(): Promise<Transaction[]> {
    // Simulate async API call
    return Promise.resolve(mockTransactions);
  }

  async fetchAccounts(): Promise<Account[]> {
    // Simulate async API call
    return Promise.resolve(mockAccounts);
  }

  async fetchCategories(): Promise<CategoryWithIcon[]> {
    // Simulate async API call
    return Promise.resolve(mockCategories);
  }

  async createTransaction(data: Omit<Transaction, 'id'>): Promise<Transaction> {
    // TODO: Replace with actual API call
    return { 
      ...data, 
      id: Math.random().toString(36).substr(2, 9) 
    };
  }

  calculateMonthlyStats(
    transactions: Transaction[],
    month: Date
  ): { income: number; expenses: number; balance: number } {
    const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
    const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 0);

    const monthTransactions = transactions.filter(t => {
      const date = new Date(t.date);
      return date >= monthStart && date <= monthEnd;
    });

    const income = monthTransactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);

    const expenses = monthTransactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);

    return { income, expenses, balance: income - expenses };
  }
}

export const transactionService = new TransactionService();
