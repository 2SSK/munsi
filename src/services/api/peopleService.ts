/**
 * API People Service
 *
 * Real Supabase-backed implementation of IPeopleService.
 *
 * Semantics locked from the DB schema:
 * - BALANCE SIGN. people.balance is maintained by the sync_person_balance
 *   trigger as SUM(credit) - SUM(debit), where credit = "they gave you money"
 *   and debit = "you gave them money". A positive DB value therefore means you
 *   received more than you gave, i.e. YOU owe THEM. The app convention is the
 *   opposite (`Person.balance > 0` = they owe you, see
 *   features/people/utils personTransactionDelta), so toPerson() negates the
 *   column and list() flips the creditor/debtor filters. The trigger is left
 *   untouched (applied migration; the sign is only a storage detail).
 * - date = local calendar day of occurred_at; occurredAt = the instant.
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
  PersonLedgerRowEntity,
  PersonListParams,
  CreatePersonData,
  UpdatePersonData,
  CreatePersonTransactionData,
  UpdatePersonTransactionData,
} from '@/services/types';
import { ServiceError } from '@/services/types';
import { supabase } from '@/services/supabase/client';
import type { TablesInsert, TablesUpdate } from '@/types/database.types';
import { localDateKey, toOccurredAt } from '@/shared/utils/occurredAt';
import { requireUserId, toServiceError, escapeLike, fetchAllPages, isMissingRpcError } from './supabaseUtils';

/** Set once `person_net_balances()` is known to be missing (migration 018). */
let netRpcMissing = false;

/** Test hook. */
export function __resetNetRpcForTests(): void {
  netRpcMissing = false;
}

const PERSON_TRANSACTION_CATEGORIES: PersonTransactionCategory[] = [
  'principal',
  'interest',
];

type PersonRow = {
  id: string;
  name: string;
  note: string | null;
  balance: number | string;
  transaction_count: number;
  interest_rate?: number | string | null;
  phone?: string | null;
};

type PersonTransactionRow = {
  id: string;
  person_id: string;
  description: string;
  amount: number | string;
  type: string;
  occurred_at: string;
  category: string | null;
};

/**
 * Map a people row onto the app PersonEntity shape. The balance is negated:
 * the trigger stores SUM(credit) - SUM(debit), the app wants positive = they
 * owe you (see the module header).
 */
export function toPerson(row: PersonRow): PersonEntity {
  const entity: PersonEntity = {
    id: row.id,
    name: row.name,
    note: row.note,
    // `0 - x` rather than `-x` so a settled person is 0, not -0.
    balance: 0 - Number(row.balance),
    transactionCount: row.transaction_count,
    interestRate: row.interest_rate == null ? undefined : Number(row.interest_rate),
  };
  if (row.phone) entity.phone = row.phone;
  return entity;
}

/** Map a people_transactions row onto the app PersonTransactionEntity shape. */
export function toPersonTransaction(row: PersonTransactionRow): PersonTransactionEntity {
  return {
    id: row.id,
    personId: row.person_id,
    description: row.description,
    amount: Number(row.amount),
    type: row.type === 'debit' ? 'debit' : 'credit',
    date: localDateKey(row.occurred_at),
    occurredAt: row.occurred_at,
    category: PERSON_TRANSACTION_CATEGORIES.includes(row.category as PersonTransactionCategory)
      ? (row.category as PersonTransactionCategory)
      : undefined,
  };
}


/** Trim a phone number; empty → null (clears the column). */
function normalizePhone(phone: string | null | undefined): string | null {
  const trimmed = phone?.trim();
  return trimmed ? trimmed : null;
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

    // DB sign is inverted vs the app (see header): "creditor" = they owe you
    // = app balance > 0 = DB balance < 0.
    if (params?.type === 'creditor') query = query.lt('balance', 0);
    else if (params?.type === 'debtor') query = query.gt('balance', 0);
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

    const payload: TablesInsert<'people'> = {
      user_id: uid,
      name: data.name,
      note: data.note ?? null,
      interest_rate: data.interestRate ?? null,
    };
    const phone = normalizePhone(data.phone);
    if (phone) payload.phone = phone;

    const { data: row, error } = await supabase
      .from('people')
      .insert(payload)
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

    const patch: TablesUpdate<'people'> = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.note !== undefined) patch.note = data.note;
    if (data.interestRate !== undefined) patch.interest_rate = data.interestRate;
    if (data.phone !== undefined) patch.phone = normalizePhone(data.phone);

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
   * Every ledger row of the user, only what netting needs. Fallback source
   * for per-person nets while person_net_balances() (migration 018) is absent.
   */
  async listLedgerRows(userId?: string): Promise<PersonLedgerRowEntity[]> {
    const uid = await requireUserId(userId);

    // Paged: an unpaged select is silently capped at PostgREST's max_rows.
    const data = await fetchAllPages<Pick<PersonTransactionRow, 'person_id' | 'type' | 'amount'>>(
      (from, to) =>
        supabase
          .from('people_transactions')
          .select('person_id, type, amount')
          .eq('user_id', uid)
          .order('id', { ascending: true })
          .range(from, to),
      'PeopleService.listLedgerRows'
    );
    return data.map(
      (row) => ({
        personId: row.person_id,
        type: row.type === 'debit' ? 'debit' : 'credit',
        amount: Number(row.amount),
      })
    );
  }

  /**
   * Net balance per person in the app sign (positive = they owe you), summed
   * in SQL by `person_net_balances()` (migration 018, SECURITY INVOKER). One
   * tiny response instead of every ledger row. Returns null when the RPC is
   * not deployed yet so the caller can fall back to listLedgerRows().
   */
  async listNetBalances(): Promise<Array<{ personId: string; net: number }> | null> {
    if (netRpcMissing) return null;
    const { data, error } = await supabase.rpc('person_net_balances');
    if (error) {
      if (isMissingRpcError(error)) {
        netRpcMissing = true;
        console.warn('[People] person_net_balances() missing (apply migration 018); using ledger rows');
        return null;
      }
      throw toServiceError(error, 'PeopleService.listNetBalances');
    }
    return ((data ?? []) as Array<{ person_id: string; net: number | string }>).map((row) => ({
      personId: row.person_id,
      net: 0 + Math.round(Number(row.net) * 100) / 100,
    }));
  }

  /**
   * Create a person transaction. `category` marks principal vs interest;
   * `interestMonth` (interest rows) is unique per person (020), so a repeat
   * accrual for the same month fails with CONFLICT.
   */
  async createTransaction(data: CreatePersonTransactionData): Promise<PersonTransactionEntity> {
    const uid = await requireUserId(data.userId);

    const base: TablesInsert<'people_transactions'> = {
      user_id: uid,
      person_id: data.personId,
      description: data.description,
      amount: data.amount,
      type: data.type,
      occurred_at: toOccurredAt(data.date),
      category: data.category ?? null,
    };
    const insert = (payload: TablesInsert<'people_transactions'>) =>
      supabase.from('people_transactions').insert(payload).select('*').single();

    let { data: row, error } = await insert(
      data.interestMonth ? { ...base, interest_month: data.interestMonth } : base
    );
    // Until 020 is applied PostgREST doesn't know the column (PGRST204);
    // write the row without it rather than failing the accrual.
    if (error && data.interestMonth && (error as { code?: string }).code === 'PGRST204') {
      ({ data: row, error } = await insert(base));
    }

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

    const patch: TablesUpdate<'people_transactions'> = {};
    if (data.description !== undefined) patch.description = data.description;
    if (data.amount !== undefined) patch.amount = data.amount;
    if (data.type !== undefined) patch.type = data.type;
    if (data.date !== undefined) patch.occurred_at = toOccurredAt(data.date);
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