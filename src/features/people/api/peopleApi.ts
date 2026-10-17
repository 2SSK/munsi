/**
 * People API Layer
 * 
 * Centralized data access for people management features including persons
 * and their transactions, backed by the Supabase services in @/services/api.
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
import { apiPeopleService } from '@/services/api';
import type { PersonEntity } from '@/services/types';

/**
 * Map a DB-backed PersonEntity onto the app Person shape (note is never null
 * in the app type; interestRate comes from people.interest_rate, 3.5b).
 */
function toPersonFromEntity(person: PersonEntity): Person {
  return {
    id: person.id,
    name: person.name,
    note: person.note ?? undefined,
    balance: person.balance,
    transactionCount: person.transactionCount,
    interestRate: person.interestRate,
  };
}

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
    // filter server-side (balance relation + ilike search).
    const people = await apiPeopleService.list(undefined, {
      type: filters?.type,
      searchQuery: filters?.searchQuery,
    });
    return people.map(toPersonFromEntity);
  },

  /**
   * Get a single person by ID with their transactions
   * 
   * @param id - Person ID
   * @returns Promise resolving to person with stats and transactions
   */
  async getById(id: string): Promise<PersonWithStats | null> {
    // person + transactions → PersonWithStats via the same
    // balance convention (credits − debits) as the DB trigger.
    const [person, transactions] = await Promise.all([
      apiPeopleService.getById(undefined, id),
      apiPeopleService.getTransactions(undefined, id),
    ]);
    if (!person) {
      return null;
    }
    return {
      ...toPersonFromEntity(person),
      stats: calculateStats(transactions),
    };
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
    const created = await apiPeopleService.create({
      name: data.name,
      note: data.note ?? null,
      interestRate: data.interestRate ?? null,
    });
    return toPersonFromEntity(created);
  },

  /**
   * Update an existing person
   * 
   * @param id - Person ID
   * @param data - Partial person data to update
   * @returns Promise resolving to updated person
   */
  async update(id: string, data: UpdatePersonInput): Promise<Person> {
    const updated = await apiPeopleService.update(undefined, id, {
      name: data.name,
      note: data.note,
      interestRate: data.interestRate,
    });
    return toPersonFromEntity(updated);
  },

  /**
   * Delete a person
   * 
   * @param id - Person ID
   * @returns Promise resolving to void
   */
  async delete(id: string): Promise<void> {
    await apiPeopleService.delete(undefined, id);
  },

  /**
   * Get transactions for a specific person
   * 
   * @param personId - Person ID
   * @returns Promise resolving to array of transactions
   */
  async getTransactions(personId: string): Promise<PersonTransaction[]> {
    return apiPeopleService.getTransactions(undefined, personId);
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
    // The DB trigger maintains the person's balance from the inserted row;
    // category marks interest entries (people_transactions.category, 3.5b).
    return apiPeopleService.createTransaction({
      personId: data.personId,
      description: data.description,
      amount: data.amount,
      type: data.type,
      date: data.date,
      category: data.category ?? 'principal',
    });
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
    return apiPeopleService.updateTransaction(undefined, transactionId, {
      description: data.description,
      amount: data.amount,
      type: data.type,
      date: data.date,
      category: data.category,
    });
  },

  /**
   * Delete a person transaction
   * 
   * @param transactionId - Transaction ID
   * @returns Promise resolving to void
   */
  async deleteTransaction(transactionId: string): Promise<void> {
    await apiPeopleService.deleteTransaction(undefined, transactionId);
  },
};

export { peopleApi };

/**
 * Type exports for API methods
 */
export type PeopleApi = typeof peopleApi;
