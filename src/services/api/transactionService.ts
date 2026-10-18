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
 * - date = occurred_at.slice(0, 10).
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
import { requireUserId, toServiceError } from './supabaseUtils';

const TRANSACTION_SELECT = [
  'id',
  'description',
  'amount',
  'type',
  'category_id',
  'account_id',
  'occurred_at',
  'metadata',
  'categories(name)',
  'accounts(name)',
].join(', ');

/**
 * Shape of a joined transactions row as returned by PostgREST
 * (embedded categories/accounts objects).
 */
type TransactionRow = {
  id: string;
  description: string | null;
  amount: number;
  type: string;
  category_id: string | null;
  account_id: string | null;
  occurred_at: string;
  metadata?: { transfer_id?: string; transfer_direction?: 'in' | 'out' } | null;
  categories: { name: string } | null;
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
    date: row.occurred_at.slice(0, 10),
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

    // Map seam sort keys onto real columns ('date' -> occurred_at). Only
    // whitelisted values reach PostgREST — an unknown string would otherwise
    // be echoed into ORDER BY and 400.
    const SORT_COLUMNS: Record<string, string> = {
      date: 'occurred_at',
      amount: 'amount',
      created_at: 'created_at',
    };
    const sortColumn = SORT_COLUMNS[params.sortBy ?? 'date'] ?? 'occurred_at';
    const sortOrder = params.sortOrder ?? 'desc';
    query = query.order(sortColumn, { ascending: sortOrder === 'asc' });

    if (params.limit !== undefined && params.offset !== undefined) {
      query = query.range(params.offset, params.offset + params.limit - 1);
    } else if (params.limit !== undefined) {
      query = query.limit(params.limit);
    }

    const { data, error } = await query;
    if (error) {
      throw toServiceError(error, 'TransactionService.list');
    }
    return ((data ?? []) as unknown as TransactionRow[]).map(toTransaction);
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
        occurred_at: data.date,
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
   * Update an existing transaction
   */
  async update(id: string, data: UpdateTransactionData): Promise<Transaction> {
    const userId = await requireUserId();

    const patch: Record<string, unknown> = {};
    if (data.description !== undefined) patch.description = data.description;
    if (data.amount !== undefined) patch.amount = data.amount;
    if (data.type !== undefined) patch.type = data.type;
    if (data.category !== undefined) patch.category_id = data.category;
    if (data.date !== undefined) patch.occurred_at = data.date;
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