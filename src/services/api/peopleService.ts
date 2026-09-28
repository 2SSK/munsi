/**
 * API People Service
 *
 * Real Supabase-backed implementation of IPeopleService.
 *
 * Semantics locked from the DB schema (see PHASE3.md):
 * - people.balance = SUM(credit) - SUM(debit) per the trigger, so a positive
 *   balance means the person owes the user. Matches feature calculateStats;
 *   does NOT match the mock seed file's person-1 balance (+850 vs -850).
 * - date = occurred_at.slice(0, 10).
 * - Interest (ByajKhata) is persisted: people.interest_rate holds the monthly
 *   percentage, and people_transactions.category marks a ledger entry as a
 *   principal movement or an interest accrual. Both columns are nullable, and
 *   NULL maps to undefined on the entity so PersonEntity stays assignable to
 *   the app's `Person` type (interestRate?: number).
 * - An interest accrual is an ordinary credit/debit row as far as the
 *   sync_person_balance trigger is concerned, so balance accounting needs no
 *   category awareness.
 *
 * @module services/api/peopleService
 */

import type {
  IPeopleService,
  PersonEntity,
  PersonTransactionEntity,
  PersonTransactionCategory,
  PersonListParams,
  CreatePersonData,
  UpdatePersonData,
  CreatePersonTransactionData,
  UpdatePersonTransactionData,
} from '@/services/types';
import { ServiceError } from '@/services/types';
import { supabase } from '@/services/supabase/client';
import { requireUserId, toServiceError, escapeLike } from './supabaseUtils';

const PERSON_TRANSACTION_CATEGORIES: PersonTransactionCategory[] = [
  'principal',
  'interest',
];

type PersonRow = {
  id: string;
  name: string;
  note: string | null;
  balance: number;
  transaction_count: number;
  interest_rate: number | string | null;
};

type PersonTransactionRow = {
  id: string;
  person_id: string;
  description: string;
  amount: number;
  type: string;
  occurred_at: string;
  category: string | null;
};

/** Map a people row onto the app PersonEntity shape. */
export function toPerson(row: PersonRow): PersonEntity {
  return {
    id: row.id,
    name: row.name,
    note: row.note,
    balance: Number(row.balance),
    transactionCount: row.transaction_count,
    interestRate: row.interest_rate == null ? undefined : Number(row.interest_rate),
  };
}

/** Map a people_transactions row onto the app PersonTransactionEntity shape. */
export function toPersonTransaction(row: PersonTransactionRow): PersonTransactionEntity {
  return {
    id: row.id,
    personId: row.person_id,
    description: row.description,
    amount: Number(row.amount),
    type: row.type === 'debit' ? 'debit' : 'credit',
    date: row.occurred_at.slice(0, 10),
    category: PERSON_TRANSACTION_CATEGORIES.includes(row.category as PersonTransactionCategory)
      ? (row.category as PersonTransactionCategory)
      : undefined,
  };
}

/**
 * API implementation of IPeopleService
 */
export class ApiPeopleService implements IPeopleService {
  /**
   * List people, optionally filtered by relationship type / search text
   */
  async list(userId?: string, params?: PersonListParams): Promise<PersonEntity[]> {
    const uid = await requireUserId(userId);

    let query = supabase.from('people').select('*').eq('user_id', uid);

    if (params?.type === 'creditor') query = query.gt('balance', 0);
    else if (params?.type === 'debtor') query = query.lt('balance', 0);
    else if (params?.type === 'settled') query = query.eq('balance', 0);

    if (params?.searchQuery) {
      const like = `%${escapeLike(params.searchQuery)}%`;
      query = query.or(`name.ilike.${like},note.ilike.${like}`);
    }

    query = query.order('name', { ascending: true });

    const { data, error } = await query;
    if (error) {
      throw toServiceError(error, 'PeopleService.list');
    }
    return ((data ?? []) as unknown as PersonRow[]).map(toPerson);
  }

  /**
   * Get a single person by ID
   */
  async getById(userId: string | undefined, id: string): Promise<PersonEntity | null> {
    const uid = await requireUserId(userId);

    const { data, error } = await supabase
      .from('people')
      .select('*')
      .eq('id', id)
      .eq('user_id', uid)
      .maybeSingle();

    if (error) {
      throw toServiceError(error, 'Person lookup');
    }
    return data ? toPerson(data as unknown as PersonRow) : null;
  }

  /**
   * Create a person (interestRate is persisted; omit it for no rate)
   */
  async create(data: CreatePersonData): Promise<PersonEntity> {
    const uid = await requireUserId(data.userId);

    const { data: row, error } = await supabase
      .from('people')
      .insert({
        user_id: uid,
        name: data.name,
        note: data.note ?? null,
        interest_rate: data.interestRate ?? null,
      })
      .select('*')
      .single();

    if (error) {
      throw toServiceError(error, 'PeopleService.create');
    }
    if (!row) {
      throw ServiceError.notFound('Person');
    }
    return toPerson(row as unknown as PersonRow);
  }

  /**
   * Update a person
   */
  async update(
    userId: string | undefined,
    id: string,
    data: UpdatePersonData
  ): Promise<PersonEntity> {
    const uid = await requireUserId(userId);

    const patch: Record<string, unknown> = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.note !== undefined) patch.note = data.note;
    if (data.interestRate !== undefined) patch.interest_rate = data.interestRate;

    const { data: row, error } = await supabase
      .from('people')
      .update(patch)
      .eq('id', id)
      .eq('user_id', uid)
      .select('*')
      .single();

    if (error) {
      throw toServiceError(error, `Person "${id}"`);
    }
    if (!row) {
      throw ServiceError.notFound('Person', id);
    }
    return toPerson(row as unknown as PersonRow);
  }

  /**
   * Delete a person (CASCADES to people_transactions)
   */
  async delete(userId: string | undefined, id: string): Promise<void> {
    const uid = await requireUserId(userId);

    const { error } = await supabase
      .from('people')
      .delete()
      .eq('id', id)
      .eq('user_id', uid)
      .select('id')
      .single();

    if (error) {
      throw toServiceError(error, `Person "${id}"`);
    }
  }

  /**
   * List transactions for a person
   */
  async getTransactions(
    userId: string | undefined,
    personId: string
  ): Promise<PersonTransactionEntity[]> {
    const uid = await requireUserId(userId);

    const { data, error } = await supabase
      .from('people_transactions')
      .select('*')
      .eq('user_id', uid)
      .eq('person_id', personId)
      .order('occurred_at', { ascending: false });

    if (error) {
      throw toServiceError(error, 'PeopleService.getTransactions');
    }
    return ((data ?? []) as unknown as PersonTransactionRow[]).map(toPersonTransaction);
  }

  /**
   * Create a person transaction. `category` marks principal vs interest.
   */
  async createTransaction(data: CreatePersonTransactionData): Promise<PersonTransactionEntity> {
    const uid = await requireUserId(data.userId);

    const { data: row, error } = await supabase
      .from('people_transactions')
      .insert({
        user_id: uid,
        person_id: data.personId,
        description: data.description,
        amount: data.amount,
        type: data.type,
        occurred_at: data.date,
        category: data.category ?? null,
      })
      .select('*')
      .single();

    if (error) {
      throw toServiceError(error, 'PeopleService.createTransaction');
    }
    if (!row) {
      throw ServiceError.notFound('Person transaction');
    }
    return toPersonTransaction(row as unknown as PersonTransactionRow);
  }

  /**
   * Update a person transaction
   */
  async updateTransaction(
    userId: string | undefined,
    transactionId: string,
    data: UpdatePersonTransactionData
  ): Promise<PersonTransactionEntity> {
    const uid = await requireUserId(userId);

    const patch: Record<string, unknown> = {};
    if (data.description !== undefined) patch.description = data.description;
    if (data.amount !== undefined) patch.amount = data.amount;
    if (data.type !== undefined) patch.type = data.type;
    if (data.date !== undefined) patch.occurred_at = data.date;
    if (data.category !== undefined) patch.category = data.category;

    const { data: row, error } = await supabase
      .from('people_transactions')
      .update(patch)
      .eq('id', transactionId)
      .eq('user_id', uid)
      .select('*')
      .single();

    if (error) {
      throw toServiceError(error, `Person transaction "${transactionId}"`);
    }
    if (!row) {
      throw ServiceError.notFound('Person transaction', transactionId);
    }
    return toPersonTransaction(row as unknown as PersonTransactionRow);
  }

  /**
   * Delete a person transaction
   */
  async deleteTransaction(userId: string | undefined, transactionId: string): Promise<void> {
    const uid = await requireUserId(userId);

    const { error } = await supabase
      .from('people_transactions')
      .delete()
      .eq('id', transactionId)
      .eq('user_id', uid)
      .select('id')
      .single();

    if (error) {
      throw toServiceError(error, `Person transaction "${transactionId}"`);
    }
  }
}

/**
 * Singleton instance
 */
export const apiPeopleService = new ApiPeopleService();