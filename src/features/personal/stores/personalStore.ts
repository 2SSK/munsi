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

import { useMemo } from 'react';
import { create } from 'zustand';
import i18n from '@/i18n';
import { devtools } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Transaction, Account } from '@/types';
import type {
  CreateTransactionInput,
  UpdateTransactionInput,
  TransactionFilters,
  MonthlyStats,
  CreateAccountInput,
  UpdateAccountInput,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../types';
import { personalApi } from '../api';
import { calculateStats, calculateCategoryBreakdown, filterByDateRange, computeAccountBalance, getTopPayees, type TopPayee } from '../utils';
import { localCategoryService } from '../services/localCategoryService';
import { CATEGORIES_STORAGE_KEY } from '@/types/category';
import { supabase } from '@/services/supabase/client';

// ==========================================
// Types
// ==========================================

/**
 * Category type with icon component (from API)
 */
export interface CategoryWithIcon {
  id: string;
  name: string;
  icon: any; // LucideIcon from lucide-react-native
  color: string;
  type: 'expense' | 'income' | 'transfer';
  parentId?: string | null;
}

/**
 * Personal store state interface
 */
export interface PersonalState {
  // Data
  transactions: Transaction[];
  accounts: Account[];
  categories: CategoryWithIcon[];

  // Loading states
  isLoading: boolean;
  isLoadingTransactions: boolean;
  isLoadingAccounts: boolean;
  isLoadingCategories: boolean;
  error: string | null;

  // Filters
  selectedMonth: string; // YYYY-MM format
  selectedAccountId: string | null;
  selectedCategoryId: string | null;
  searchQuery: string;

  // Actions - Data Fetching
  fetchTransactions: (filters?: TransactionFilters) => Promise<void>;
  fetchAccounts: () => Promise<void>;
  fetchCategories: () => Promise<void>;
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
  transactions: [],
  accounts: [],
  categories: [],
  isLoading: false,
  isLoadingTransactions: false,
  isLoadingAccounts: false,
  isLoadingCategories: false,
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
// Accounts cache (cold-start)
// ==========================================

/**
 * AsyncStorage key for the last known accounts list.
 *
 * Only `accounts` is cached — not transactions or categories. The payload is
 * `{ userId, accounts }` and is only restored for the same signed-in user, so
 * a shared device never shows the previous user's accounts.
 */
export const ACCOUNTS_CACHE_KEY = 'munsi:accounts-cache:v1';

/** Prefix of client-side ids for accounts created optimistically. */
const PENDING_ACCOUNT_PREFIX = 'temp_acc_';

/** True for an optimistically-created account the server hasn't confirmed yet. */
export function isPendingAccount(account: Pick<Account, 'id'>): boolean {
  return account.id.startsWith(PENDING_ACCOUNT_PREFIX);
}

/**
 * Set once the server has answered an accounts fetch this session. After that
 * the cache must never overwrite the store, even when the server list is empty.
 */
let accountsLoadedFromServer = false;

async function currentUserId(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user.id ?? null;
  } catch {
    return null;
  }
}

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

      fetchTransactions: async (filters?: TransactionFilters) => {
        set({ isLoadingTransactions: true, error: null }, false, 'fetchTransactions/start');

        try {
          // Filters are forwarded to the api layer, which applies them
          // server-side (month/date as params to list()). The primary fetch deliberately requests the FULL list
          // (no implicit month scoping): account balances and month-over-month
          // stats compute across all transactions.
          const transactions = await personalApi.transactions.list(filters);
          set({ transactions, isLoadingTransactions: false }, false, 'fetchTransactions/success');
        } catch (error) {
          console.error('[Personal] Fetch transactions failed:', error);
          const errorMessage = getErrorMessage(error);
          set({ error: errorMessage, isLoadingTransactions: false }, false, 'fetchTransactions/error');
        }
      },

  fetchAccounts: async () => {
        set({ isLoadingAccounts: true, error: null }, false, 'fetchAccounts/start');

        try {
          // ALL accounts, active + inactive: Settings lists (and re-enables)
          // inactive ones; pickers filter `isActive !== false` themselves.
          const accounts = await personalApi.accounts.list();
          accountsLoadedFromServer = true;
          set({ accounts, isLoadingAccounts: false }, false, 'fetchAccounts/success');
        } catch (error) {
          console.error('[Personal] Fetch accounts failed:', error);
          const errorMessage = getErrorMessage(error);
          set({ error: errorMessage, isLoadingAccounts: false }, false, 'fetchAccounts/error');
        }
      },

      fetchCategories: async () => {
        set({ isLoadingCategories: true, error: null }, false, 'fetchCategories/start');

        try {
          const categories = await personalApi.categories.list();
          set({ categories, isLoadingCategories: false }, false, 'fetchCategories/success');
        } catch (error) {
          console.error('[Personal] Fetch categories failed, falling back to local storage:', error);
          // Try reading from AsyncStorage as a frontend-only fallback
          try {
            const raw = await AsyncStorage.getItem(CATEGORIES_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            // parsed items should be { id, name, color, type?, iconName?, parentId? }
            const mapped = (parsed || []).map((p: any) => ({
              id: p.id,
              name: p.name,
              color: p.color || '#2563eb',
              icon: undefined,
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

      // Frontend-only: load categories from AsyncStorage (used by Settings and Create Transaction)
      fetchCategoriesFromStorage: async () => {
        set({ isLoadingCategories: true, error: null }, false, 'fetchCategoriesFromStorage/start');
        try {
          // Seed defaults on first launch
          await localCategoryService.seedDefaultsIfNeeded();

          const local = await localCategoryService.fetchAll();
          const mapped = (local || []).map((p: any) => ({
            id: p.id,
            name: p.name,
            color: p.color || '#2563eb',
            icon: undefined,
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
          icon: undefined,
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
          set(
            (state) => ({ categories: [newCategory, ...state.categories] }),
            false,
            'createCategory/success'
          );
          // Re-fetch the categories list from the server.
          await get().fetchCategories();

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

          // Re-fetch the categories list to converge with server truth.
          await get().fetchCategories();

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
          // Success - category already removed. Re-fetch the list.
          await get().fetchCategories();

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
        set({ isLoading: true, error: null }, false, 'fetchAll/start');

        try {
          const [transactions, accounts, categories] = await Promise.all([
            personalApi.transactions.list(),
            personalApi.accounts.list(),
            personalApi.categories.list(),
          ]);

          accountsLoadedFromServer = true;
          set(
            { transactions, accounts, categories, isLoading: false },
            false,
            'fetchAll/success'
          );
        } catch (error) {
          console.error('[Personal] Fetch all failed:', error);
          const errorMessage = getErrorMessage(error);
          set({ error: errorMessage, isLoading: false }, false, 'fetchAll/error');
        }
      },

      // ==========================================
      // CRUD Actions with Optimistic Updates
      // ==========================================

      createTransaction: async (data: CreateTransactionInput, options?: { refetch?: boolean }) => {
        const { transactions, accounts } = get();

        // Optimistic update - create temporary transaction. The random suffix
        // keeps ids unique when two legs of a transfer are created together.
        const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const optimisticTransaction: Transaction = {
          id: tempId,
          type: data.type,
          amount: data.amount,
          category: data.category,
          description: data.description || '',
          date: data.date,
          accountId: data.accountId,
          account: accounts.find((a) => a.id === data.accountId)?.name ?? '',
          ...(data.type === 'transfer' && {
            transferDirection: data.transferDirection,
            transferId: data.transferId,
          }),
        };

        // Add to beginning of array (newest first)
        set(
          { transactions: [optimisticTransaction, ...transactions] },
          false,
          'createTransaction/optimistic'
        );

        try {
          const newTransaction = await personalApi.transactions.create(data);

          // Replace temp with real transaction
          set(
            (state) => ({
              transactions: state.transactions.map((t) =>
                t.id === tempId ? newTransaction : t
              ),
            }),
            false,
            'createTransaction/success'
          );

          // The server is the single source of truth — re-fetch the
          // full list instead of assuming the returned row is the whole list.
          if (options?.refetch !== false) {
            await get().fetchTransactions();
          }

          return newTransaction;
        } catch (error) {
          console.error('[Personal] Create transaction failed:', error);

          // Rollback - remove optimistic transaction
          set(
            (state) => ({
              transactions: state.transactions.filter((t) => t.id !== tempId),
              error: getErrorMessage(error),
            }),
            false,
            'createTransaction/rollback'
          );

          throw error;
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
        };

        set(
          (state) => ({
            transactions: state.transactions.map((t) =>
              t.id === id ? updatedTransaction : t
            ),
          }),
          false,
          'updateTransaction/optimistic'
        );

        try {
          const result = await personalApi.transactions.update(id, data);

          // Update with server response
          set(
            (state) => ({
              transactions: state.transactions.map((t) =>
                t.id === id ? result : t
              ),
            }),
            false,
            'updateTransaction/success'
          );

          // Re-fetch the full list to converge with server truth.
          await get().fetchTransactions();

          
          return result;
        } catch (error) {
          console.error('[Personal] Update transaction failed:', error);

          // Rollback to previous state
          set(
            (state) => ({
              transactions: state.transactions.map((t) =>
                t.id === id ? previousTransaction : t
              ),
              error: getErrorMessage(error),
            }),
            false,
            'updateTransaction/rollback'
          );

          throw error;
        }
      },

      deleteTransaction: async (id: string) => {
        const { transactions } = get();

        // Store previous state for rollback
        const previousTransaction = transactions.find((t) => t.id === id);

        // Optimistic delete - remove immediately
        set(
          (state) => ({
            transactions: state.transactions.filter((t) => t.id !== id),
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

          // Success - transaction already removed optimistically. Re-fetch
          // the full list (server may have cascaded dependent rows).
          await get().fetchTransactions();

        } catch (error) {
          console.error('[Personal] Delete transaction failed:', error);

          // Rollback - restore transaction
          if (previousTransaction) {
            set(
              (state) => ({
                transactions: [...state.transactions, previousTransaction].sort(
                  (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
                ),
                error: getErrorMessage(error),
              }),
              false,
              'deleteTransaction/rollback'
            );
          }

          throw error;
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
          set(
            (state) => ({
              accounts: state.accounts.map((a) => (a.id === tempId ? newAccount : a)),
            }),
            false,
            'createAccount/success'
          );
          // Re-fetch the accounts list from the server.
          await get().fetchAccounts();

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
        const { accounts } = get();

        // Store previous state for rollback (position matters for UX)
        const previousIndex = accounts.findIndex((a) => a.id === id);
        if (previousIndex === -1) {
          throw new Error(`Account ${id} not found`);
        }
        const previousAccount = accounts[previousIndex];

        // Optimistic delete - remove immediately
        set(
          (state) => ({ accounts: state.accounts.filter((a) => a.id !== id) }),
          false,
          'deleteAccount/optimistic'
        );

        try {
          await personalApi.accounts.remove(id);
          // Success - account already removed. Re-fetch the list.
          await get().fetchAccounts();

        } catch (error) {
          console.error('[Personal] Delete account failed:', error);

          // Rollback - restore account at its original position
          set(
            (state) => {
              const next = [...state.accounts];
              next.splice(Math.min(previousIndex, next.length), 0, previousAccount);
              return { accounts: next, error: getErrorMessage(error) };
            },
            false,
            'deleteAccount/rollback'
          );

          throw error;
        }
      },

      // ==========================================
      // Filter Actions
      // ==========================================

      setSelectedMonth: (month: string) => {
        set({ selectedMonth: month }, false, 'setSelectedMonth');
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
        accountsLoadedFromServer = false;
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
// Accounts cache wiring
// ==========================================

let accountsCacheWrite: Promise<void> = Promise.resolve();

/**
 * Mirror the current accounts list to AsyncStorage. Writes are serialized and
 * always persist the LATEST store value, so out-of-order async writes can't
 * leave a stale list behind. Pending (unconfirmed) rows are never cached.
 */
function scheduleAccountsCacheWrite(): void {
  accountsCacheWrite = accountsCacheWrite.then(async () => {
    try {
      const userId = await currentUserId();
      if (!userId) {
        await AsyncStorage.removeItem(ACCOUNTS_CACHE_KEY);
        return;
      }
      const accounts = usePersonalStore
        .getState()
        .accounts.filter((a) => !isPendingAccount(a));
      await AsyncStorage.setItem(ACCOUNTS_CACHE_KEY, JSON.stringify({ userId, accounts }));
    } catch (error) {
      console.warn('[Personal] Accounts cache write failed:', error);
    }
  });
}

/** Resolves once every queued accounts-cache write has landed (tests). */
export function flushAccountsCache(): Promise<void> {
  return accountsCacheWrite;
}

/**
 * Restore the last known accounts list for the signed-in user so a cold start
 * renders Settings → Accounts (and pickers) immediately. No-op when the store
 * already has accounts or the server has already answered this session.
 */
export async function hydrateAccountsFromCache(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNTS_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { userId?: unknown; accounts?: unknown };
    if (!Array.isArray(parsed.accounts)) return;
    const userId = await currentUserId();
    if (!userId || parsed.userId !== userId) return;
    if (accountsLoadedFromServer || usePersonalStore.getState().accounts.length > 0) return;
    usePersonalStore.setState({ accounts: parsed.accounts as Account[] }, false, 'accounts/hydrateCache');
  } catch (error) {
    console.warn('[Personal] Accounts cache read failed:', error);
  }
}

usePersonalStore.subscribe((state, prev) => {
  if (state.accounts !== prev.accounts) scheduleAccountsCacheWrite();
});
void hydrateAccountsFromCache();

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
        const date = new Date(t.date);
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
    const date = new Date(t.date);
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
        const date = new Date(t.date);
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
          const date = new Date(t.date);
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
 * ordered by amount descending. Replaces the static `categorySpending`
 * constant that used to live in the deprecated mock data barrel.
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
      const date = new Date(t.date);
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
 * account's current balance (opening balance + Σ income − Σ expense) without
 * calling `useComputedBalance` in a loop.
 *
 * @returns Accounts paired with their recomputed balances
 */
export function useAccountsWithBalances(): Array<{ account: Account; balance: number }> {
  const accounts = usePersonalStore((state) => state.accounts);
  const transactions = usePersonalStore((state) => state.transactions);

  return useMemo(
    () =>
      // Inactive accounts are hidden from balances (Settings still lists them).
      accounts
        .filter((account) => account.isActive !== false)
        .map((account) => ({
          account,
          balance: computeAccountBalance(account, transactions),
        })),
    [accounts, transactions]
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
    const date = new Date(t.date);
    return date >= monthStart && date <= monthEnd;
  });
}

/**
 * Compute the live balance for an account from the transaction store.
 *
 * Returns a primitive number so it is safe without a shallow-equality hook:
 * the recomputed balance only changes when transactions or the account's
 * opening balance change. Falls back to the stored `balance` when the
 * account is not found.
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
    return account ? computeAccountBalance(account, state.transactions) : 0;
  });
}
