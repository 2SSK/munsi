/**
 * API Business Service
 *
 * Real Supabase-backed implementation of IBusinessService.
 *
 * Semantics locked from the DB schema (see PHASE3.md):
 * - businesses.total_income = SUM(business_transactions.amount) where
 *   type = 'income' only; transaction_count counts ALL rows; last_activity =
 *   MAX(occurred_at).
 * - dates are surfaced as local YYYY-MM-DD keys (shared/utils/occurredAt).
 *
 * @module services/api/businessService
 */

import type {
  IBusinessService,
  BusinessEntity,
  BusinessTransactionEntity,
  BusinessListParams,
  BusinessTransactionListParams,
  CreateBusinessData,
  UpdateBusinessData,
  CreateBusinessTransactionData,
  UpdateBusinessTransactionData,
  BusinessSourceType,
} from '@/services/types';
import { ServiceError } from '@/services/types';
import { supabase } from '@/services/supabase/client';
import type { TablesUpdate } from '@/types/database.types';
import { localDateKey, toOccurredAt } from '@/shared/utils/occurredAt';
import { requireUserId, toServiceError, escapeLike, fetchAllPages } from './supabaseUtils';

/** Only the columns toBusiness() maps (lists). */
const BUSINESS_LIST_SELECT =
  'id, name, type, description, monthly_income, total_income, transaction_count, last_activity, created_at, is_active';

/** Only the columns toBusinessTransaction() maps (lists). */
const BUSINESS_TRANSACTION_LIST_SELECT =
  'id, business_id, description, amount, type, category_id, occurred_at, created_at';

const BUSINESS_TYPE_VALUES = ['salary', 'business', 'freelance', 'investment', 'rental', 'other'];

type BusinessRow = {
  id: string;
  name: string;
  type: string;
  description: string | null;
  monthly_income: number;
  total_income: number;
  transaction_count: number;
  last_activity: string | null;
  created_at: string;
  is_active: boolean;
};

type BusinessTransactionRow = {
  id: string;
  business_id: string;
  description: string;
  amount: number;
  type: string;
  category_id: string | null;
  occurred_at: string;
  created_at: string;
};

/** Map a businesses row onto the app BusinessEntity shape. */
export function toBusiness(row: BusinessRow): BusinessEntity {
  const type: BusinessSourceType = BUSINESS_TYPE_VALUES.includes(row.type)
    ? (row.type as BusinessSourceType)
    : 'other';
  return {
    id: row.id,
    name: row.name,
    type,
    description: row.description ?? undefined,
    monthlyIncome: Number(row.monthly_income),
    totalIncome: Number(row.total_income),
    transactionCount: row.transaction_count,
    lastActivity: row.last_activity ? localDateKey(row.last_activity) : null,
    createdAt: localDateKey(row.created_at),
    isActive: row.is_active,
  };
}

/** Map a business_transactions row onto the app BusinessTransactionEntity shape. */
export function toBusinessTransaction(row: BusinessTransactionRow): BusinessTransactionEntity {
  return {
    id: row.id,
    businessId: row.business_id,
    description: row.description,
    amount: Number(row.amount),
    type: row.type === 'expense' ? 'expense' : 'income',
    date: localDateKey(row.occurred_at),
    occurredAt: row.occurred_at,
    categoryId: row.category_id ?? undefined,
    createdAt: localDateKey(row.created_at),
  };
}

/**
 * API implementation of IBusinessService
 */
export class ApiBusinessService implements IBusinessService {
  /**
   * List businesses, optionally filtered by source type / active state / text
   */
  async listBusinesses(userId?: string, params?: BusinessListParams): Promise<BusinessEntity[]> {
    const uid = await requireUserId(userId);

    let query = supabase.from('businesses').select(BUSINESS_LIST_SELECT).eq('user_id', uid);

    if (params?.type) query = query.eq('type', params.type);
    if (params?.isActive !== undefined) query = query.eq('is_active', params.isActive);

    if (params?.search) {
      const like = `%${escapeLike(params.search)}%`;
      query = query.or(`name.ilike.${like},description.ilike.${like}`);
    }

    query = query.order('name', { ascending: true });

    const { data, error } = await query;
    if (error) {
      throw toServiceError(error, 'BusinessService.listBusinesses');
    }
    return ((data ?? []) as unknown as BusinessRow[]).map(toBusiness);
  }

  /**
   * Get a single business by ID
   */
  async getBusinessById(userId: string | undefined, id: string): Promise<BusinessEntity | null> {
    const uid = await requireUserId(userId);

    const { data, error } = await supabase
      .from('businesses')
      .select('*')
      .eq('id', id)
      .eq('user_id', uid)
      .maybeSingle();

    if (error) {
      throw toServiceError(error, 'Business lookup');
    }
    return data ? toBusiness(data as unknown as BusinessRow) : null;
  }

  /**
   * Create a business
   */
  async createBusiness(data: CreateBusinessData): Promise<BusinessEntity> {
    const uid = await requireUserId(data.userId);

    const { data: row, error } = await supabase
      .from('businesses')
      .insert({
        user_id: uid,
        name: data.name,
        type: data.type,
        description: data.description ?? null,
        monthly_income: data.monthlyIncome ?? 0,
      })
      .select('*')
      .single();

    if (error) {
      throw toServiceError(error, 'BusinessService.createBusiness');
    }
    if (!row) {
      throw ServiceError.notFound('Business');
    }
    return toBusiness(row as unknown as BusinessRow);
  }

  /**
   * Update a business
   */
  async updateBusiness(
    userId: string | undefined,
    id: string,
    data: UpdateBusinessData
  ): Promise<BusinessEntity> {
    const uid = await requireUserId(userId);

    const patch: TablesUpdate<'businesses'> = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.type !== undefined) patch.type = data.type;
    if (data.description !== undefined) patch.description = data.description;
    if (data.monthlyIncome !== undefined) patch.monthly_income = data.monthlyIncome;
    if (data.isActive !== undefined) patch.is_active = data.isActive;

    const { data: row, error } = await supabase
      .from('businesses')
      .update(patch)
      .eq('id', id)
      .eq('user_id', uid)
      .select('*')
      .single();

    if (error) {
      throw toServiceError(error, `Business "${id}"`);
    }
    if (!row) {
      throw ServiceError.notFound('Business', id);
    }
    return toBusiness(row as unknown as BusinessRow);
  }

  /**
   * Delete a business (CASCADES to business_transactions)
   */
  async deleteBusiness(userId: string | undefined, id: string): Promise<void> {
    const uid = await requireUserId(userId);

    const { error } = await supabase
      .from('businesses')
      .delete()
      .eq('id', id)
      .eq('user_id', uid)
      .select('id')
      .single();

    if (error) {
      throw toServiceError(error, `Business "${id}"`);
    }
  }

  /**
   * List business transactions, optionally filtered
   */
  async listTransactions(
    userId?: string,
    params?: BusinessTransactionListParams
  ): Promise<BusinessTransactionEntity[]> {
    const uid = await requireUserId(userId);

    const build = () => {
      let query = supabase
        .from('business_transactions')
        .select(BUSINESS_TRANSACTION_LIST_SELECT)
        .eq('user_id', uid);

      if (params?.businessId) query = query.eq('business_id', params.businessId);
      if (params?.type) query = query.eq('type', params.type);
      if (params?.startDate) query = query.gte('occurred_at', params.startDate);
      if (params?.endDate) query = query.lte('occurred_at', params.endDate);

      return query.order('occurred_at', { ascending: false }).order('id', { ascending: false });
    };

    // Paged past PostgREST's max_rows cap (an unpaged select truncates at 1000).
    const data = await fetchAllPages<BusinessTransactionRow>(
      (from, to) => build().range(from, to),
      'BusinessService.listTransactions'
    );
    return data.map(toBusinessTransaction);
  }

  /**
   * Get a single business transaction by ID
   */
  async getTransactionById(
    userId: string | undefined,
    id: string
  ): Promise<BusinessTransactionEntity | null> {
    const uid = await requireUserId(userId);

    const { data, error } = await supabase
      .from('business_transactions')
      .select('*')
      .eq('id', id)
      .eq('user_id', uid)
      .maybeSingle();

    if (error) {
      throw toServiceError(error, 'Business transaction lookup');
    }
    return data ? toBusinessTransaction(data as unknown as BusinessTransactionRow) : null;
  }

  /**
   * Create a business transaction
   */
  async createTransaction(data: CreateBusinessTransactionData): Promise<BusinessTransactionEntity> {
    const uid = await requireUserId(data.userId);

    const { data: row, error } = await supabase
      .from('business_transactions')
      .insert({
        user_id: uid,
        business_id: data.businessId,
        description: data.description,
        amount: data.amount,
        type: data.type,
        category_id: data.categoryId ?? null,
        occurred_at: toOccurredAt(data.date),
        notes: data.notes ?? null,
      })
      .select('*')
      .single();

    if (error) {
      throw toServiceError(error, 'BusinessService.createTransaction');
    }
    if (!row) {
      throw ServiceError.notFound('Business transaction');
    }
    return toBusinessTransaction(row as unknown as BusinessTransactionRow);
  }

  /**
   * Update a business transaction
   */
  async updateTransaction(
    userId: string | undefined,
    id: string,
    data: UpdateBusinessTransactionData
  ): Promise<BusinessTransactionEntity> {
    const uid = await requireUserId(userId);

    const patch: TablesUpdate<'business_transactions'> = {};
    if (data.description !== undefined) patch.description = data.description;
    if (data.amount !== undefined) patch.amount = data.amount;
    if (data.type !== undefined) patch.type = data.type;
    if (data.date !== undefined) patch.occurred_at = toOccurredAt(data.date);
    // An empty string clears the category (the column is a nullable uuid).
    if (data.categoryId !== undefined) patch.category_id = data.categoryId || null;
    if (data.notes !== undefined) patch.notes = data.notes;

    const { data: row, error } = await supabase
      .from('business_transactions')
      .update(patch)
      .eq('id', id)
      .eq('user_id', uid)
      .select('*')
      .single();

    if (error) {
      throw toServiceError(error, `Business transaction "${id}"`);
    }
    if (!row) {
      throw ServiceError.notFound('Business transaction', id);
    }
    return toBusinessTransaction(row as unknown as BusinessTransactionRow);
  }

  /**
   * Delete a business transaction
   */
  async deleteTransaction(userId: string | undefined, id: string): Promise<void> {
    const uid = await requireUserId(userId);

    const { error } = await supabase
      .from('business_transactions')
      .delete()
      .eq('id', id)
      .eq('user_id', uid)
      .select('id')
      .single();

    if (error) {
      throw toServiceError(error, `Business transaction "${id}"`);
    }
  }
}

/**
 * Singleton instance
 */
export const apiBusinessService = new ApiBusinessService();