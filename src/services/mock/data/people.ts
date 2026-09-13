/**
 * People Mock Data
 *
 * Mock people and person transactions for the People tab and detail screen.
 *
 * @module services/mock/data
 */

// ==========================================
// People Types
// ==========================================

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

// ==========================================
// People Mock Data
// ==========================================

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