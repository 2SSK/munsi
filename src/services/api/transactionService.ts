/**
 * API Transaction Service
 *
 * Real Supabase-backed implementation of ITransactionService.
 *
 * Mapping notes (see PHASE3.md):
 * - Transaction.category and Transaction.account are returned as display-name
 *   strings resolved via joins (categories.name / accounts.name).
 * - The DB supports type 'transfer'; the app model only knows income/expense,
 *   so 'transfer' rows are surfaced as 'expense' (lossy, documented).
 * - date = local calendar day of occurred_at; occurredAt = the instant.
 *
 * @module services/api/transactionService
 */

import type { Transaction } from '@/types';
import type {
  ITransactionService,
  TransactionListParams,
  CreateTransactionData,
  UpdateTransactionData,
} from '@/services/types';
import { ServiceError } from '@/services/types';
import { supabase } from '@/services/supabase/client';
import type { TablesUpdate } from '@/types/database.types';
import { localDateKey, toOccurredAt } from '@/shared/utils/occurredAt';
import { requireUserId, toServiceError, fetchAllPages, isMissingRpcError } from './supabaseUtils';

/**
 * Only the columns the app maps. The `categories(name)` embed was dropped:
 * toTransaction never read it (the UI resolves names from the category store),
 * so it only cost a join per row.
 */
const TRANSACTION_SELECT = [
  'id',
  'description',
  'amount',
  'type',
  'category_id',
  'account_id',
  'occurred_at',
  'metadata',
  'accounts(name)',
].join(', ');

/** Light columns for the client-side balance fallback (no joins). */
const BALANCE_FALLBACK_SELECT = 'account_id, type, amount, metadata';

/**
 * Set once `account_balance_deltas()` is known to be missing (migration 018
 * not applied), so the session stops asking for it.
 */
let balanceRpcMissing = false;

/** Test hook. */
export function __resetBalanceRpcForTests(): void {
  balanceRpcMissing = false;
}

/** Row of the balance RPC (numeric arrives as a string from PostgREST). */
export interface AccountNetRowDTO {
  account_id: string;
  net: number | string;
}

/** Light row for the fallback computation. */
export interface AccountLightRowDTO {
  account_id: string;
  type: string;
  amount: number | string;
  metadata: { transfer_direction?: 'in' | 'out' } | null;
}

/**
 * Shape of a joined transactions row as returned by PostgREST
 * (embedded categories/accounts objects).
 */
/** Both legs of a move between two of the user's own accounts. */
export interface CreateTransferData {
  transferId: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  description: string;
  date: string;
}

type TransactionRow = {
  id: string;
  description: string | null;
  amount: number;
  type: string;
  category_id: string | null;
  account_id: string | null;
  occurred_at: string;
  metadata?: { transfer_id?: string; transfer_direction?: 'in' | 'out' } | null;
  accounts: { name: string } | null;
};

const ACCOUNT_TYPES = ['cash', 'bank', 'credit', 'wallet', 'investment', 'other'] as const;

/** Map a joined DB row onto the app Transaction shape. */
export function toTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    description: row.description ?? '',
    amount: Number(row.amount),
    type: row.type === 'income' || row.type === 'transfer' ? row.type : 'expense',
    ...(row.type === 'transfer' && {
      transferDirection: row.metadata?.transfer_direction ?? 'out',
      transferId: row.metadata?.transfer_id,
    }),
    category: row.category_id ?? '',
    accountId: row.account_id ?? '',
    account: row.accounts?.name ?? '',
    date: localDateKey(row.occurred_at),
    occurredAt: row.occurred_at,
  };
}

/**
 * API implementation of ITransactionService
 */
export class ApiTransactionService implements ITransactionService {
  /**
   * Verify the account id belongs to the user (RLS would hide a foreign row,
   * but the explicit check gives a VALIDATION error instead of an FK error).
   */
  private async resolveAccountId(userId: string, accountId: string): Promise<string> {
    const { data, error } = await supabase
      .from('accounts')
      .select('id')
      .eq('user_id', userId)
      .eq('id', accountId)
      .maybeSingle();

    if (error) {
      throw toServiceError(error, 'Account lookup');
    }
    if (!data) {
      throw ServiceError.validation(`Account not found: "${accountId}"`);
    }
    return data.id;
  }

  /**
   * List transactions with optional filtering
   */
  async list(params: TransactionListParams): Promise<Transaction[]> {
    const userId = await requireUserId();

    // Map seam sort keys onto real columns ('date' -> occurred_at). Only
    // whitelisted values reach PostgREST — an unknown string would otherwise
    // be echoed into ORDER BY and 400.
    const SORT_COLUMNS: Record<string, string> = {
      date: 'occurred_at',
      amount: 'amount',
      created_at: 'created_at',
    };
    const sortColumn = SORT_COLUMNS[params.sortBy ?? 'date'] ?? 'occurred_at';
    const ascending = (params.sortOrder ?? 'desc') === 'asc';

    const build = () => {
      let query = supabase
        .from('transactions')
        .select(TRANSACTION_SELECT)
        .eq('user_id', userId)
        .eq('is_deleted', false);

      if (params.accountId) query = query.eq('account_id', params.accountId);
      if (params.category) query = query.eq('category_id', params.category);
      if (params.type) query = query.eq('type', params.type);
      if (params.startDate) query = query.gte('occurred_at', params.startDate);
      if (params.endDate) query = query.lte('occurred_at', params.endDate);
      // `id` breaks ties so pages never overlap or skip rows.
      return query.order(sortColumn, { ascending }).order('id', { ascending });
    };

    if (params.limit !== undefined) {
      const query =
        params.offset !== undefined
          ? build().range(params.offset, params.offset + params.limit - 1)
          : build().limit(params.limit);
      const { data, error } = await query;
      if (error) {
        throw toServiceError(error, 'TransactionService.list');
      }
      return ((data ?? []) as unknown as TransactionRow[]).map(toTransaction);
    }

    // Unbounded: page past PostgREST's max_rows cap instead of truncating.
    const rows = await fetchAllPages<TransactionRow>(
      (from, to) => build().range(from, to),
      'TransactionService.list'
    );
    return rows.map(toTransaction);
  }

  /**
   * All-time net per account (Σ income + transfers in − expenses − transfers
   * out) over non-deleted rows: what account balances need, without
   * downloading the history. Served by `account_balance_deltas()` (migration
   * 018, SECURITY INVOKER so RLS applies); until that is applied, falls back
   * to light rows (4 columns, no joins) and lets the caller net them.
   */
  async accountNet(): Promise<
    { kind: 'rpc'; rows: AccountNetRowDTO[] } | { kind: 'rows'; rows: AccountLightRowDTO[] }
  > {
    if (!balanceRpcMissing) {
      const { data, error } = await supabase.rpc('account_balance_deltas');
      if (!error) {
        return { kind: 'rpc', rows: (data ?? []) as AccountNetRowDTO[] };
      }
      if (!isMissingRpcError(error)) {
        throw toServiceError(error, 'TransactionService.accountNet');
      }
      balanceRpcMissing = true;
      console.warn('[Transactions] account_balance_deltas() missing (apply migration 018); using row fallback');
    }

    const userId = await requireUserId();
    const rows = await fetchAllPages<AccountLightRowDTO>(
      (from, to) =>
        supabase
          .from('transactions')
          .select(BALANCE_FALLBACK_SELECT)
          .eq('user_id', userId)
          .eq('is_deleted', false)
          .order('id', { ascending: true })
          .range(from, to),
      'TransactionService.accountNet'
    );
    return { kind: 'rows', rows };
  }

  /**
   * Get a single transaction by ID
   */
  async getById(id: string): Promise<Transaction | null> {
    const userId = await requireUserId();

    const { data, error } = await supabase
      .from('transactions')
      .select(TRANSACTION_SELECT)
      .eq('id', id)
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .maybeSingle();

    if (error) {
      throw toServiceError(error, 'Transaction lookup');
    }
    return data ? toTransaction(data as unknown as TransactionRow) : null;
  }

  /**
   * Create a new transaction
   */
  async create(data: CreateTransactionData): Promise<Transaction> {
    const userId = await requireUserId(data.userId);
    const accountId = await this.resolveAccountId(userId, data.accountId);

    const { data: row, error } = await supabase
      .from('transactions')
      .insert({
        user_id: userId,
        description: data.description,
        amount: data.amount,
        type: data.type,
        category_id: data.category,
        account_id: accountId,
        occurred_at: toOccurredAt(data.date),
        ...(data.type === 'transfer' && {
          metadata: { transfer_id: data.transferId, transfer_direction: data.transferDirection },
        }),
      })
      .select(TRANSACTION_SELECT)
      .single();

    if (error) {
      throw toServiceError(error, 'TransactionService.create');
    }
    if (!row) {
      throw ServiceError.notFound('Transaction');
    }
    return toTransaction(row as unknown as TransactionRow);
  }

  /**
   * Create both legs of a transfer in one INSERT, so they commit or fail
   * together (a single statement is atomic). Returns [out, in].
   */
  async createTransfer(data: CreateTransferData): Promise<[Transaction, Transaction]> {
    const userId = await requireUserId();
    const leg = (direction: 'out' | 'in', accountId: string) => ({
      user_id: userId,
      description: data.description,
      amount: data.amount,
      type: 'transfer',
      category_id: null,
      account_id: accountId,
      occurred_at: toOccurredAt(data.date),
      metadata: { transfer_id: data.transferId, transfer_direction: direction },
    });

    const { data: rows, error } = await supabase
      .from('transactions')
      .insert([leg('out', data.fromAccountId), leg('in', data.toAccountId)])
      .select(TRANSACTION_SELECT);

    if (error) {
      throw toServiceError(error, 'TransactionService.createTransfer');
    }
    const legs = ((rows ?? []) as unknown as TransactionRow[]).map(toTransaction);
    const out = legs.find((t) => t.transferDirection === 'out');
    const inbound = legs.find((t) => t.transferDirection === 'in');
    if (!out || !inbound) {
      throw ServiceError.notFound('Transfer');
    }
    return [out, inbound];
  }

  /**
   * Soft-delete both legs of a transfer in one UPDATE. Returns the leg ids.
   */
  async deleteTransfer(transferId: string): Promise<string[]> {
    const userId = await requireUserId();
    const { data: rows, error } = await supabase
      .from('transactions')
      .update({ is_deleted: true })
      .eq('user_id', userId)
      .eq('metadata->>transfer_id', transferId)
      .eq('is_deleted', false)
      .select('id');

    if (error) {
      throw toServiceError(error, `Transfer "${transferId}"`);
    }
    if (!rows || rows.length === 0) {
      throw ServiceError.notFound('Transfer', transferId);
    }
    return rows.map((r: { id: string }) => r.id);
  }

  /**
   * Update an existing transaction
   */
  async update(id: string, data: UpdateTransactionData): Promise<Transaction> {
    const userId = await requireUserId();

    const patch: TablesUpdate<'transactions'> = {};
    if (data.description !== undefined) patch.description = data.description;
    if (data.amount !== undefined) patch.amount = data.amount;
    if (data.type !== undefined) patch.type = data.type;
    if (data.category !== undefined) patch.category_id = data.category;
    if (data.date !== undefined) patch.occurred_at = toOccurredAt(data.date);
    if (data.accountId !== undefined) {
      patch.account_id = await this.resolveAccountId(userId, data.accountId);
    }

    const { data: row, error } = await supabase
      .from('transactions')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .select(TRANSACTION_SELECT)
      .single();

    if (error) {
      throw toServiceError(error, `Transaction "${id}"`);
    }
    if (!row) {
      throw ServiceError.notFound('Transaction', id);
    }
    return toTransaction(row as unknown as TransactionRow);
  }

  /**
   * Delete a transaction (hard delete; the row is already user-scoped by RLS)
   */
  async delete(id: string): Promise<void> {
    const userId = await requireUserId();

    // Soft delete, not a hard DELETE. Every read path already filters
    // `is_deleted = false` and the four partial indexes on this table are keyed
    // on it (001_init_schema.sql), so the column was designed for this — the
    // writer was the only thing that disagreed. Hard-deleting would also cascade
    // into `attachments.transaction_id` (ON DELETE CASCADE) and discard the
    // `audit_logs` trail for the row. `trg_transactions_updated_at` bumps
    // updated_at for us.
    const { error } = await supabase
      .from('transactions')
      .update({ is_deleted: true })
      .eq('id', id)
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .select('id')
      .single();

    if (error) {
      throw toServiceError(error, `Transaction "${id}"`);
    }
  }
}

/**
 * Singleton instance
 */
export const apiTransactionService = new ApiTransactionService();