/**
 * People Utilities
 * 
 * Utility functions for people management operations including name formatting,
 * statistics calculation, filtering, sorting, and grouping.
 * 
 * @module features/people/utils
 * 
 * @example
 * ```typescript
 * import { formatPersonName, calculatePersonStats, filterPeople } from '@/features/people/utils';
 * 
 * // Format person name
 * const displayName = formatPersonName(person);
 * 
 * // Calculate statistics
 * const stats = calculatePersonStats(transactions);
 * 
 * // Filter people
 * const filtered = filterPeople(people, 'john');
 * ```
 */

import { formatCurrency, formatCurrencyCompact } from '@/shared/utils/formatters';
import type { Person, PersonTransaction } from '@/types';
import type {
  PersonStats,
  PersonType,
  PeopleByType,
  PersonSortBy,
} from '../types';

// ==========================================
// Name Utilities
// ==========================================

/**
 * Format a person's name for display
 * Returns the name with optional note in parentheses
 * 
 * @param person - Person object
 * @param includeNote - Whether to include the note
 * @returns Formatted name string
 * 
 * @example
 * ```typescript
 * formatPersonName(person); // "John Doe"
 * formatPersonName(person, true); // "John Doe (Client)"
 * ```
 */
export function formatPersonName(
  person: Person,
  includeNote: boolean = false
): string {
  if (includeNote && person.note) {
    return `${person.name} (${person.note})`;
  }
  return person.name;
}

/**
 * Get initials from a person's name
 * 
 * @param name - Person's name
 * @returns Initials (up to 2 characters)
 * 
 * @example
 * ```typescript
 * getPersonInitials('John Doe'); // "JD"
 * getPersonInitials('Alice'); // "A"
 * ```
 */
export function getPersonInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }
  
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

/**
 * Get first name from a person's name
 * 
 * @param name - Person's name
 * @returns First name
 */
export function getFirstName(name: string): string {
  return name.trim().split(/\s+/)[0];
}

// ==========================================
// Balance Convention
// ==========================================

/**
 * Signed effect of one ledger entry on a person's balance.
 *
 * App convention: `Person.balance > 0` means THEY OWE YOU.
 * - debit  = you gave them money → they owe you more → `+amount`
 * - credit = they gave you money → they owe you less → `-amount`
 *
 * The DB trigger `sync_person_balance` (001) stores the opposite sign
 * (`SUM(credit) - SUM(debit)`); ApiPeopleService negates it on read so the
 * whole app works in this one convention.
 */
export function personTransactionDelta(
  transaction: Pick<PersonTransaction, 'type' | 'amount'>
): number {
  return transaction.type === 'debit' ? transaction.amount : -transaction.amount;
}

/** Round money to 2 decimal places to avoid floating-point drift. */
function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Net balance (positive = they owe you) from a person's ledger.
 *
 * @param transactions - The person's ledger entries (any order)
 */
export function computeNetBalance(
  transactions: ReadonlyArray<Pick<PersonTransaction, 'type' | 'amount'>>
): number {
  let balance = 0;
  for (const t of transactions) {
    balance += personTransactionDelta(t);
  }
  // `0 +` folds -0 to 0 so a settled person never renders as "-0".
  return 0 + roundMoney(balance);
}

/** Minimal ledger row needed to compute balances (one query for all people). */
export type PersonLedgerRow = Pick<PersonTransaction, 'personId' | 'type' | 'amount'>;

/**
 * Net balance per person (positive = they owe you) from ALL of the user's
 * ledger rows. Groups by person and reuses computeNetBalance, so the list and
 * the detail screen always agree. People with no rows are absent from the map
 * (callers treat a missing entry as 0 / settled).
 */
export function computeNetByPerson(
  rows: ReadonlyArray<PersonLedgerRow>
): Record<string, number> {
  const byPerson = new Map<string, PersonLedgerRow[]>();
  for (const row of rows) {
    const list = byPerson.get(row.personId);
    if (list) list.push(row);
    else byPerson.set(row.personId, [row]);
  }
  const net: Record<string, number> = {};
  for (const [personId, list] of byPerson) {
    net[personId] = computeNetBalance(list);
  }
  return net;
}

// ==========================================
// Statistics Calculations
// ==========================================

/**
 * Calculate statistics from person transactions
 *
 * @param transactions - Array of person transactions
 * @returns Person statistics object (balance > 0 = they owe you)
 */
export function calculatePersonStats(
  transactions: PersonTransaction[]
): PersonStats {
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
    balance: computeNetBalance(transactions),
    totalCredited,
    totalDebited,
    transactionCount: transactions.length,
    lastActivity: sortedTransactions[0]?.date || null,
  };
}

/**
 * Calculate total balance from multiple people
 * 
 * @param people - Array of people
 * @returns Total balance (positive = owed to you, negative = you owe)
 */
export function calculateTotalBalance(people: Person[]): number {
  return people.reduce((sum, p) => sum + p.balance, 0);
}

/**
 * Calculate total number of transactions across all people
 * 
 * @param people - Array of people
 * @returns Total transaction count
 */
export function calculateTotalTransactions(people: Person[]): number {
  return people.reduce((sum, p) => sum + p.transactionCount, 0);
}

// ==========================================
// Classification Utilities
// ==========================================

/**
 * Get the type classification for a person
 * 
 * @param balance - Person's balance
 * @returns Person type classification
 * 
 * @example
 * ```typescript
 * getPersonType(500); // 'creditor' (they owe you)
 * getPersonType(-200); // 'debtor' (you owe them)
 * getPersonType(0); // 'settled'
 * ```
 */
export function getPersonType(balance: number): PersonType {
  if (balance > 0) return 'creditor';
  if (balance < 0) return 'debtor';
  return 'settled';
}

/**
 * Check if a person is a creditor (they owe you)
 */
export function isCreditor(person: Person): boolean {
  return person.balance > 0;
}

/**
 * Check if a person is a debtor (you owe them)
 */
export function isDebtor(person: Person): boolean {
  return person.balance < 0;
}

/**
 * Check if a person's balance is settled
 */
export function isSettled(person: Person): boolean {
  return person.balance === 0;
}

// ==========================================
// Filtering Utilities
// ==========================================

/**
 * Filter people by search query
 * Searches in both name and note fields
 * 
 * @param people - Array of people
 * @param query - Search query
 * @returns Filtered array of people
 * 
 * @example
 * ```typescript
 * const filtered = filterPeople(people, 'john');
 * ```
 */
export function filterPeople(people: Person[], query: string): Person[] {
  if (!query.trim()) return people;

  const lowerQuery = query.toLowerCase().trim();

  return people.filter(
    (p) =>
      p.name.toLowerCase().includes(lowerQuery) ||
      p.note?.toLowerCase().includes(lowerQuery)
  );
}

/**
 * Filter people by type
 * 
 * @param people - Array of people
 * @param type - Person type to filter by
 * @returns Filtered array of people
 */
export function filterPeopleByType(
  people: Person[],
  type: PersonType
): Person[] {
  return people.filter((p) => getPersonType(p.balance) === type);
}

/**
 * Filter people by minimum balance
 * 
 * @param people - Array of people
 * @param minBalance - Minimum absolute balance
 * @returns Filtered array of people
 */
export function filterByMinBalance(
  people: Person[],
  minBalance: number
): Person[] {
  return people.filter((p) => Math.abs(p.balance) >= minBalance);
}

// ==========================================
// Sorting Utilities
// ==========================================

/**
 * Sort people by specified criteria
 * 
 * @param people - Array of people
 * @param sortBy - Sort criteria
 * @param ascending - Sort order (default: true for name, false for others)
 * @returns Sorted array of people
 * 
 * @example
 * ```typescript
 * const sorted = sortPeople(people, 'name'); // Alphabetically by name
 * const sorted = sortPeople(people, 'balance'); // Highest balance first
 * ```
 */
export function sortPeople(
  people: Person[],
  sortBy: PersonSortBy,
  ascending?: boolean
): Person[] {
  const sorted = [...people];

  switch (sortBy) {
    case 'name':
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      if (ascending === false) sorted.reverse();
      break;

    case 'balance':
      sorted.sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));
      if (ascending === true) sorted.reverse();
      break;

    case 'transactionCount':
      sorted.sort((a, b) => b.transactionCount - a.transactionCount);
      if (ascending === true) sorted.reverse();
      break;

    case 'recentActivity':
      // Note: This requires lastActivity date which isn't on Person type
      // Fallback to transactionCount
      sorted.sort((a, b) => b.transactionCount - a.transactionCount);
      if (ascending === true) sorted.reverse();
      break;
  }

  return sorted;
}

/**
 * Sort people by balance (highest absolute balance first)
 */
export function sortByBalance(people: Person[]): Person[] {
  return sortPeople(people, 'balance');
}

/**
 * Sort people alphabetically by name
 */
export function sortByName(people: Person[]): Person[] {
  return sortPeople(people, 'name');
}

// ==========================================
// Grouping Utilities
// ==========================================

/**
 * Group people by their type (creditor, debtor, settled)
 * 
 * @param people - Array of people
 * @returns Object with grouped people
 * 
 * @example
 * ```typescript
 * const grouped = groupPeopleByType(people);
 * // {
 * //   creditors: [...people who owe you],
 * //   debtors: [...people you owe],
 * //   settled: [...people with zero balance]
 * // }
 * ```
 */
export function groupPeopleByType(people: Person[]): PeopleByType {
  return {
    creditors: people.filter(isCreditor),
    debtors: people.filter(isDebtor),
    settled: people.filter(isSettled),
  };
}

// ==========================================
// Format Utilities
// ==========================================

/**
 * Format balance for display with sign
 * 
 * @param balance - Balance amount
 * @param currency - Currency code (defaults to the shared formatter's currency)
 * @returns Formatted balance string
 * 
 * @example
 * ```typescript
 * formatBalance(500); // "+₹500.00"
 * formatBalance(-200); // "-₹200.00"
 * formatBalance(0); // "₹0.00"
 * ```
 */
export function formatBalance(
  balance: number,
  currency?: string
): string {
  const formatted = formatCurrency(Math.abs(balance), currency);

  if (balance > 0) {
    return `+${formatted}`;
  } else if (balance < 0) {
    return `-${formatted}`;
  }

  return formatted;
}

/**
 * Format balance as compact notation
 * 
 * @param balance - Balance amount
 * @param currency - Currency code (defaults to the shared formatter's currency)
 * @returns Compact formatted balance
 * 
 * @example
 * ```typescript
 * formatBalanceCompact(1500); // "+₹1.5K"
 * formatBalanceCompact(-2500); // "-₹2.5K"
 * ```
 */
export function formatBalanceCompact(balance: number, currency?: string): string {
  const formatted = formatCurrencyCompact(Math.abs(balance), currency);

  if (balance > 0) {
    return `+${formatted}`;
  } else if (balance < 0) {
    return `-${formatted}`;
  }

  return formatted;
}

/**
 * Get a description for a person's balance status
 * 
 * @param person - Person object
 * @returns Human-readable status description
 */
export function getBalanceStatus(person: Person): string {
  if (person.balance > 0) {
    return `owes you ${formatBalance(person.balance)}`;
  } else if (person.balance < 0) {
    return `you owe ${formatBalance(Math.abs(person.balance))}`;
  }
  return 'settled';
}

// ==========================================
// Validation Utilities
// ==========================================

/**
 * Validate person name
 * 
 * @param name - Name to validate
 * @returns True if valid
 */
export function isValidPersonName(name: string): boolean {
  return name.trim().length >= 2 && name.trim().length <= 100;
}

/**
 * Validate person note
 * 
 * @param note - Note to validate
 * @returns True if valid or empty
 */
export function isValidPersonNote(note: string | undefined): boolean {
  if (!note) return true;
  return note.length <= 500;
}

// ==========================================
// Reminders (WhatsApp / SMS)
// ==========================================

export * from './reminder';
