/**
 * API People Service
 *
 * Real Supabase-backed implementation of IPeopleService.
 *
 * Semantics locked from the DB schema (see PHASE3.md):
 * - BALANCE SIGN. people.balance is maintained by the sync_person_balance
 *   trigger as SUM(credit) - SUM(debit), where credit = "they gave you money"
 *   and debit = "you gave them money". A positive DB value therefore means you
 *   received more than you gave, i.e. YOU owe THEM. The app convention is the
 *   opposite (`Person.balance > 0` = they owe you, see
 *   features/people/utils personTransactionDelta), so toPerson() negates the
 *   column and list() flips the creditor/debtor filters. The trigger is left
 *   untouched (applied migration; the sign is only a storage detail).
 * - PHONE. people.phone arrives with migration 013, applied by hand after this
 *   code ships. Reads use select('*'), which never names the column, so they
 *   work either way. Writes include phone only while the column is not known
 *   to be missing; a PostgREST "unknown column" error (PGRST204 / 42703)
 *   flips a module-level flag and the write is retried without it. A write
 *   that had to drop a number returns the entity with `phoneNotSaved: true`
 *   so the UI can tell the user (never a silent drop).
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
  /** Present only once migration 013 is applied */
  phone?: string | null;
};

/**
 * Whether people.phone exists: null = unknown (not probed yet), true = seen on
 * a row, false = a write was rejected for naming it. Module-level so the
 * probe happens at most once per app session.
 */
let phoneColumnSupported: boolean | null = null;

/** Test hook: forget what was learned about the phone column. */
export function __resetPhoneColumnSupportForTests(): void {
  phoneColumnSupported = null;
}

/** PostgREST / Postgres rejection for a write or select naming people.phone. */
function isMissingPhoneColumnError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const { code, message } = error as { code?: string; message?: string };
  return (code === 'PGRST204' || code === '42703') && /phone/i.test(message ?? '');
}

/** Learn column support from any row read back from the table. */
function notePhoneColumn(row: unknown): void {
  if (row && typeof row === 'object' && 'phone' in row) {
    phoneColumnSupported = true;
  }
}

/**
 * Run a people write that may carry `phone`. When the column is known to be
 * missing the payload is sent without it; when the first attempt is rejected
 * for naming it, the flag is set and the write retried once without it.
 */
async function writeWithPhoneFallback<T>(
  payload: Record<string, unknown>,
  run: (payload: Record<string, unknown>) => PromiseLike<{ data: T | null; error: unknown }>
): Promise<{ data: T | null; error: unknown; phoneNotSaved: boolean }> {
  const hasPhone = 'phone' in payload;
  // Only a real number counts as "not saved"; dropping a clear (null) loses nothing.
  const droppingValue = hasPhone && payload.phone != null;
  const withoutPhone = (): Record<string, unknown> => {
    const { phone: _phone, ...rest } = payload;
    return rest;
  };
  const dropped = async () => ({ ...(await run(withoutPhone())), phoneNotSaved: droppingValue });

  if (!hasPhone) return { ...(await run(payload)), phoneNotSaved: false };
  if (phoneColumnSupported === false) return dropped();

  const first = await run(payload);
  if (first.error && isMissingPhoneColumnError(first.error)) {
    phoneColumnSupported = false;
    console.warn('[People] people.phone column missing (migration 013 not applied); saving without phone');
    return dropped();
  }
  return { ...first, phoneNotSaved: false };
}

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

/** Attach the phoneNotSaved write signal (only when true). */
function withPhoneSignal(entity: PersonEntity, phoneNotSaved: boolean): PersonEntity {
  return phoneNotSaved ? { ...entity, phoneNotSaved: true } : entity;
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
    const rows = (data ?? []) as unknown as PersonRow[];
    if (rows.length > 0) notePhoneColumn(rows[0]);
    return rows.map(toPerson);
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
    notePhoneColumn(data);
    return data ? toPerson(data as unknown as PersonRow) : null;
  }

  /**
   * Create a person (interestRate is persisted; omit it for no rate)
   */
  async create(data: CreatePersonData): Promise<PersonEntity> {
    const uid = await requireUserId(data.userId);

    const payload: Record<string, unknown> = {
      user_id: uid,
      name: data.name,
      note: data.note ?? null,
      interest_rate: data.interestRate ?? null,
    };
    const phone = normalizePhone(data.phone);
    if (phone) payload.phone = phone;

    const { data: row, error, phoneNotSaved } = await writeWithPhoneFallback(payload, (body) =>
      supabase.from('people').insert(body).select('*').single()
    );

    if (error) {
      throw toServiceError(error, 'PeopleService.create');
    }
    if (!row) {
      throw ServiceError.notFound('Person');
    }
    return withPhoneSignal(toPerson(row as unknown as PersonRow), phoneNotSaved);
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
    if (data.phone !== undefined) patch.phone = normalizePhone(data.phone);

    const { data: row, error, phoneNotSaved } = await writeWithPhoneFallback(patch, (body) =>
      supabase
        .from('people')
        .update(body)
        .eq('id', id)
        .eq('user_id', uid)
        .select('*')
        .single()
    );

    if (error) {
      throw toServiceError(error, `Person "${id}"`);
    }
    if (!row) {
      throw ServiceError.notFound('Person', id);
    }
    return withPhoneSignal(toPerson(row as unknown as PersonRow), phoneNotSaved);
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
   * Every ledger row of the user, only what netting needs, in ONE query. The
   * People list nets these per person client-side instead of trusting
   * people.balance (the live trigger leaves it stale until migration 014).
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
        occurred_at: toOccurredAt(data.date),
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