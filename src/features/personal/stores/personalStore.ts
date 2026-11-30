/**
 * Personal Finance Zustand Store
 * 
 * Centralized state management for personal finance features.
 * Implements optimistic updates for CRUD operations with rollback on failure.
 * 
 * @module features/personal/stores
 * 
 * @example
 * ```typescript
 * // In a component
 * const { transactions, fetchTransactions, createTransaction } = usePersonalStore();
 * 
 * // Using selectors for derived data
 * const monthlyStats = useMonthlyStats();
 * const filtered = useFilteredTransactions();
 * ```
 */

import type { LucideIcon } from 'lucide-react-native';
import { dayStart, localDateKey, toOccurredAt } from '@/shared/utils/occurredAt';
import { useMemo } from 'react';
import { create } from 'zustand';
import i18n from '@/i18n';
import { devtools } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Transaction, Account } from '@/types';
import type { AccountDeleteResult } from '@/services/types';
import type {
  CreateTransactionInput,
  CreateTransferInput,
  UpdateTransactionInput,
  TransactionFilters,
  MonthlyStats,
  CreateAccountInput,
  UpdateAccountInput,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../types';
import { personalApi } from '../api';
import { calculateStats, calculateCategoryBreakdown, getTopPayees, type TopPayee } from '../utils';
import {
  addMonths,
  balanceFromNet,
  headWindowStart,
  mergeRange,
  netAfterReplace,
  rangeToLoadFor,
  upsertTransaction,
} from '../utils/transactionWindow';
import { localCategoryService } from '../services/localCategoryService';
import { resolveCategoryIcon } from '../constants/categoryIcons';
import { CATEGORIES_STORAGE_KEY } from '@/types/category';
import { createInflight } from '@/shared/utils/inflight';
import { createPersistedCache } from '@/shared/utils/persistedCache';

// ==========================================
// Types
// ==========================================

/**
 * Category type with icon component (from API)
 */
/** Category as kept in local storage (no icon component). */
interface StoredCategory {
  id: string;
  name: string;
  color?: string;
  type?: 'expense' | 'income' | 'transfer';
  parentId?: string | null;
  iconName?: string;
}

export interface CategoryWithIcon {
  id: string;
  name: string;
  icon: LucideIcon;
  color: string;
  type: 'expense' | 'income' | 'transfer';
  parentId?: string | null;
  /** Icon key (lets a cached category re-resolve `icon` on hydrate). */
  iconName?: string;
}

/**
 * Personal store state interface
 */
export interface PersonalState {
  // Data
  /**
   * Loaded month window, newest first: every row from `loadedFrom` onward
   * (plus optimistic rows). Not the whole history — see utils/transactionWindow.
   */
  transactions: Transaction[];
  accounts: Account[];
  categories: CategoryWithIcon[];
  /**
   * All-time Σ signed amounts per account id (balance = opening balance +
   * net). Served by the account_balance_deltas() RPC and adjusted by every
   * optimistic write, so balances stay correct without the full history.
   */
  accountNet: Record<string, number>;
  /** Oldest `YYYY-MM` whose rows are all in `transactions`; null = nothing loaded. */
  loadedFrom: string | null;

  // Loading states — spinners are for a truly empty first load only;
  // background revalidation of cached data never sets these.
  isLoading: boolean;
  isLoadingTransactions: boolean;
  isLoadingAccounts: boolean;
  isLoadingCategories: boolean;
  /** Fetching an older month the user navigated back to. */
  isLoadingOlder: boolean;
  error: string | null;

  // Filters
  selectedMonth: string; // YYYY-MM format
  selectedAccountId: string | null;
  selectedCategoryId: string | null;
  searchQuery: string;

  // Actions - Data Fetching (concurrent calls share one request)
  /** Revalidate the head window (current month + previous 2). */
  fetchTransactions: () => Promise<void>;
  fetchAccounts: () => Promise<void>;
  fetchCategories: () => Promise<void>;
  /** Refresh all-time account nets (one aggregate query). */
  fetchBalances: () => Promise<void>;
  /** Make sure `month` and the month before it are loaded (pages older months). */
  ensureMonthLoaded: (month: string) => Promise<void>;
  fetchAll: () => Promise<void>;

  fetchCategoriesFromStorage: () => Promise<void>;
  createCategoryLocal: (payload: { id: string; name: string; type?: 'expense' | 'income'; parentId?: string | null; color?: string }) => Promise<void>;
  updateCategoryLocal: (id: string, updates: { name?: string; type?: 'expense' | 'income'; parentId?: string | null; color?: string }) => Promise<void>;
  deleteCategoryLocal: (id: string) => Promise<void>;

  // Actions - Category CRUD (API-backed)
  createCategory: (data: CreateCategoryInput) => Promise<CategoryWithIcon>;
  updateCategory: (id: string, data: UpdateCategoryInput) => Promise<CategoryWithIcon>;
  deleteCategory: (id: string) => Promise<void>;

  // Actions - CRUD
  /**
   * Optimistic create. `refetch: false` skips the post-write list refetch —
   * for bulk writers (Excel import) that refetch once at the end.
   */
  createTransaction: (
    data: CreateTransactionInput,
    options?: { refetch?: boolean },
  ) => Promise<Transaction>;
  updateTransaction: (id: string, data: UpdateTransactionInput) => Promise<Transaction>;
  deleteTransaction: (id: string) => Promise<void>;
  /** Optimistic transfer: both legs saved (or rolled back) together. Returns [out, in]. */
  createTransfer: (
    data: CreateTransferInput,
    options?: { refetch?: boolean },
  ) => Promise<[Transaction, Transaction]>;
  /** Delete both legs of a transfer together. */
  deleteTransfer: (transferId: string) => Promise<void>;

  // Actions - Account CRUD
  createAccount: (data: CreateAccountInput) => Promise<Account>;
  updateAccount: (id: string, data: UpdateAccountInput) => Promise<Account>;
  deleteAccount: (id: string) => Promise<void>;

  // Actions - Filters
  setSelectedMonth: (month: string) => void;
  setSelectedAccount: (accountId: string | null) => void;
  setSelectedCategory: (categoryId: string | null) => void;
  setSearchQuery: (query: string) => void;
  clearFilters: () => void;

  // Actions - State Management
  reset: () => void;
  setError: (error: string | null) => void;
}

/**
 * Initial state for the store
 */
const initialState = {
  transactions: [] as Transaction[],
  accounts: [] as Account[],
  categories: [] as CategoryWithIcon[],
  accountNet: {} as Record<string, number>,
  loadedFrom: null as string | null,
  isLoading: false,
  isLoadingTransactions: false,
  isLoadingAccounts: false,
  isLoadingCategories: false,
  isLoadingOlder: false,
  error: null,
  selectedMonth: getCurrentMonthString(),
  selectedAccountId: null,
  selectedCategoryId: null,
  searchQuery: '',
};

/**
 * Get current month in YYYY-MM format
 */
function getCurrentMonthString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Convert error to user-friendly message
 */
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    // Convert technical errors to user-friendly messages
    if (error.message.includes('not found')) {
      return i18n.t('errors.notFound');
    }
    if (error.message.includes('network') || error.message.includes('fetch')) {
      return i18n.t('errors.network');
    }
    return error.message;
  }
  return i18n.t('errors.unexpected');
}

// ==========================================
// Request bookkeeping
// ==========================================

/** Prefix of client-side ids for accounts created optimistically. */
const PENDING_ACCOUNT_PREFIX = 'temp_acc_';

/** True for an optimistically-created account the server hasn't confirmed yet. */
export function isPendingAccount(account: Pick<Account, 'id'>): boolean {
  return account.id.startsWith(PENDING_ACCOUNT_PREFIX);
}

/** De-duplicates concurrent fetches (preload + tab mount + focus effects). */
const inflight = createInflight();

/**
 * Bumped by reset() (sign-out / user switch): a response that started before
 * it belongs to the previous session and is dropped instead of applied.
 */
let sessionEpoch = 0;

/**
 * Writes in flight, and a counter bumped by each write. A balance aggregate
 * that was requested before (or raced) a write may or may not include it, so
 * it is discarded and re-requested once the writes settle — the optimistic
 * deltas already hold the right numbers meanwhile.
 */
let pendingWrites = 0;
let writeEpoch = 0;
let balanceRefreshTimer: ReturnType<typeof setTimeout> | null = null;

/** Quiet period after the last write before balances are re-checked. */
const BALANCE_REFRESH_DELAY_MS = 1500;

// ==========================================
// Store Creation
// ==========================================

export const usePersonalStore = create<PersonalState>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // ==========================================
      // Data Fetching Actions
      // ==========================================

      fetchTransactions: async () => {
        const epoch = sessionEpoch;
        const from = headWindowStart();
        // Spinner only when there is nothing to show yet.
        set(
          { isLoadingTransactions: get().loadedFrom === null, error: null },
          false,
          'fetchTransactions/start'
        );

        try {
          const fetched = await loadRange(from, null);
          if (epoch !== sessionEpoch) return;
          set(
            (state) => ({
              transactions: mergeRange(state.transactions, fetched, from, null),
              loadedFrom: olderOf(state.loadedFrom, from),
              isLoadingTransactions: false,
            }),
            false,
            'fetchTransactions/success'
          );
          // The user may have navigated back before the window existed.
          void get().ensureMonthLoaded(get().selectedMonth);
        } catch (error) {
          if (epoch !== sessionEpoch) return;
          console.error('[Personal] Fetch transactions failed:', error);
          set({ error: getErrorMessage(error), isLoadingTransactions: false }, false, 'fetchTransactions/error');
        }
      },

      fetchAccounts: async () => {
        const epoch = sessionEpoch;
        set({ isLoadingAccounts: get().accounts.length === 0, error: null }, false, 'fetchAccounts/start');

        try {
          // ALL accounts, active + inactive: Settings lists (and re-enables)
          // inactive ones; pickers filter `isActive !== false` themselves.
          const accounts = await inflight.run('accounts', () => personalApi.accounts.list());
          if (epoch !== sessionEpoch) return;
          set((state) => ({ accounts: keepPendingAccounts(state.accounts, accounts), isLoadingAccounts: false }), false, 'fetchAccounts/success');
        } catch (error) {
          if (epoch !== sessionEpoch) return;
          console.error('[Personal] Fetch accounts failed:', error);
          const errorMessage = getErrorMessage(error);
          set({ error: errorMessage, isLoadingAccounts: false }, false, 'fetchAccounts/error');
        }
      },

      fetchCategories: async () => {
        const epoch = sessionEpoch;
        set({ isLoadingCategories: get().categories.length === 0, error: null }, false, 'fetchCategories/start');

        try {
          const categories = await inflight.run('categories', () => personalApi.categories.list());
          if (epoch !== sessionEpoch) return;
          set({ categories, isLoadingCategories: false }, false, 'fetchCategories/success');
        } catch (error) {
          if (epoch !== sessionEpoch) return;
          console.error('[Personal] Fetch categories failed, falling back to local storage:', error);
          // Cached categories beat the device-local fallback list.
          if (get().categories.length > 0) {
            set({ isLoadingCategories: false }, false, 'fetchCategories/keepCached');
            return;
          }
          // Try reading from AsyncStorage as a frontend-only fallback
          try {
            const raw = await AsyncStorage.getItem(CATEGORIES_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            const mapped = ((parsed || []) as StoredCategory[]).map((p) => ({
              id: p.id,
              name: p.name,
              color: p.color || '#2563eb',
              icon: resolveCategoryIcon(p.iconName),
              type: p.type ?? 'expense',
              parentId: p.parentId ?? null,
            }));
            set({ categories: mapped, isLoadingCategories: false }, false, 'fetchCategories/local');
          } catch (e) {
            const errorMessage = getErrorMessage(error);
            set({ error: errorMessage, isLoadingCategories: false }, false, 'fetchCategories/error');
          }
        }
      },

      fetchBalances: async () => {
        const epoch = sessionEpoch;
        try {
          const result = await loadBalances();
          if (epoch !== sessionEpoch) return;
          applyBalances(result);
        } catch (error) {
          // Non-fatal: the cached/optimistic nets stay on screen.
          console.error('[Personal] Fetch balances failed:', error);
        }
      },

      ensureMonthLoaded: async (month: string) => {
        const epoch = sessionEpoch;
        const { loadedFrom } = get();
        const range = rangeToLoadFor(month, loadedFrom);

        if (!range) {
          // Already loaded. An older month (outside the head window that
          // every launch revalidates) is re-checked quietly in the background.
          if (loadedFrom !== null && month < headWindowStart()) {
            const next = addMonths(month, 1);
            try {
              const fetched = await loadRange(month, next);
              if (epoch !== sessionEpoch) return;
              set(
                (state) => ({ transactions: mergeRange(state.transactions, fetched, month, next) }),
                false,
                'ensureMonthLoaded/revalidate'
              );
            } catch (error) {
              console.warn('[Personal] Month revalidation failed:', error);
            }
          }
          return;
        }

        set({ isLoadingOlder: true }, false, 'ensureMonthLoaded/start');
        try {
          const fetched = await loadRange(range.from, range.to);
          if (epoch !== sessionEpoch) return;
          set(
            (state) => ({
              transactions: mergeRange(state.transactions, fetched, range.from, range.to),
              loadedFrom: olderOf(state.loadedFrom, range.from),
              isLoadingOlder: false,
            }),
            false,
            'ensureMonthLoaded/success'
          );
        } catch (error) {
          if (epoch !== sessionEpoch) return;
          console.error('[Personal] Load older months failed:', error);
          set({ error: getErrorMessage(error), isLoadingOlder: false }, false, 'ensureMonthLoaded/error');
        }
      },

      // Frontend-only: load categories from AsyncStorage (used by Settings and Create Transaction)
      fetchCategoriesFromStorage: async () => {
        set({ isLoadingCategories: true, error: null }, false, 'fetchCategoriesFromStorage/start');
        try {
          // Seed defaults on first launch
          await localCategoryService.seedDefaultsIfNeeded();

          const local = await localCategoryService.fetchAll();
          const mapped = ((local || []) as StoredCategory[]).map((p) => ({
            id: p.id,
            name: p.name,
            color: p.color || '#2563eb',
            icon: resolveCategoryIcon(p.iconName),
            type: p.type ?? 'expense',
            parentId: p.parentId ?? null,
          }));
          set({ categories: mapped, isLoadingCategories: false }, false, 'fetchCategoriesFromStorage/success');
        } catch (error) {
          console.error('[Personal] fetchCategoriesFromStorage failed:', error);
          set({ isLoadingCategories: false, error: getErrorMessage(error) }, false, 'fetchCategoriesFromStorage/error');
        }
      },

      // Local category management persisted to AsyncStorage
      createCategoryLocal: async (payload: { id: string; name: string; type?: 'expense' | 'income'; parentId?: string | null; color?: string }) => {
        const { categories } = get();
        const type = payload.type ?? 'expense';
        const newCat = {
          id: payload.id,
          name: payload.name,
          icon: resolveCategoryIcon(null),
          color: payload.color || '#9ca3af',
          type,
        };
        // optimistic update
        set({ categories: [newCat, ...categories] }, false, 'createCategoryLocal/optimistic');
        try {
          const existing = await localCategoryService.fetchAll();
          await localCategoryService.persistAll([
            { id: payload.id, name: payload.name, type, parentId: payload.parentId ?? null, color: payload.color },
            ...existing,
          ]);
        } catch (e) {
          console.error('[Personal] createCategoryLocal persist failed', e);
        }
      },

      updateCategoryLocal: async (id: string, updates: { name?: string; type?: 'expense' | 'income'; parentId?: string | null; color?: string }) => {
        const { categories } = get();
        const previous = categories;
        const next = categories.map((c) => (c.id === id ? { ...c, name: updates.name ?? c.name, type: updates.type ?? c.type, color: updates.color ?? c.color } : c));
        set({ categories: next }, false, 'updateCategoryLocal/optimistic');
        try {
          const existing = await localCategoryService.fetchAll();
          const persisted = existing.map((c) => (c.id === id ? { ...c, name: updates.name ?? c.name, type: updates.type ?? c.type, parentId: updates.parentId ?? c.parentId, color: updates.color ?? c.color } : c));
          await localCategoryService.persistAll(persisted);
        } catch (e) {
          console.error('[Personal] updateCategoryLocal persist failed', e);
          set({ categories: previous }, false, 'updateCategoryLocal/rollback');
        }
      },

      deleteCategoryLocal: async (id: string) => {
        const { categories } = get();
        const previous = categories;
        const next = categories.filter((c) => c.id !== id);
        set({ categories: next }, false, 'deleteCategoryLocal/optimistic');
        try {
          const existing = await localCategoryService.fetchAll();
          const persisted = existing.filter((c) => c.id !== id).map((c) => (c.parentId === id ? { ...c, parentId: null } : c));
          await localCategoryService.persistAll(persisted);
        } catch (e) {
          console.error('[Personal] deleteCategoryLocal persist failed', e);
          set({ categories: previous }, false, 'deleteCategoryLocal/rollback');
        }
      },

      // ==========================================
      // Category CRUD Actions (API-backed)
      // ==========================================

      createCategory: async (data: CreateCategoryInput) => {
        try {
          const newCategory = await personalApi.categories.create(data);
          // The insert returns the server row — no list refetch needed.
          set(
            (state) => ({ categories: [newCategory, ...state.categories] }),
            false,
            'createCategory/success'
          );

          return newCategory;
        } catch (error) {
          console.error('[Personal] Create category failed:', error);
          set({ error: getErrorMessage(error) }, false, 'createCategory/error');
          throw error;
        }
      },

      updateCategory: async (id: string, data: UpdateCategoryInput) => {
        const { categories } = get();

        // Store previous state for rollback
        const previousCategory = categories.find((c) => c.id === id);
        if (!previousCategory) {
          throw new Error(`Category ${id} not found`);
        }

        // Optimistic update
        const updatedCategory: CategoryWithIcon = {
          ...previousCategory,
          name: data.name ?? previousCategory.name,
          type: data.type ?? previousCategory.type,
          parentId: data.parentId !== undefined ? data.parentId : previousCategory.parentId,
          color: data.color ?? previousCategory.color,
          // Keep the previous icon component until the server responds.
        };

        set(
          (state) => ({
            categories: state.categories.map((c) => (c.id === id ? updatedCategory : c)),
          }),
          false,
          'updateCategory/optimistic'
        );

        try {
          const result = await personalApi.categories.update(id, data);

          // Update with server response
          set(
            (state) => ({
              categories: state.categories.map((c) => (c.id === id ? result : c)),
            }),
            false,
            'updateCategory/success'
          );

          // The update returns the server row — no list refetch needed.
          return result;
        } catch (error) {
          console.error('[Personal] Update category failed:', error);

          // Rollback to previous state
          set(
            (state) => ({
              categories: state.categories.map((c) => (c.id === id ? previousCategory : c)),
              error: getErrorMessage(error),
            }),
            false,
            'updateCategory/rollback'
          );

          throw error;
        }
      },

      deleteCategory: async (id: string) => {
        const { categories } = get();

        // Store previous state for rollback (may include orphan reparenting)
        if (!categories.some((c) => c.id === id)) {
          throw new Error(`Category ${id} not found`);
        }
        const previousCategories = categories;

        // Optimistic delete - remove immediately; orphans (children) are
        // reparented to null to stay consistent with the API layer.
        set(
          (state) => ({
            categories: state.categories
              .filter((c) => c.id !== id)
              .map((c) => (c.parentId === id ? { ...c, parentId: null } : c)),
          }),
          false,
          'deleteCategory/optimistic'
        );

        try {
          await personalApi.categories.remove(id);
          // Success - removed and children reparented locally, exactly what
          // the service did server-side; no list refetch needed.

        } catch (error) {
          console.error('[Personal] Delete category failed:', error);

          // Rollback - restore full previous categories list
          set(
            { categories: previousCategories, error: getErrorMessage(error) },
            false,
            'deleteCategory/rollback'
          );

          throw error;
        }
      },

      fetchAll: async () => {
        const epoch = sessionEpoch;
        const state = get();
        const nothingToShow = state.loadedFrom === null && state.accounts.length === 0;
        set({ isLoading: nothingToShow, error: null }, false, 'fetchAll/start');

        const from = headWindowStart();
        try {
          const [fetched, accounts, categories, balances] = await Promise.all([
            loadRange(from, null),
            inflight.run('accounts', () => personalApi.accounts.list()),
            inflight.run('categories', () => personalApi.categories.list()),
            // Balances must not take the lists down with them.
            loadBalances().catch((error: unknown) => {
              console.error('[Personal] Fetch balances failed:', error);
              return null;
            }),
          ]);
          if (epoch !== sessionEpoch) return;

          set(
            (current) => ({
              transactions: mergeRange(current.transactions, fetched, from, null),
              loadedFrom: olderOf(current.loadedFrom, from),
              accounts: keepPendingAccounts(current.accounts, accounts),
              categories,
              isLoading: false,
            }),
            false,
            'fetchAll/success'
          );
          if (balances) applyBalances(balances);
          // The user may have navigated back before the window existed.
          void get().ensureMonthLoaded(get().selectedMonth);
        } catch (error) {
          if (epoch !== sessionEpoch) return;
          console.error('[Personal] Fetch all failed:', error);
          const errorMessage = getErrorMessage(error);
          set({ error: errorMessage, isLoading: false }, false, 'fetchAll/error');
        }
      },

      // ==========================================
      // CRUD Actions with Optimistic Updates
      //
      // Writes patch the store with the row the server returns instead of
      // refetching whole lists; account nets move by each row's delta
      // (netAfterReplace) and are re-checked by one aggregate query once the
      // writes go quiet (scheduleBalanceRefresh).
      // ==========================================

      createTransaction: async (data: CreateTransactionInput, options?: { refetch?: boolean }) => {
        const { accounts } = get();

        // Optimistic update - create temporary transaction. The random suffix
        // keeps ids unique when two legs of a transfer are created together.
        const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const optimisticTransaction: Transaction = {
          id: tempId,
          type: data.type,
          amount: data.amount,
          category: data.category,
          description: data.description || '',
          date: localDateKey(data.date),
          occurredAt: toOccurredAt(data.date),
          accountId: data.accountId,
          account: accounts.find((a) => a.id === data.accountId)?.name ?? '',
          ...(data.type === 'transfer' && {
            transferDirection: data.transferDirection,
            transferId: data.transferId,
          }),
        };

        const epoch = beginWrite();
        set(
          (state) => ({
            transactions: [optimisticTransaction, ...state.transactions],
            accountNet: netAfterReplace(state.accountNet, null, optimisticTransaction),
          }),
          false,
          'createTransaction/optimistic'
        );

        try {
          const newTransaction = await personalApi.transactions.create(data);
          if (epoch !== sessionEpoch) return newTransaction;

          // Swap the temp row for the server row (no list refetch).
          set(
            (state) => ({
              transactions: upsertTransaction(state.transactions, newTransaction, tempId),
              accountNet: netAfterReplace(state.accountNet, optimisticTransaction, newTransaction),
            }),
            false,
            'createTransaction/success'
          );

          return newTransaction;
        } catch (error) {
          console.error('[Personal] Create transaction failed:', error);

          if (epoch === sessionEpoch) {
            // Rollback - remove optimistic transaction and its delta
            set(
              (state) => ({
                transactions: state.transactions.filter((t) => t.id !== tempId),
                accountNet: netAfterReplace(state.accountNet, optimisticTransaction, null),
                error: getErrorMessage(error),
              }),
              false,
              'createTransaction/rollback'
            );
          }

          throw error;
        } finally {
          endWrite(epoch, options?.refetch !== false);
        }
      },

      createTransfer: async (data: CreateTransferInput, options?: { refetch?: boolean }) => {
        const { accounts } = get();
        const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const leg = (direction: 'out' | 'in', accountId: string): Transaction => ({
          id: `temp_${stamp}_${direction}`,
          type: 'transfer',
          transferDirection: direction,
          transferId: data.transferId,
          amount: data.amount,
          category: '',
          description: data.description || '',
          date: localDateKey(data.date),
          occurredAt: toOccurredAt(data.date),
          accountId,
          account: accounts.find((a) => a.id === accountId)?.name ?? '',
        });
        const optimistic = [leg('out', data.fromAccountId), leg('in', data.toAccountId)];
        const tempIds = new Set(optimistic.map((t) => t.id));
        const applyNet = (
          net: Record<string, number>,
          from: Transaction[],
          to: Transaction[]
        ): Record<string, number> =>
          to.reduce(
            (acc, t) => netAfterReplace(acc, null, t),
            from.reduce((acc, t) => netAfterReplace(acc, t, null), net)
          );

        const epoch = beginWrite();
        set(
          (state) => ({
            transactions: [...optimistic, ...state.transactions],
            accountNet: applyNet(state.accountNet, [], optimistic),
          }),
          false,
          'createTransfer/optimistic'
        );

        try {
          const legs = await personalApi.transactions.createTransfer(data);
          if (epoch !== sessionEpoch) return legs;
          set(
            (state) => ({
              transactions: legs.reduce(
                (list, row, i) => upsertTransaction(list, row, optimistic[i].id),
                state.transactions
              ),
              accountNet: applyNet(state.accountNet, optimistic, legs),
            }),
            false,
            'createTransfer/success'
          );
          return legs;
        } catch (error) {
          console.error('[Personal] Create transfer failed:', error);
          if (epoch === sessionEpoch) {
            set(
              (state) => ({
                transactions: state.transactions.filter((t) => !tempIds.has(t.id)),
                accountNet: applyNet(state.accountNet, optimistic, []),
                error: getErrorMessage(error),
              }),
              false,
              'createTransfer/rollback'
            );
          }
          throw error;
        } finally {
          endWrite(epoch, options?.refetch !== false);
        }
      },

      deleteTransfer: async (transferId: string) => {
        const legs = get().transactions.filter((t) => t.transferId === transferId);
        const legIds = new Set(legs.map((t) => t.id));

        const epoch = beginWrite();
        set(
          (state) => ({
            transactions: state.transactions.filter((t) => !legIds.has(t.id)),
            accountNet: legs.reduce((acc, t) => netAfterReplace(acc, t, null), state.accountNet),
          }),
          false,
          'deleteTransfer/optimistic'
        );

        try {
          const deletedIds = await personalApi.transactions.deleteTransfer(transferId);
          // Receipts live on the 'out' leg; best-effort cleanup as in deleteTransaction.
          await Promise.all(
            deletedIds.map((id) =>
              personalApi.attachments.removeForTransaction(id).catch((cleanupError) => {
                console.error('[Personal] Attachment cleanup failed:', cleanupError);
              })
            )
          );
        } catch (error) {
          console.error('[Personal] Delete transfer failed:', error);
          if (epoch === sessionEpoch) {
            set(
              (state) => ({
                transactions: legs.reduce((list, t) => upsertTransaction(list, t), state.transactions),
                accountNet: legs.reduce((acc, t) => netAfterReplace(acc, null, t), state.accountNet),
                error: getErrorMessage(error),
              }),
              false,
              'deleteTransfer/rollback'
            );
          }
          throw error;
        } finally {
          endWrite(epoch, true);
        }
      },

      updateTransaction: async (id: string, data: UpdateTransactionInput) => {
        const { transactions } = get();

        // Store previous state for rollback
        const previousTransaction = transactions.find((t) => t.id === id);
        if (!previousTransaction) {
          throw new Error(`Transaction ${id} not found`);
        }

        // Optimistic update
        const updatedTransaction: Transaction = {
          ...previousTransaction,
          ...data,
          ...(data.date !== undefined && {
            date: localDateKey(data.date),
            occurredAt: toOccurredAt(data.date),
          }),
        };

        const epoch = beginWrite();
        set(
          (state) => ({
            transactions: upsertTransaction(state.transactions, updatedTransaction),
            accountNet: netAfterReplace(state.accountNet, previousTransaction, updatedTransaction),
          }),
          false,
          'updateTransaction/optimistic'
        );

        try {
          const result = await personalApi.transactions.update(id, data);
          if (epoch !== sessionEpoch) return result;

          // Update with server response (no list refetch)
          set(
            (state) => ({
              transactions: upsertTransaction(state.transactions, result),
              accountNet: netAfterReplace(state.accountNet, updatedTransaction, result),
            }),
            false,
            'updateTransaction/success'
          );

          return result;
        } catch (error) {
          console.error('[Personal] Update transaction failed:', error);

          if (epoch === sessionEpoch) {
            // Rollback to previous state
            set(
              (state) => ({
                transactions: upsertTransaction(state.transactions, previousTransaction),
                accountNet: netAfterReplace(state.accountNet, updatedTransaction, previousTransaction),
                error: getErrorMessage(error),
              }),
              false,
              'updateTransaction/rollback'
            );
          }

          throw error;
        } finally {
          endWrite(epoch, true);
        }
      },

      deleteTransaction: async (id: string) => {
        const { transactions } = get();

        // Store previous state for rollback
        const previousTransaction = transactions.find((t) => t.id === id);

        const epoch = beginWrite();
        // Optimistic delete - remove immediately
        set(
          (state) => ({
            transactions: state.transactions.filter((t) => t.id !== id),
            accountNet: previousTransaction
              ? netAfterReplace(state.accountNet, previousTransaction, null)
              : state.accountNet,
          }),
          false,
          'deleteTransaction/optimistic'
        );

        try {
          await personalApi.transactions.delete(id);

          // The delete is a soft delete, so nothing cascades: remove the
          // receipt files (storage objects + attachment rows) ourselves.
          // Best effort — a cleanup failure must not undo the delete.
          try {
            await personalApi.attachments.removeForTransaction(id);
          } catch (cleanupError) {
            console.error('[Personal] Attachment cleanup failed:', cleanupError);
          }
          // Success - already removed optimistically; no list refetch.
        } catch (error) {
          console.error('[Personal] Delete transaction failed:', error);

          // Rollback - restore transaction and its delta
          if (previousTransaction && epoch === sessionEpoch) {
            set(
              (state) => ({
                transactions: upsertTransaction(state.transactions, previousTransaction),
                accountNet: netAfterReplace(state.accountNet, null, previousTransaction),
                error: getErrorMessage(error),
              }),
              false,
              'deleteTransaction/rollback'
            );
          }

          throw error;
        } finally {
          endWrite(epoch, true);
        }
      },

      // ==========================================
      // Account CRUD Actions
      // ==========================================

      createAccount: async (data: CreateAccountInput) => {
        // Optimistic: show the row immediately under a client id; the Settings
        // screen disables actions on it until the server row replaces it.
        const tempId = `${PENDING_ACCOUNT_PREFIX}${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const optimisticAccount: Account = {
          id: tempId,
          name: data.name,
          type: data.type,
          balance: data.balance ?? 0,
          currency: data.currency,
          color: data.color,
          creditLimit: data.creditLimit,
          isActive: true,
        };
        set(
          (state) => ({ accounts: [optimisticAccount, ...state.accounts] }),
          false,
          'createAccount/optimistic'
        );

        try {
          const newAccount = await personalApi.accounts.create(data);
          // The insert returns the full server row — no list refetch.
          set(
            (state) => ({
              accounts: state.accounts.map((a) => (a.id === tempId ? newAccount : a)),
            }),
            false,
            'createAccount/success'
          );

          return newAccount;
        } catch (error) {
          console.error('[Personal] Create account failed:', error);
          set(
            (state) => ({
              accounts: state.accounts.filter((a) => a.id !== tempId),
              error: getErrorMessage(error),
            }),
            false,
            'createAccount/rollback'
          );
          throw error;
        }
      },

      updateAccount: async (id: string, data: UpdateAccountInput) => {
        const { accounts } = get();

        // Store previous state for rollback
        const previousAccount = accounts.find((a) => a.id === id);
        if (!previousAccount) {
          throw new Error(`Account ${id} not found`);
        }

        // Optimistic update
        const updatedAccount: Account = {
          ...previousAccount,
          ...data,
        };

        set(
          (state) => ({
            accounts: state.accounts.map((a) => (a.id === id ? updatedAccount : a)),
          }),
          false,
          'updateAccount/optimistic'
        );

        try {
          const result = await personalApi.accounts.update(id, data);

          // Update with server response
          set(
            (state) => ({
              accounts: state.accounts.map((a) => (a.id === id ? result : a)),
            }),
            false,
            'updateAccount/success'
          );

          // No list refetch here: the update returns the full row
          // (`.select('*').single()`), which is server truth for this account,
          // and a refetch racing a second quick toggle would flicker the switch.

          return result;
        } catch (error) {
          console.error('[Personal] Update account failed:', error);

          // Rollback to previous state
          set(
            (state) => ({
              accounts: state.accounts.map((a) => (a.id === id ? previousAccount : a)),
              error: getErrorMessage(error),
            }),
            false,
            'updateAccount/rollback'
          );

          throw error;
        }
      },

      deleteAccount: async (id: string) => {
        const { accounts, transactions, accountNet } = get();

        // Store previous state for rollback (position matters for UX)
        const previousIndex = accounts.findIndex((a) => a.id === id);
        if (previousIndex === -1) {
          throw new Error(`Account ${id} not found`);
        }
        const previousAccount = accounts[previousIndex];
        const previousTransactions = transactions.filter((t) => t.accountId === id);
        const previousNet = accountNet[id];

        // Optimistic delete. The DB cascades the account's transactions, so
        // drop them (and the account's net) locally too instead of refetching.
        const epoch = beginWrite();
        set(
          (state) => {
            const { [id]: _dropped, ...restNet } = state.accountNet;
            return {
              accounts: state.accounts.filter((a) => a.id !== id),
              transactions: state.transactions.filter((t) => t.accountId !== id),
              accountNet: restNet,
            };
          },
          false,
          'deleteAccount/optimistic'
        );

        let result: AccountDeleteResult;
        try {
          result = await personalApi.accounts.remove(id);
        } catch (error) {
          console.error('[Personal] Delete account failed:', error);

          // Rollback - restore account at its original position
          if (epoch === sessionEpoch) {
            set(
              (state) => {
                const next = [...state.accounts];
                next.splice(Math.min(previousIndex, next.length), 0, previousAccount);
                const restored = previousTransactions.reduce(
                  (list, t) => upsertTransaction(list, t),
                  state.transactions
                );
                return {
                  accounts: next,
                  transactions: restored,
                  accountNet:
                    previousNet === undefined ? state.accountNet : { ...state.accountNet, [id]: previousNet },
                  error: getErrorMessage(error),
                };
              },
              false,
              'deleteAccount/rollback'
            );
          }
          endWrite(epoch, false);
          throw error;
        }

        // The server also soft-deleted the other leg of each transfer (in
        // other accounts): drop the loaded ones and move their accounts' nets.
        // Legs outside the loaded window are caught by the balance re-check
        // that endWrite schedules.
        if (epoch === sessionEpoch && result.transactionIds.length > 0) {
          const removed = new Set(result.transactionIds);
          set(
            (state) => {
              const legs = state.transactions.filter((t) => removed.has(t.id));
              return {
                transactions: state.transactions.filter((t) => !removed.has(t.id)),
                accountNet: legs.reduce((acc, t) => netAfterReplace(acc, t, null), state.accountNet),
              };
            },
            false,
            'deleteAccount/pairedLegs'
          );
        }
        endWrite(epoch, true);

        // Receipt files: the rows are gone, so this is best-effort only.
        if (result.attachmentKeys.length > 0) {
          await personalApi.attachments.removeObjects(result.attachmentKeys).catch((cleanupError: unknown) => {
            console.error('[Personal] Attachment cleanup failed:', cleanupError);
          });
        }
      },

      // ==========================================
      // Filter Actions
      // ==========================================

      setSelectedMonth: (month: string) => {
        set({ selectedMonth: month }, false, 'setSelectedMonth');
        // Page in older months on demand (no-op when already loaded).
        void get().ensureMonthLoaded(month);
      },

      setSelectedAccount: (accountId: string | null) => {
        set({ selectedAccountId: accountId }, false, 'setSelectedAccount');
      },

      setSelectedCategory: (categoryId: string | null) => {
        set({ selectedCategoryId: categoryId }, false, 'setSelectedCategory');
      },

      setSearchQuery: (query: string) => {
        set({ searchQuery: query }, false, 'setSearchQuery');
      },

      clearFilters: () => {
        set(
          {
            selectedMonth: getCurrentMonthString(),
            selectedAccountId: null,
            selectedCategoryId: null,
            searchQuery: '',
          },
          false,
          'clearFilters'
        );
      },

      // ==========================================
      // State Management Actions
      // ==========================================

      reset: () => {
        // Recompute the current month instead of reusing initialState.selectedMonth
        // (frozen at module load): a reset must restore the *current* month, which
        // may have rolled over since the module was imported.
        sessionEpoch += 1;
        inflight.clear();
        pendingWrites = 0;
        if (balanceRefreshTimer) clearTimeout(balanceRefreshTimer);
        balanceRefreshTimer = null;
        set({ ...initialState, selectedMonth: getCurrentMonthString() }, false, 'reset');
      },

      setError: (error: string | null) => {
        set({ error }, false, 'setError');
      },
    }),
    { name: 'PersonalStore' }
  )
);

// ==========================================
// Store helpers (need the store instance)
// ==========================================

/** The older of two month keys (null = nothing loaded yet). */
function olderOf(current: string | null, candidate: string): string {
  return current !== null && current < candidate ? current : candidate;
}

/** Shared (de-duplicated) range request. */
function loadRange(from: string, to: string | null): Promise<Transaction[]> {
  return inflight.run(`range:${from}:${to ?? ''}`, () => personalApi.transactions.listRange(from, to));
}

/** Balance aggregate tagged with the write counter it was requested under. */
function loadBalances(): Promise<{ net: Record<string, number>; writeEpoch: number }> {
  const requestedAt = writeEpoch;
  return inflight
    .run(`balances:${requestedAt}`, () => personalApi.accounts.netByAccount())
    .then((net) => ({ net, writeEpoch: requestedAt }));
}

/** Apply an aggregate only if no write started since it was requested. */
function applyBalances(result: { net: Record<string, number>; writeEpoch: number }): void {
  if (pendingWrites > 0 || result.writeEpoch !== writeEpoch) {
    scheduleBalanceRefresh();
    return;
  }
  usePersonalStore.setState({ accountNet: result.net }, false, 'balances/success');
}

function scheduleBalanceRefresh(): void {
  if (balanceRefreshTimer) clearTimeout(balanceRefreshTimer);
  balanceRefreshTimer = setTimeout(() => {
    balanceRefreshTimer = null;
    if (pendingWrites === 0) void usePersonalStore.getState().fetchBalances();
  }, BALANCE_REFRESH_DELAY_MS);
}

/** Start a write; returns the session it belongs to. */
function beginWrite(): number {
  pendingWrites += 1;
  writeEpoch += 1;
  return sessionEpoch;
}

/** Finish a write; once writes go quiet, re-check balances (unless bulk). */
function endWrite(epoch: number, refreshBalances: boolean): void {
  if (epoch !== sessionEpoch) return;
  pendingWrites = Math.max(0, pendingWrites - 1);
  if (refreshBalances && pendingWrites === 0) scheduleBalanceRefresh();
}

/** A server accounts list plus any optimistic rows it can't know about yet. */
function keepPendingAccounts(current: Account[], server: Account[]): Account[] {
  const pending = current.filter(isPendingAccount);
  return pending.length > 0 ? [...pending, ...server] : server;
}

// ==========================================
// Persisted cache (stale-while-revalidate)
// ==========================================

/** Cached transaction window is capped to this many months back. */
const CACHE_MAX_MONTHS_BACK = 6;

/** What survives a restart: data only — never flags, filters or pending rows. */
export interface PersonalCacheData {
  transactions: Transaction[];
  accounts: Account[];
  categories: Array<Omit<CategoryWithIcon, 'icon'>>;
  accountNet: Record<string, number>;
  loadedFrom: string | null;
}

export const personalCache = createPersistedCache<PersonalCacheData>({ name: 'personal', version: 1 });

/** Store → cache. Bounded: at most CACHE_MAX_MONTHS_BACK months of rows. */
export function selectPersonalCache(state: PersonalState): PersonalCacheData {
  const floor = addMonths(headWindowStart(), -(CACHE_MAX_MONTHS_BACK - 3));
  const loadedFrom = state.loadedFrom === null ? null : state.loadedFrom < floor ? floor : state.loadedFrom;
  const fromDay = loadedFrom ? `${loadedFrom}-01` : null;
  return {
    transactions: state.transactions.filter(
      (t) => !t.id.startsWith('temp_') && (fromDay === null || t.date >= fromDay)
    ),
    accounts: state.accounts.filter((a) => !isPendingAccount(a)),
    // `icon` is a component (not serialisable); iconName re-resolves it.
    categories: state.categories.map(({ icon: _icon, ...rest }) => rest),
    accountNet: state.accountNet,
    loadedFrom,
  };
}

/** Cache → store patch. */
export function applyPersonalCache(data: PersonalCacheData): Partial<PersonalState> {
  return {
    transactions: data.transactions ?? [],
    accounts: data.accounts ?? [],
    categories: (data.categories ?? []).map((c) => ({
      ...c,
      icon: resolveCategoryIcon(c.iconName),
    })),
    accountNet: data.accountNet ?? {},
    loadedFrom: data.loadedFrom ?? null,
  };
}

/** Data slices whose change schedules a cache write. */
export function watchPersonalCache(state: PersonalState): unknown[] {
  return [state.transactions, state.accounts, state.categories, state.accountNet, state.loadedFrom];
}

// ==========================================
// Selector Hooks
// ==========================================

/**
 * Get transactions filtered by selected month
 * 
 * @returns Transactions for the selected month
 */
export function useMonthlyTransactions(): Transaction[] {
  return usePersonalStore(
    useShallow((state) => {
      const { transactions, selectedMonth } = state;
      const [year, month] = selectedMonth.split('-').map(Number);

      const monthStart = new Date(year, month - 1, 1);
      const monthEnd = new Date(year, month, 0);

      return transactions.filter((t) => {
        const date = dayStart(t.date);
        return date >= monthStart && date <= monthEnd;
      });
    })
  );
}

/**
 * Get monthly statistics for selected month
 * 
 * @returns Monthly statistics (income, expenses, balance)
 */
export function useMonthlyStats(): MonthlyStats {
  return usePersonalStore(
    useShallow((state) => {
      return monthlyStatsForMonth(state.transactions, state.selectedMonth);
    })
  );
}

/**
 * Get monthly statistics for an arbitrary month key.
 *
 * Used by the Stats screen to compute real month-over-month deltas against
 * the month before the selected one.
 *
 * @param monthKey - Month key in "YYYY-MM" form
 * @returns Monthly statistics (income, expenses, balance)
 *
 * @example
 * ```typescript
 * const lastMonth = useMonthlyStatsFor('2026-01');
 * ```
 */
export function useMonthlyStatsFor(monthKey: string): MonthlyStats {
  return usePersonalStore(
    useShallow((state) => monthlyStatsForMonth(state.transactions, monthKey))
  );
}

/**
 * Compute monthly statistics for a given month key from a transaction list.
 *
 * Extracted so both `useMonthlyStats` (selected month) and
 * `useMonthlyStatsFor` (arbitrary month) share one filter + calc path.
 *
 * @param transactions - Full transaction list
 * @param monthKey - Month key in "YYYY-MM" form
 * @returns Monthly statistics
 */
function monthlyStatsForMonth(
  transactions: Transaction[],
  monthKey: string
): MonthlyStats {
  const [year, month] = monthKey.split('-').map(Number);

  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0);

  const monthTransactions = transactions.filter((t) => {
    const date = dayStart(t.date);
    return date >= monthStart && date <= monthEnd;
  });

  return calculateStats(monthTransactions);
}

/**
 * Get category breakdown for selected month
 * 
 * @returns Object with category ID to total amount mapping
 */
export function useCategoryBreakdown(): Record<string, number> {
  return usePersonalStore(
    useShallow((state) => {
      const { transactions, selectedMonth } = state;
      const [year, month] = selectedMonth.split('-').map(Number);

      const monthStart = new Date(year, month - 1, 1);
      const monthEnd = new Date(year, month, 0);

      const monthTransactions = transactions.filter((t) => {
        const date = dayStart(t.date);
        return date >= monthStart && date <= monthEnd;
      });

      // Convert Map to plain object for better serialization
      const breakdown = calculateCategoryBreakdown(monthTransactions);
      return Object.fromEntries(breakdown);
    })
  );
}

/**
 * Get transactions with all active filters applied
 * 
 * @returns Filtered transactions based on month, account, and category
 */
export function useFilteredTransactions(): Transaction[] {
  return usePersonalStore(
    useShallow((state) => {
      let { transactions, selectedMonth, selectedAccountId, selectedCategoryId, searchQuery } = state;
      const categories = state.categories;
      const accounts = state.accounts;

      // Filter by month
      if (selectedMonth) {
        const [year, month] = selectedMonth.split('-').map(Number);
        const monthStart = new Date(year, month - 1, 1);
        const monthEnd = new Date(year, month, 0);

        transactions = transactions.filter((t) => {
          const date = dayStart(t.date);
          return date >= monthStart && date <= monthEnd;
        });
      }

      // Filter by account
      if (selectedAccountId) {
        transactions = transactions.filter((t) => t.accountId === selectedAccountId);
      }

      // Filter by category
      if (selectedCategoryId) {
        transactions = transactions.filter((t) => t.category === selectedCategoryId);
      }

      // Filter by free-text search (description, category name, account name)
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const categoryNameById = new Map(
          categories.map((c) => [c.id, c.name.toLowerCase()])
        );
        const accountNameById = new Map(
          accounts.map((a) => [a.id, a.name.toLowerCase()])
        );

        transactions = transactions.filter((t) => {
          const description = (t.description ?? '').toLowerCase();
          const categoryName =
            categoryNameById.get(t.category) ?? t.category.toLowerCase();
          const accountName =
            accountNameById.get(t.accountId) ?? t.account.toLowerCase();
          return (
            description.includes(query) ||
            categoryName.includes(query) ||
            accountName.includes(query)
          );
        });
      }

      return transactions;
    })
  );
}

/**
 * Get loading state combined
 */
export function useIsLoading(): boolean {
  return usePersonalStore(
    (state) =>
      state.isLoading ||
      state.isLoadingTransactions ||
      state.isLoadingAccounts ||
      state.isLoadingCategories
  );
}

/**
 * Category spending item for display (Spending by Category)
 */
export interface CategorySpendingItem {
  /** Display name of the category */
  category: string;
  /** Total spent in the selected month */
  amount: number;
  /** Percentage of total spending (0-100) */
  percent: number;
}

/**
 * Get category spending breakdown for the selected month
 *
 * Computes expense-only totals grouped by category, mapped to display names,
 * ordered by amount descending.
 *
 * @returns Category spending items for the selected month
 */
export function useCategorySpending(): CategorySpendingItem[] {
  const transactions = usePersonalStore((state) => state.transactions);
  const categories = usePersonalStore((state) => state.categories);
  const selectedMonth = usePersonalStore((state) => state.selectedMonth);

  return useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);

    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = new Date(year, month, 0);

    const monthTransactions = transactions.filter((t) => {
      const date = dayStart(t.date);
      return date >= monthStart && date <= monthEnd;
    });

    // Spending = expenses only
    const expenseTransactions = monthTransactions.filter(
      (t) => t.type === 'expense'
    );
    const breakdown = calculateCategoryBreakdown(expenseTransactions);
    const nameById = new Map(categories.map((c) => [c.id, c.name]));

    const total = Array.from(breakdown.values()).reduce(
      (sum, amount) => sum + amount,
      0
    );

    return Array.from(breakdown.entries())
      .map(([categoryId, amount]) => ({
        category: nameById.get(categoryId) ?? categoryId,
        amount,
        percent: total > 0 ? Math.round((amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [transactions, categories, selectedMonth]);
}

/**
 * Top payees (merchants) for the selected month, by expense amount.
 *
 * Delegates the grouping to the pure `getTopPayees` util; the monthly
 * transaction window comes from the store's selected month.
 *
 * @param limit - Maximum number of payees to return (default 5)
 * @returns Top payees sorted by total spend, descending
 */
export function useTopPayees(limit: number = 5): TopPayee[] {
  const transactions = usePersonalStore((state) => state.transactions);
  const selectedMonth = usePersonalStore((state) => state.selectedMonth);

  return useMemo(
    () => getTopPayees(transactionsInMonth(transactions, selectedMonth), limit),
    [transactions, selectedMonth, limit]
  );
}

/**
 * Accounts with live recomputed balances.
 *
 * Returns `{ account, balance }` pairs so the Stats screen can render every
 * account's current balance (opening balance + all-time net from
 * `accountNet`, not the loaded month window) without calling
 * `useComputedBalance` in a loop.
 *
 * @returns Accounts paired with their recomputed balances
 */
export function useAccountsWithBalances(): Array<{ account: Account; balance: number }> {
  const accounts = usePersonalStore((state) => state.accounts);
  const accountNet = usePersonalStore((state) => state.accountNet);

  return useMemo(
    () =>
      // Inactive accounts are hidden from balances (Settings still lists them).
      accounts
        .filter((account) => account.isActive !== false)
        .map((account) => ({
          account,
          balance: balanceFromNet(account, accountNet),
        })),
    [accounts, accountNet]
  );
}

/**
 * Filter a transaction list down to a given month window.
 *
 * Shared by `useTopPayees` and `monthlyStatsForMonth` to keep the month
 * boundary logic in one place.
 *
 * @param transactions - Full transaction list
 * @param monthKey - Month key in "YYYY-MM" form
 * @returns Transactions inside the month
 */
function transactionsInMonth(
  transactions: Transaction[],
  monthKey: string
): Transaction[] {
  const [year, month] = monthKey.split('-').map(Number);

  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0);

  return transactions.filter((t) => {
    const date = dayStart(t.date);
    return date >= monthStart && date <= monthEnd;
  });
}

/**
 * Live balance for an account: opening balance + all-time net (`accountNet`,
 * served by the balance aggregate and moved by every write).
 *
 * Returns a primitive number so it is safe without a shallow-equality hook.
 * Returns 0 when the account is not found.
 *
 * @param accountId - Account id
 * @returns Recomputed balance (opening balance + Σ income − Σ expense)
 *
 * @example
 * ```typescript
 * const balance = useComputedBalance(account.id);
 * ```
 */
export function useComputedBalance(accountId: string | null): number {
  return usePersonalStore((state) => {
    if (!accountId) {
      return 0;
    }
    const account = state.accounts.find((a) => a.id === accountId);
    return account ? balanceFromNet(account, state.accountNet) : 0;
  });
}

/**
 * Live balance per account id (opening balance + all-time net), for screens
 * that show many balances at once (pickers, the transaction form).
 */
export function useAccountBalanceMap(): Record<string, number> {
  const accounts = usePersonalStore((state) => state.accounts);
  const accountNet = usePersonalStore((state) => state.accountNet);
  return useMemo(() => {
    const map: Record<string, number> = {};
    for (const account of accounts) map[account.id] = balanceFromNet(account, accountNet);
    return map;
  }, [accounts, accountNet]);
}
