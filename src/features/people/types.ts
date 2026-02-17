export interface Person {
  id: string;
  name: string;
  note?: string;
  balance: number;
  transactionCount: number;
}

export interface PersonTransaction {
  id: string;
  personId: string;
  description: string;
  amount: number;
  type: 'credit' | 'debit';
  date: string;
}

export interface PeopleState {
  people: Person[];
  transactions: Record<string, PersonTransaction[]>;
  isLoading: boolean;
  error: string | null;
}
