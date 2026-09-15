/**
 * People API Layer
 * 
 * Centralized data access for people management features including persons
 * and their transactions. Supports both mock mode (development) and real API mode.
 * 
 * @module features/people/api
 * 
 * @example
 * ```typescript
 * // Fetch all people
 * const people = await peopleApi.list();
 * 
 * // Get person with transactions
 * const person = await peopleApi.getById('person-1');
 * 
 * // Create new person
 * const person = await peopleApi.create({
 *   name: 'John Doe',
 *   note: 'Freelance client',
 * });
 * ```
 */

import type { Person, PersonTransaction } from '@/types';
import type {
  CreatePersonInput,
  UpdatePersonInput,
  CreatePersonTransactionInput,
  UpdatePersonTransactionInput,
  PersonFilters,
  PersonWithStats,
} from '../types';

/**
 * Feature flag to enable mock mode
 * Set to false when backend API is ready
 */
const USE_MOCK_MODE = true;

/**
 * Simulates network delay for realistic testing
 */
const simulateDelay = (ms: number = 300): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

// ==========================================
// Mock Data
// ==========================================

/**
 * Mock people data for development
 */
const mockPeople: Person[] = [
  {
    id: 'person-1',
    name: 'Alice Johnson',
    note: 'Freelance design client',
    interestRate: 2,
    balance: 850.0,
    transactionCount: 5,
  },
  {
    id: 'person-2',
    name: 'Bob Smith',
    note: 'Office rent landlord',
    balance: -1200.0,
    transactionCount: 12,
  },
  {
    id: 'person-3',
    name: 'Carol Davis',
    note: 'Business partner',
    balance: 2500.0,
    transactionCount: 8,
  },
  {
    id: 'person-4',
    name: 'David Wilson',
    note: 'Personal loan',
    interestRate: 1.5,
    balance: -500.0,
    transactionCount: 3,
  },
  {
    id: 'person-5',
    name: 'Eve Martinez',
    note: 'Supplier for shop',
    balance: 0,
    transactionCount: 15,
  },
];

/**
 * Mock person transactions for development
 */
const mockPersonTransactions: Record<string, PersonTransaction[]> = {
  'person-1': [
    {
      id: 'ptxn-1',
      personId: 'person-1',
      description: 'Logo design payment',
      amount: 500.0,
      type: 'debit',
      date: '2026-02-15',
    },
    {
      id: 'ptxn-2',
      personId: 'person-1',
      description: 'Partial payment received',
      amount: 300.0,
      type: 'credit',
      date: '2026-02-10',
    },
    {
      id: 'ptxn-3',
      personId: 'person-1',
      description: 'Website design advance',
      amount: 650.0,
      type: 'debit',
      date: '2026-01-28',
    },
  ],
  'person-2': [
    {
      id: 'ptxn-4',
      personId: 'person-2',
      description: 'Monthly rent - February',
      amount: 1200.0,
      type: 'debit',
      date: '2026-02-01',
    },
    {
      id: 'ptxn-5',
      personId: 'person-2',
      description: 'Monthly rent - January',
      amount: 1200.0,
      type: 'debit',
      date: '2026-01-01',
    },
  ],
  'person-3': [
    {
      id: 'ptxn-6',
      personId: 'person-3',
      description: 'Partnership investment',
      amount: 5000.0,
      type: 'debit',
      date: '2026-01-15',
    },
    {
      id: 'ptxn-7',
      personId: 'person-3',
      description: 'Profit share received',
      amount: 2500.0,
      type: 'credit',
      date: '2026-02-15',
    },
  ],
  'person-4': [
    {
      id: 'ptxn-8',
      personId: 'person-4',
      description: 'Personal loan taken',
      amount: 1000.0,
      type: 'credit',
      date: '2025-12-15',
    },
    {
      id: 'ptxn-9',
      personId: 'person-4',
      description: 'Loan repayment',
      amount: 500.0,
      type: 'debit',
      date: '2026-02-01',
    },
  ],
  'person-5': [
    {
      id: 'ptxn-10',
      personId: 'person-5',
      description: 'Inventory purchase',
      amount: 800.0,
      type: 'debit',
      date: '2026-02-14',
    },
    {
      id: 'ptxn-11',
      personId: 'person-5',
      description: 'Payment for goods',
      amount: 800.0,
      type: 'credit',
      date: '2026-02-14',
    },
  ],
};

// ==========================================
// Helper Functions
// ==========================================

/**
 * Calculate person statistics from transactions
 */
function calculateStats(transactions: PersonTransaction[]): {
  balance: number;
  totalCredited: number;
  totalDebited: number;
  transactionCount: number;
  lastActivity: string | null;
} {
  const totalCredited = transactions
    .filter((t) => t.type === 'credit')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalDebited = transactions
    .filter((t) => t.type === 'debit')
    .reduce((sum, t) => sum + t.amount, 0);

  const sortedTransactions = [...transactions].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  return {
    balance: totalCredited - totalDebited,
    totalCredited,
    totalDebited,
    transactionCount: transactions.length,
    lastActivity: sortedTransactions[0]?.date || null,
  };
}

// ==========================================
// API Implementation
// ==========================================

/**
 * People API endpoints
 */
const peopleApi = {
  /**
   * Fetch all people with optional filters
   * 
   * @param filters - Optional filters for people
   * @returns Promise resolving to array of people
   * 
   * @example
   * ```typescript
   * // Get all people
   * const people = await peopleApi.list();
   * 
   * // Get only creditors (people who owe you)
   * const creditors = await peopleApi.list({ type: 'creditor' });
   * ```
   */
  async list(filters?: PersonFilters): Promise<Person[]> {
    if (USE_MOCK_MODE) {
      await simulateDelay();

      let filtered = [...mockPeople];

      // Apply type filter
      if (filters?.type) {
        switch (filters.type) {
          case 'creditor':
            filtered = filtered.filter((p) => p.balance > 0);
            break;
          case 'debtor':
            filtered = filtered.filter((p) => p.balance < 0);
            break;
          case 'settled':
            filtered = filtered.filter((p) => p.balance === 0);
            break;
        }
      }

      // Apply search filter
      if (filters?.searchQuery) {
        const query = filters.searchQuery.toLowerCase();
        filtered = filtered.filter(
          (p) =>
            p.name.toLowerCase().includes(query) ||
            p.note?.toLowerCase().includes(query)
        );
      }

      // Sort by name by default
      filtered.sort((a, b) => a.name.localeCompare(b.name));

      return filtered;
    }

    // TODO: Implement real API call
    // return apiClient.get<Person[]>('/api/people', { params: filters });
    throw new Error('Real API not implemented yet');
  },

  /**
   * Get a single person by ID with their transactions
   * 
   * @param id - Person ID
   * @returns Promise resolving to person with stats and transactions
   */
  async getById(id: string): Promise<PersonWithStats | null> {
    if (USE_MOCK_MODE) {
      await simulateDelay(100);

      const person = mockPeople.find((p) => p.id === id);
      if (!person) {
        return null;
      }

      const transactions = mockPersonTransactions[id] || [];
      const stats = calculateStats(transactions);

      return {
        ...person,
        stats,
      };
    }

    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
  },

  /**
   * Create a new person
   * 
   * @param data - Person data without ID
   * @returns Promise resolving to created person
   * 
   * @example
   * ```typescript
   * const person = await peopleApi.create({
   *   name: 'John Doe',
   *   note: 'New client',
   * });
   * ```
   */
  async create(data: CreatePersonInput): Promise<Person> {
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      const newPerson: Person = {
        id: `person_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        name: data.name,
        note: data.note,
        interestRate: data.interestRate,
        balance: 0,
        transactionCount: 0,
      };

      // In real implementation, this would be persisted
      mockPeople.push(newPerson);
      mockPersonTransactions[newPerson.id] = [];

      return newPerson;
    }

    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
  },

  /**
   * Update an existing person
   * 
   * @param id - Person ID
   * @param data - Partial person data to update
   * @returns Promise resolving to updated person
   */
  async update(id: string, data: UpdatePersonInput): Promise<Person> {
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      const index = mockPeople.findIndex((p) => p.id === id);
      if (index === -1) {
        throw new Error(`Person ${id} not found`);
      }

      const updated: Person = {
        ...mockPeople[index],
        ...data,
      };

      mockPeople[index] = updated;
      return updated;
    }

    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
  },

  /**
   * Delete a person
   * 
   * @param id - Person ID
   * @returns Promise resolving to void
   */
  async delete(id: string): Promise<void> {
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      const index = mockPeople.findIndex((p) => p.id === id);
      if (index === -1) {
        throw new Error(`Person ${id} not found`);
      }

      mockPeople.splice(index, 1);
      delete mockPersonTransactions[id];

      return;
    }

    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
  },

  /**
   * Get transactions for a specific person
   * 
   * @param personId - Person ID
   * @returns Promise resolving to array of transactions
   */
  async getTransactions(personId: string): Promise<PersonTransaction[]> {
    if (USE_MOCK_MODE) {
      await simulateDelay();

      const transactions = mockPersonTransactions[personId] || [];

      // Sort by date (newest first)
      return [...transactions].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
    }

    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
  },

  /**
   * Create a transaction for a person
   * 
   * @param data - Transaction data
   * @returns Promise resolving to created transaction
   */
  async createTransaction(
    data: CreatePersonTransactionInput
  ): Promise<PersonTransaction> {
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      const newTransaction: PersonTransaction = {
        id: `ptxn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        personId: data.personId,
        description: data.description,
        amount: data.amount,
        type: data.type,
        date: data.date,
        category: data.category,
      };

      // Add to transactions
      if (!mockPersonTransactions[data.personId]) {
        mockPersonTransactions[data.personId] = [];
      }
      mockPersonTransactions[data.personId].push(newTransaction);

      // Update person balance and count
      const personIndex = mockPeople.findIndex((p) => p.id === data.personId);
      if (personIndex !== -1) {
        const person = mockPeople[personIndex];
        const balanceChange =
          data.type === 'credit' ? data.amount : -data.amount;
        mockPeople[personIndex] = {
          ...person,
          balance: person.balance + balanceChange,
          transactionCount: person.transactionCount + 1,
        };
      }

      return newTransaction;
    }

    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
  },

  /**
   * Update a person transaction
   * 
   * @param transactionId - Transaction ID
   * @param data - Partial transaction data
   * @returns Promise resolving to updated transaction
   */
  async updateTransaction(
    transactionId: string,
    data: UpdatePersonTransactionInput
  ): Promise<PersonTransaction> {
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      // Find the transaction
      let foundTransaction: PersonTransaction | null = null;
      let personId: string | null = null;

      for (const [pid, transactions] of Object.entries(mockPersonTransactions)) {
        const index = transactions.findIndex((t) => t.id === transactionId);
        if (index !== -1) {
          personId = pid;
          foundTransaction = transactions[index];
          break;
        }
      }

      if (!foundTransaction || !personId) {
        throw new Error(`Transaction ${transactionId} not found`);
      }

      // Calculate balance adjustment if type or amount changed
      if (data.type !== undefined || data.amount !== undefined) {
        const oldAmount =
          foundTransaction.type === 'credit'
            ? foundTransaction.amount
            : -foundTransaction.amount;
        const newAmount =
          (data.type || foundTransaction.type) === 'credit'
            ? data.amount ?? foundTransaction.amount
            : -(data.amount ?? foundTransaction.amount);
        const balanceAdjustment = newAmount - oldAmount;

        const personIndex = mockPeople.findIndex((p) => p.id === personId);
        if (personIndex !== -1) {
          mockPeople[personIndex].balance += balanceAdjustment;
        }
      }

      // Update transaction
      const updated: PersonTransaction = {
        ...foundTransaction,
        ...data,
      };

      // Replace in array
      const transactions = mockPersonTransactions[personId];
      const index = transactions.findIndex((t) => t.id === transactionId);
      transactions[index] = updated;

      return updated;
    }

    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
  },

  /**
   * Delete a person transaction
   * 
   * @param transactionId - Transaction ID
   * @returns Promise resolving to void
   */
  async deleteTransaction(transactionId: string): Promise<void> {
    if (USE_MOCK_MODE) {
      await simulateDelay(200);

      // Find and remove the transaction
      for (const [personId, transactions] of Object.entries(
        mockPersonTransactions
      )) {
        const index = transactions.findIndex((t) => t.id === transactionId);
        if (index !== -1) {
          const transaction = transactions[index];

          // Update person balance
          const personIndex = mockPeople.findIndex((p) => p.id === personId);
          if (personIndex !== -1) {
            const balanceChange =
              transaction.type === 'credit'
                ? -transaction.amount
                : transaction.amount;
            mockPeople[personIndex].balance += balanceChange;
            mockPeople[personIndex].transactionCount -= 1;
          }

          transactions.splice(index, 1);
          return;
        }
      }

      throw new Error(`Transaction ${transactionId} not found`);
    }

    // TODO: Implement real API call
    throw new Error('Real API not implemented yet');
  },
};

export { peopleApi };

/**
 * Type exports for API methods
 */
export type PeopleApi = typeof peopleApi;
