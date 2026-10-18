/**
 * Backup API layer — raw, full-fidelity reads for the backup and the Excel
 * export, plus the `restore_backup` RPC.
 *
 * Why not the existing feature apis: their mappers return display models
 * (`Transaction`, `Person` …) that drop columns a backup must keep (notes,
 * payee, created_at, metadata, people_transactions.category, …). These reads
 * go through the same Supabase client and helpers as `@/services/api`
 * (requireUserId / toServiceError), scoped to the signed-in user and paged
 * past PostgREST's max-rows cap.
 *
 * @module features/backup/api/backupApi
 */

import { supabase } from '@/services/supabase/client';
import { requireUserId, toServiceError } from '@/services/api';
import type {
  BackupAccount,
  BackupBusiness,
  BackupBusinessTransaction,
  BackupCategory,
  BackupPerson,
  BackupPersonTransaction,
  BackupSnapshot,
  BackupTransaction,
  CategoryRef,
} from '../types';
import type { RestoreRpcPayload } from '../backup/restore';

/** PostgREST's default `max-rows` on Supabase. */
const PAGE_SIZE = 1000;

type PageResult = { data: unknown[] | null; error: unknown };

/** Fetch every page of an ordered query. */
async function fetchAll<T>(
  context: string,
  page: (from: number, to: number) => PromiseLike<PageResult>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) throw toServiceError(error, context);
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) return rows;
  }
}

const num = (value: unknown): number => Number(value ?? 0);
const numOrNull = (value: unknown): number | null =>
  value === null || value === undefined ? null : Number(value);
const asObject = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** Every user-owned row the backup covers (soft-deleted transactions excluded). */
export async function fetchBackupSnapshot(): Promise<BackupSnapshot> {
  const userId = await requireUserId();

  const [accounts, categories, transactions, people, peopleTransactions, businesses, businessTransactions] =
    await Promise.all([
      fetchAll<BackupAccount>('Backup.accounts', (from, to) =>
        supabase
          .from('accounts')
          .select('id, name, type, balance, currency, color, is_active, credit_limit, created_at')
          .eq('user_id', userId)
          .order('id')
          .range(from, to),
      ),
      // user_id = me excludes system categories (user_id IS NULL). Soft-deleted
      // ones are kept: transactions may still reference them.
      fetchAll<BackupCategory>('Backup.categories', (from, to) =>
        supabase
          .from('categories')
          .select('id, name, type, icon, color, parent_id, position, deleted_at, created_at')
          .eq('user_id', userId)
          .order('id')
          .range(from, to),
      ),
      fetchAll<BackupTransaction>('Backup.transactions', (from, to) =>
        supabase
          .from('transactions')
          .select(
            'id, account_id, category_id, type, amount, currency, description, payee, notes, status, occurred_at, metadata, created_at',
          )
          .eq('user_id', userId)
          .eq('is_deleted', false)
          .order('id')
          .range(from, to),
      ),
      fetchAll<BackupPerson>('Backup.people', (from, to) =>
        supabase
          .from('people')
          .select('id, name, note, phone, interest_rate, balance, created_at')
          .eq('user_id', userId)
          .order('id')
          .range(from, to),
      ),
      fetchAll<BackupPersonTransaction>('Backup.peopleTransactions', (from, to) =>
        supabase
          .from('people_transactions')
          .select('id, person_id, type, amount, description, category, occurred_at, created_at')
          .eq('user_id', userId)
          .order('id')
          .range(from, to),
      ),
      fetchAll<BackupBusiness>('Backup.businesses', (from, to) =>
        supabase
          .from('businesses')
          .select('id, name, type, description, is_active, created_at')
          .eq('user_id', userId)
          .order('id')
          .range(from, to),
      ),
      fetchAll<BackupBusinessTransaction>('Backup.businessTransactions', (from, to) =>
        supabase
          .from('business_transactions')
          .select('id, business_id, category_id, type, amount, description, notes, occurred_at, created_at')
          .eq('user_id', userId)
          .order('id')
          .range(from, to),
      ),
    ]);

  // numeric columns can arrive as strings from PostgREST; normalise.
  return {
    accounts: accounts.map((a) => ({ ...a, balance: num(a.balance), credit_limit: numOrNull(a.credit_limit) })),
    categories,
    transactions: transactions.map((t) => ({ ...t, amount: num(t.amount), metadata: asObject(t.metadata) })),
    people: people.map((p) => ({ ...p, balance: num(p.balance), interest_rate: numOrNull(p.interest_rate) })),
    peopleTransactions: peopleTransactions.map((p) => ({ ...p, amount: num(p.amount) })),
    businesses,
    businessTransactions: businessTransactions.map((b) => ({ ...b, amount: num(b.amount) })),
  };
}

/** Own + system categories, for resolving names in the Excel export/import. */
export async function fetchCategoryRefs(): Promise<CategoryRef[]> {
  const userId = await requireUserId();
  const rows = await fetchAll<{
    id: string;
    name: string;
    type: string;
    parent_id: string | null;
    user_id: string | null;
    deleted_at: string | null;
  }>('Backup.categoryRefs', (from, to) =>
    supabase
      .from('categories')
      .select('id, name, type, parent_id, user_id, deleted_at')
      .or(`user_id.eq.${userId},user_id.is.null`)
      .order('id')
      .range(from, to),
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    parent_id: r.parent_id,
    is_system: r.user_id === null,
    deleted_at: r.deleted_at,
  }));
}

// ==========================================
// Restore RPC
// ==========================================

export type RestoreFailureCode =
  /** Migration 015 not applied yet (PostgREST PGRST202). */
  | 'rpcMissing'
  /** An id in the file belongs to another user. */
  | 'foreignRows'
  /** A reference points at a row that is missing or not the user's. */
  | 'brokenReference'
  | 'failed';

export class RestoreError extends Error {
  constructor(
    public readonly code: RestoreFailureCode,
    message: string,
  ) {
    super(message);
    this.name = 'RestoreError';
  }
}

/** Map a PostgREST error from the RPC onto a RestoreError. Exported for tests. */
export function toRestoreError(error: unknown): RestoreError {
  const err = asObject(error);
  const code = typeof err.code === 'string' ? err.code : '';
  const message = typeof err.message === 'string' ? err.message : String(error);
  if (code === 'PGRST202' || (code === '42883' && message.includes('restore_backup'))) {
    return new RestoreError('rpcMissing', message);
  }
  if (code === '42501') return new RestoreError('foreignRows', message);
  if (code === '23503') return new RestoreError('brokenReference', message);
  return new RestoreError('failed', message);
}

type UntypedRpc = (
  fn: string,
  args: Record<string, unknown>,
) => PromiseLike<{ data: unknown; error: unknown }>;

/**
 * Run the restore in one database transaction (migration 015). Throws a
 * RestoreError; on any error nothing was written.
 */
export async function restoreBackup(payload: RestoreRpcPayload): Promise<Record<string, number>> {
  await requireUserId();
  // restore_backup is not in the generated Database types until they are
  // regenerated after migration 015, so call it untyped.
  const rpc = supabase.rpc.bind(supabase) as unknown as UntypedRpc;
  const { data, error } = await rpc('restore_backup', { payload });
  if (error) throw toRestoreError(error);
  return asObject(data) as Record<string, number>;
}
