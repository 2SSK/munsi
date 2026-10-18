/**
 * People Feature Types
 * 
 * Type definitions for the people management feature including persons,
 * transactions, statistics, and related state management.
 * 
 * @module features/people/types
 */

import type { Person, PersonTransaction } from '@/types';

// ==========================================
// Re-export base types
// ==========================================

export type { Person, PersonTransaction } from '@/types';

// ==========================================
// DTO Types (Data Transfer Objects)
// ==========================================

/**
 * Input for creating a new person
 * 
 * @example
 * ```typescript
 * const input: CreatePersonInput = {
 *   name: 'John Doe',
 *   note: 'Freelance client',
 * };
 * ```
 */
export interface CreatePersonInput {
  /** Person's name */
  name: string;
  /** Optional note about the person */
  note?: string;
  /** Optional monthly interest rate (%) — ByajKhata pattern */
  interestRate?: number;
  /** Optional phone number (people.phone, migration 013) */
  phone?: string;
}

/**
 * Result of a person create/update. `phoneNotSaved` is true when a phone
 * number was given but the database could not store it yet (people.phone is
 * added by migration 013); everything else was saved. Never stored in state.
 */
export type PersonSaveResult = Person & { phoneNotSaved?: boolean };

/** User-facing explanation for a PersonSaveResult with phoneNotSaved. */
export const PHONE_NOT_SAVED_MESSAGE =
  "Saved, but the phone number couldn't be stored yet — the database update (migration 013) hasn't been applied.";

/**
 * Input for updating an existing person
 * All fields are optional except the ID would be passed separately
 */
export interface UpdatePersonInput {
  /** Person's name */
  name?: string;
  /** Note about the person (null clears it) */
  note?: string | null;
  /** Monthly interest rate (%) — ByajKhata pattern (null clears it) */
  interestRate?: number | null;
  /** Phone number (null clears it) */
  phone?: string | null;
}

/**
 * Input for creating a person transaction
 * 
 * @example
 * ```typescript
 * const input: CreatePersonTransactionInput = {
 *   personId: 'person-1',
 *   description: 'Payment for services',
 *   amount: 500,
 *   type: 'credit', // They gave me money
 *   date: '2026-02-18',
 * };
 * ```
 */
export interface CreatePersonTransactionInput {
  /** Person ID */
  personId: string;
  /** Transaction description */
  description: string;
  /** Transaction amount */
  amount: number;
  /** Transaction type: credit (they gave you) or debit (you gave them) */
  type: 'credit' | 'debit';
  /** Transaction date (ISO format) */
  date: string;
  /** Ledger kind (people_transactions.category); interest entries are highlighted */
  category?: 'principal' | 'interest';
}

/**
 * Input for updating a person transaction
 */
export interface UpdatePersonTransactionInput {
  /** Transaction description */
  description?: string;
  /** Transaction amount */
  amount?: number;
  /** Transaction type */
  type?: 'credit' | 'debit';
  /** Transaction date (ISO format) */
  date?: string;
  /** Ledger kind (people_transactions.category) */
  category?: 'principal' | 'interest';
}

// ==========================================
// Filter Types
// ==========================================

/**
 * Person filter parameters
 * 
 * @example
 * ```typescript
 * const filters: PersonFilters = {
 *   type: 'creditor',
 *   searchQuery: 'john',
 * };
 * ```
 */
export interface PersonFilters {
  /** Filter by person type (creditor = they owe you, debtor = you owe them) */
  type?: 'creditor' | 'debtor' | 'settled';
  /** Search by name */
  searchQuery?: string;
}

/**
 * Sort options for people list
 */
export type PersonSortBy = 'name' | 'balance' | 'recentActivity' | 'transactionCount';

// ==========================================
// Computed/Display Types
// ==========================================

/**
 * Statistics for a person
 */
export interface PersonStats {
  /** Total amount they owe you (positive) or you owe them (negative) */
  balance: number;
  /** Total amount credited (they gave you) */
  totalCredited: number;
  /** Total amount debited (you gave them) */
  totalDebited: number;
  /** Number of transactions with this person */
  transactionCount: number;
  /** Date of last transaction */
  lastActivity: string | null;
}

/**
 * Interest breakdown for a person (ByajKhata pattern)
 */
export interface InterestSummary {
  /** Monthly interest rate (%), or null if not configured */
  rate: number | null;
  /** Net interest accrued via interest-category entries */
  accrued: number;
  /** Normalized credit/debit sum of interest-category entries */
  net: number;
}

/**
 * Person combined with computed statistics
 */
export interface PersonWithStats extends Person {
  /** Computed statistics */
  stats: PersonStats;
}

/**
 * Person type classification
 */
export type PersonType = 'creditor' | 'debtor' | 'settled';

/**
 * Person grouped by type
 */
export interface PeopleByType {
  /** People who owe you money */
  creditors: Person[];
  /** People you owe money to */
  debtors: Person[];
  /** People with settled balance */
  settled: Person[];
}

// ==========================================
// State Types
// ==========================================

/**
 * People feature state for Zustand store
 */
export interface PeopleState {
  // Data
  people: Person[];
  selectedPersonId: string | null;
  
  // Loading states
  isLoading: boolean;
  isLoadingPeople: boolean;
  error: string | null;
  
  // Actions - Data Fetching
  fetchPeople: (filters?: PersonFilters) => Promise<void>;
  fetchPerson: (id: string) => Promise<Person | null>;
  
  // Actions - CRUD
  createPerson: (data: CreatePersonInput) => Promise<PersonSaveResult>;
  updatePerson: (id: string, data: UpdatePersonInput) => Promise<PersonSaveResult>;
  deletePerson: (id: string) => Promise<void>;

  // Actions - Interest (ByajKhata pattern)
  recomputeInterest: (personId: string) => Promise<PersonTransaction>;

  // Actions - Person Transactions
  createPersonTransaction: (
    data: CreatePersonTransactionInput
  ) => Promise<PersonTransaction>;
  updatePersonTransaction: (
    personId: string,
    transactionId: string,
    data: UpdatePersonTransactionInput
  ) => Promise<PersonTransaction>;
  deletePersonTransaction: (
    personId: string,
    transactionId: string
  ) => Promise<void>;
  
  // Actions - Selection
  setSelectedPerson: (id: string | null) => void;
  
  // Actions - State Management
  reset: () => void;
  setError: (error: string | null) => void;
}

// ==========================================
// Hook Return Types
// ==========================================

/**
 * Return type for usePeople hook
 */
export interface UsePeopleReturn {
  people: Person[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

/**
 * Return type for usePerson hook
 */
export interface UsePersonReturn {
  person: Person | null;
  stats: PersonStats;
  transactions: PersonTransaction[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

/**
 * Return type for usePeopleActions hook
 */
export interface UsePeopleActionsReturn {
  createPerson: (data: CreatePersonInput) => Promise<PersonSaveResult>;
  updatePerson: (id: string, data: UpdatePersonInput) => Promise<PersonSaveResult>;
  deletePerson: (id: string) => Promise<void>;
  isLoading: boolean;
  error: string | null;
}
