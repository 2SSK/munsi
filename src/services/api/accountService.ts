/**
 * API Account Service
 *
 * Real Supabase-backed implementation of IAccountService.
 *
 * Mapping notes (see PHASE3.md):
 * - accounts.credit_limit (011_accounts_credit_limit.sql) maps onto
 *   Account.creditLimit for credit-type accounts.
 * - Deleting an account goes through the delete_account RPC (020): it
 *   cascades the account's transactions, soft-deletes the other leg of each
 *   of its transfers, and returns the affected ids + receipt keys. Before 020
 *   is applied it falls back to a plain DELETE (FK cascade only).
 *
 * @module services/api/accountService
 */

import type { Account, AccountType } from '@/types';
import type {
  IAccountService,
  AccountDeleteResult,
  CreateAccountData,
  UpdateAccountData,
} from '@/services/types';
import { ServiceError } from '@/services/types';
import { supabase } from '@/services/supabase/client';
import type { TablesUpdate } from '@/types/database.types';
import { requireUserId, toServiceError, isMissingRpcError } from './supabaseUtils';

const ACCOUNT_TYPE_VALUES = ['cash', 'bank', 'credit', 'wallet', 'investment', 'other'] as const;

/** One row of `delete_account()` (Postgres arrays; NULL when empty). */
type DeleteAccountRow = {
  transaction_ids: string[] | null;
  object_keys: string[] | null;
};

type AccountRow = {
  id: string;
  name: string;
  type: string;
  balance: number;
  currency: string;
  color: string | null;
  is_active: boolean;
  credit_limit: number | null;
  created_at: string;
};

/** Map a DB row onto the app Account shape. */
export function toAccount(row: AccountRow): Account {
  const type: AccountType = ACCOUNT_TYPE_VALUES.includes(row.type as AccountType)
    ? (row.type as AccountType)
    : 'other';
  return {
    id: row.id,
    name: row.name,
    type,
    balance: Number(row.balance),
    currency: row.currency,
    color: row.color ?? undefined,
    isActive: row.is_active,
    creditLimit: row.credit_limit == null ? undefined : Number(row.credit_limit),
  };
}

/**
 * API implementation of IAccountService
 */
export class ApiAccountService implements IAccountService {
  /**
   * List all accounts for a user
   */
  async list(userId?: string): Promise<Account[]> {
    const uid = await requireUserId(userId);

    const { data, error } = await supabase
      .from('accounts')
      .select('*')
      .eq('user_id', uid)
      .order('name', { ascending: true });

    if (error) {
      throw toServiceError(error, 'AccountService.list');
    }
    return ((data ?? []) as unknown as AccountRow[]).map(toAccount);
  }

  /**
   * Get a single account by ID (RLS scopes to the signed-in user)
   */
  async getById(id: string): Promise<Account | null> {
    await requireUserId();

    const { data, error } = await supabase
      .from('accounts')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw toServiceError(error, 'Account lookup');
    }
    return data ? toAccount(data as unknown as AccountRow) : null;
  }

  /**
   * Create a new account
   */
  async create(data: CreateAccountData): Promise<Account> {
    const uid = await requireUserId(data.userId);

    const { data: row, error } = await supabase
      .from('accounts')
      .insert({
        user_id: uid,
        name: data.name,
        type: data.type,
        balance: data.balance,
        color: data.color ?? null,
        currency: data.currency ?? 'USD',
        credit_limit: data.creditLimit ?? null,
      })
      .select('*')
      .single();

    if (error) {
      throw toServiceError(error, 'AccountService.create');
    }
    if (!row) {
      throw ServiceError.notFound('Account');
    }
    return toAccount(row as unknown as AccountRow);
  }

  /**
   * Update an existing account
   */
  async update(id: string, data: UpdateAccountData): Promise<Account> {
    await requireUserId();

    const patch: TablesUpdate<'accounts'> = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.type !== undefined) patch.type = data.type;
    if (data.balance !== undefined) patch.balance = data.balance;
    if (data.color !== undefined) patch.color = data.color;
    if (data.currency !== undefined) patch.currency = data.currency;
    if (data.isActive !== undefined) patch.is_active = data.isActive;
    if (data.creditLimit !== undefined) patch.credit_limit = data.creditLimit;

    // An empty PATCH is a no-op in PostgREST that returns zero rows, which
    // `.single()` would misreport as NOT_FOUND. Nothing to write → return the
    // current row instead.
    if (Object.keys(patch).length === 0) {
      const current = await this.getById(id);
      if (!current) throw ServiceError.notFound('Account', id);
      return current;
    }

    const { data: row, error } = await supabase
      .from('accounts')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw toServiceError(error, `Account "${id}"`);
    }
    if (!row) {
      throw ServiceError.notFound('Account', id);
    }
    return toAccount(row as unknown as AccountRow);
  }

  /**
   * Delete an account atomically via the delete_account RPC (020): its
   * transactions, the other leg of its transfers, and their attachments rows.
   * Returns the affected transaction ids and receipt keys for client cleanup.
   */
  async delete(id: string): Promise<AccountDeleteResult> {
    await requireUserId();

    const { data, error } = await supabase.rpc('delete_account', { p_account_id: id });
    if (!error) {
      const row = (Array.isArray(data) ? data[0] : data) as DeleteAccountRow | null | undefined;
      return {
        transactionIds: row?.transaction_ids ?? [],
        attachmentKeys: row?.object_keys ?? [],
      };
    }
    if (!isMissingRpcError(error)) {
      throw toServiceError(error, `Account "${id}"`);
    }

    // Pre-020 fallback: FK cascade only (transfer legs elsewhere survive).
    const { error: deleteError } = await supabase
      .from('accounts')
      .delete()
      .eq('id', id)
      .select('id')
      .single();

    if (deleteError) {
      throw toServiceError(deleteError, `Account "${id}"`);
    }
    return { transactionIds: [], attachmentKeys: [] };
  }
}

/**
 * Singleton instance
 */
export const apiAccountService = new ApiAccountService();