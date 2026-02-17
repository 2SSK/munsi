export type IncomeSourceType = 'salary' | 'business' | 'freelance' | 'investment' | 'other';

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

export interface BusinessState {
  sources: IncomeSource[];
  transactions: Record<string, SourceTransaction[]>;
  isLoading: boolean;
  error: string | null;
}

export interface BusinessStats {
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
  sourceBreakdown: Record<string, number>;
}
