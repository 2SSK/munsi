/**
 * People Zustand Store
 * 
 * Centralized state management for people management features.
 * Implements optimistic updates for CRUD operations with rollback on failure.
 * 
 * @module features/people/stores
 * 
 * @example
 * ```typescript
 * // In a component
 * const { people, fetchPeople, createPerson } = usePeopleStore();
 * 
 * // Using selectors for derived data
 * const person = useSelectedPerson();
 * const stats = usePersonStats();
 * ```
 */

import { localDateKey, toOccurredAt } from '@/shared/utils/occurredAt';
import { create } from 'zustand';
import i18n from '@/i18n';
import { devtools } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import type { Person, PersonTransaction } from '@/types';
import type {
  CreatePersonInput,
  UpdatePersonInput,
  CreatePersonTransactionInput,
  UpdatePersonTransactionInput,
  PersonFilters,
  PersonStats,
  PeopleByType,
  InterestSummary,

} from '../types';
import { peopleApi } from '../api/peopleApi';
import {
  groupPeopleByType,
  calculatePersonStats,
  filterPeople,
  filterPeopleByType,
  sortPeople,
  personTransactionDelta,
  computeNetBalance,
  computeNetByPerson,
} from '../utils';
import { createInflight } from '@/shared/utils/inflight';
import { createPersistedCache } from '@/shared/utils/persistedCache';

// ==========================================
// Types
// ==========================================

/**
 * People store state interface
 */
export interface PeopleState {
  // Data
  people: Person[];
  selectedPersonId: string | null;
  personTransactions: Record<string, PersonTransaction[]>;
  /**
   * Net balance per person id (positive = they owe you), netted client-side
   * from every ledger row. The People list reads this instead of
   * person.balance, which the live DB trigger leaves stale until migration
   * 014. A missing entry means no ledger rows (settled).
   */
  netByPerson: Record<string, number>;
  /**
   * Most recently opened people (newest first, capped). Their ledgers are
   * kept in the persisted cache so reopening them is instant.
   */
  recentPersonIds: string[];

  // Loading states — true only when there is nothing cached to show
  isLoading: boolean;
  isLoadingPeople: boolean;
  isLoadingTransactions: boolean;
  error: string | null;

  // Actions - Data Fetching
  fetchPeople: (filters?: PersonFilters) => Promise<void>;
  fetchPerson: (id: string) => Promise<Person | null>;
  fetchTransactions: (personId: string) => Promise<void>;

  // Actions - CRUD
  createPerson: (data: CreatePersonInput) => Promise<Person>;
  updatePerson: (id: string, data: UpdatePersonInput) => Promise<Person>;
  deletePerson: (id: string) => Promise<void>;

  // Actions - Interest (ByajKhata pattern)
  recomputeInterest: (personId: string) => Promise<PersonTransaction>;

  // Actions - Person Transaction
  createPersonTransaction: (
    data: CreatePersonTransactionInput
  ) => Promise<PersonTransaction>;
  updatePersonTransaction: (
    personId: string,
    transactionId: string,
    data: UpdatePersonTransactionInput
  ) => Promise<PersonTransaction>;
  deletePersonTransaction: (
    personId: string,
    transactionId: string
  ) => Promise<void>;

  // Actions - Selection
  setSelectedPerson: (id: string | null) => void;

  // Actions - State Management
  reset: () => void;
  setError: (error: string | null) => void;
}

/**
 * Initial state for the store
 */
const initialState = {
  people: [],
  selectedPersonId: null,
  personTransactions: {} as Record<string, PersonTransaction[]>,
  netByPerson: {} as Record<string, number>,
  recentPersonIds: [] as string[],
  isLoading: false,
  isLoadingPeople: false,
  isLoadingTransactions: false,
  error: null,
};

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

/**
 * Round money to 2 decimal places to avoid floating-point drift
 */
function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Current balance (positive = they owe you) for a person. Prefers the loaded
 * ledger over `person.balance`: the ledger reflects optimistic writes at once,
 * and does not depend on the DB trigger having kept people.balance in sync.
 */
function currentBalance(
  person: Person,
  ledger: PersonTransaction[] | undefined
): number {
  return ledger ? computeNetBalance(ledger) : person.balance;
}


/** netByPerson with `delta` added to one person's entry. */
function shiftNet(
  net: Record<string, number>,
  personId: string,
  delta: number
): Record<string, number> {
  return { ...net, [personId]: 0 + roundMoney((net[personId] ?? 0) + delta) };
}

/** De-duplicates concurrent fetches (preload + tab mount + focus). */
const inflight = createInflight();

/** Bumped by reset(): responses from a previous session are dropped. */
let sessionEpoch = 0;

/** How many recently opened ledgers the cache keeps. */
export const RECENT_PEOPLE_LIMIT = 10;

/** `ids` with `id` moved to the front, capped. */
function bumpRecent(ids: string[], id: string): string[] {
  return [id, ...ids.filter((x) => x !== id)].slice(0, RECENT_PEOPLE_LIMIT);
}

/**
 * An expected, user-facing reason an interest accrual can't happen (no
 * rate, nothing owed, already added this month) — not a failure.
 */
export class InterestNotice extends Error {
  readonly name = 'InterestNotice';
}

/** Error the API raises when the row breaks a unique key (ServiceError CONFLICT / raw 23505). */
function isDuplicateError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const code = (error as { code?: unknown }).code;
  return code === 'CONFLICT' || code === '23505';
}

/**
 * Post one interest accrual for `personId` for the current local month.
 * People_transactions has a unique (person_id, interest_month) key for
 * interest rows (020), so a second accrual in the same month is rejected
 * server-side; that surfaces as a friendly "already accrued" error.
 */
async function accrueInterest(
  get: () => PeopleState,
  set: (partial: (state: PeopleState) => Partial<PeopleState>, replace: false, action: string) => void,
  personId: string
): Promise<PersonTransaction> {
  const { people, personTransactions } = get();
  const ledgerWasLoaded = personId in personTransactions;
  const person = people.find((p) => p.id === personId);
  if (!person) {
    throw new Error(`Person ${personId} not found`);
  }
  if (!person.interestRate || person.interestRate <= 0) {
    throw new InterestNotice(i18n.t('people.errors.interestRateMissing'));
  }
  const balance = currentBalance(person, personTransactions[personId]);
  if (balance === 0) {
    throw new InterestNotice(i18n.t('people.errors.nothingToAccrue'));
  }

  // Interest grows whichever side holds the debt:
  // balance > 0 → they owe you → debit entry (they owe you more)
  // balance < 0 → you owe them → credit entry (you owe them more)
  const type = balance > 0 ? 'debit' : 'credit';
  const amount = roundMoney(
    (Math.abs(balance) * person.interestRate) / 100
  );

  const now = new Date();
  const monthLabel = now.toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  // The user's month, not UTC's: 00:30 IST on the 1st is still the previous
  // month in UTC.
  const interestMonth = localDateKey(now.toISOString()).slice(0, 7);

  let transaction: PersonTransaction;
  try {
    transaction = await peopleApi.createTransaction({
      personId,
      description: `Interest accrued - ${monthLabel}`,
      amount,
      type,
      date: now.toISOString(),
      category: 'interest',
      interestMonth,
    });
  } catch (error) {
    if (isDuplicateError(error)) {
      throw new InterestNotice(i18n.t('people.errors.interestAlreadyAccrued', { month: monthLabel }));
    }
    throw error;
  }

  // Sync local state (person balance + cached ledger)
  set(
    (state) => ({
      personTransactions: {
        ...state.personTransactions,
        [personId]: [
          transaction,
          ...(state.personTransactions[personId] || []),
        ],
      },
      people: state.people.map((p) =>
        p.id === personId
          ? {
              ...p,
              balance: roundMoney(
                balance + personTransactionDelta({ type, amount })
              ),
              transactionCount: p.transactionCount + 1,
            }
          : p
      ),
      netByPerson: {
        ...state.netByPerson,
        [personId]: 0 + roundMoney(balance + personTransactionDelta({ type, amount })),
      },
    }),
    false,
    'recomputeInterest/success'
  );

  // The ledger now holds the server row — derive balance/net from it.
  await convergeAfterWrite(get, set, personId, ledgerWasLoaded);

  return transaction;
}

/**
 * After a ledger write the server row is already in the ledger, which is the
 * person's complete history — so the person's balance, count and net follow
 * from it locally (the same arithmetic as the sync_person_balance trigger and
 * person_net_balances()). Replaces the old ledger + person + people-list
 * refetch (5 sequential requests per write). Falls back to refetching when the
 * ledger wasn't fully loaded BEFORE the write (an optimistic insert into an
 * unloaded ledger is not the person's history).
 */
async function convergeAfterWrite(
  get: () => PeopleState,
  set: (partial: (state: PeopleState) => Partial<PeopleState>, replace: false, action: string) => void,
  personId: string,
  ledgerWasLoaded: boolean
): Promise<void> {
  const ledger = get().personTransactions[personId];
  if (!ledger || !ledgerWasLoaded) {
    await get().fetchTransactions(personId);
    await get().fetchPerson(personId);
    return;
  }
  const net = computeNetBalance(ledger);
  set(
    (state) => ({
      people: state.people.map((p) =>
        p.id === personId ? { ...p, balance: net, transactionCount: ledger.length } : p
      ),
      netByPerson: { ...state.netByPerson, [personId]: net },
    }),
    false,
    'ledger/converge'
  );
}

// ==========================================
// Store Creation
// ==========================================

export const usePeopleStore = create<PeopleState>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // ==========================================
      // Data Fetching Actions
      // ==========================================

      fetchPeople: async (filters?: PersonFilters) => {
        const epoch = sessionEpoch;
        set({ isLoadingPeople: get().people.length === 0, error: null }, false, 'fetchPeople/start');

        try {
          // Filters pass through to the api layer, applied server-side
          // (type/search as params to list()). The net per person is one
          // aggregate query (person_net_balances); its failure must not hide
          // the list, so it is caught on its own.
          const key = filters ? `people:${JSON.stringify(filters)}` : 'people';
          const [people, netByPerson] = await Promise.all([
            inflight.run(key, () => peopleApi.list(filters)),
            inflight.run('net', () => peopleApi.netByPerson()).catch((netError: unknown) => {
              console.error('[People] Fetch net balances failed:', netError);
              return null;
            }),
          ]);
          if (epoch !== sessionEpoch) return;
          set(
            (state) => ({
              // Optimistic rows the server can't know about yet stay listed.
              people: [...people, ...state.people.filter((p) => p.id.startsWith('temp_'))],
              ...(netByPerson ? { netByPerson } : {}),
              isLoadingPeople: false,
            }),
            false,
            'fetchPeople/success'
          );
        } catch (error) {
          if (epoch !== sessionEpoch) return;
          console.error('[People] Fetch people failed:', error);
          const errorMessage = getErrorMessage(error);
          set(
            { error: errorMessage, isLoadingPeople: false },
            false,
            'fetchPeople/error'
          );
        }
      },

      fetchPerson: async (id: string) => {
        const epoch = sessionEpoch;
        set({ error: null }, false, 'fetchPerson/start');

        try {
          // The person row only: the ledger is fetched by fetchTransactions.
          const person = await inflight.run(`person:${id}`, () => peopleApi.getPerson(id));
          if (epoch !== sessionEpoch) return null;
          if (person) {
            // Update or add person to list
            set(
              (state) => ({
                people: state.people.some((p) => p.id === id)
                  ? state.people.map((p) => (p.id === id ? person : p))
                  : [...state.people, person],
              }),
              false,
              'fetchPerson/success'
            );

            return person;
          }
          return null;
        } catch (error) {
          if (epoch !== sessionEpoch) return null;
          console.error('[People] Fetch person failed:', error);
          const errorMessage = getErrorMessage(error);
          set({ error: errorMessage }, false, 'fetchPerson/error');
          return null;
        }
      },

      fetchTransactions: async (personId: string) => {
        const epoch = sessionEpoch;
        set(
          (state) => ({
            isLoadingTransactions: !state.personTransactions[personId],
            error: null,
            recentPersonIds: bumpRecent(state.recentPersonIds, personId),
          }),
          false,
          'fetchTransactions/start'
        );

        try {
          const transactions = await inflight.run(`ledger:${personId}`, () =>
            peopleApi.getTransactions(personId)
          );
          if (epoch !== sessionEpoch) return;
          set(
            (state) => ({
              personTransactions: {
                ...state.personTransactions,
                [personId]: [
                  // Optimistic entries the response predates stay visible.
                  ...(state.personTransactions[personId] ?? []).filter((t) => t.id.startsWith('temp_')),
                  ...transactions,
                ],
              },
              // A freshly loaded ledger is the most precise net for this person.
              netByPerson: {
                ...state.netByPerson,
                [personId]: computeNetBalance(transactions),
              },
              isLoadingTransactions: false,
            }),
            false,
            'fetchTransactions/success'
          );
        } catch (error) {
          if (epoch !== sessionEpoch) return;
          console.error('[People] Fetch transactions failed:', error);
          const errorMessage = getErrorMessage(error);
          set(
            { error: errorMessage, isLoadingTransactions: false },
            false,
            'fetchTransactions/error'
          );
        }
      },

      // ==========================================
      // CRUD Actions with Optimistic Updates
      // ==========================================

      createPerson: async (data: CreatePersonInput) => {
        const { people } = get();

        // Optimistic update - create temporary person
        const tempId = `temp_${Date.now()}`;
        const optimisticPerson: Person = {
          id: tempId,
          name: data.name,
          note: data.note,
          phone: data.phone,
          balance: 0,
          transactionCount: 0,
        };

        // Add to array
        set(
          { people: [...people, optimisticPerson] },
          false,
          'createPerson/optimistic'
        );

        try {
          const newPerson = await peopleApi.create(data);

          // Replace temp with real person
          set(
            (state) => ({
              people: state.people.map((p) =>
                p.id === tempId ? newPerson : p
              ),
            }),
            false,
            'createPerson/success'
          );

          // The insert returns the server row — no people-list refetch.
          return newPerson;
        } catch (error) {
          console.error('[People] Create person failed:', error);

          // Rollback - remove optimistic person
          set(
            (state) => ({
              people: state.people.filter((p) => p.id !== tempId),
              error: getErrorMessage(error),
            }),
            false,
            'createPerson/rollback'
          );

          throw error;
        }
      },

      updatePerson: async (id: string, data: UpdatePersonInput) => {
        const { people } = get();

        // Store previous state for rollback
        const previousPerson = people.find((p) => p.id === id);
        if (!previousPerson) {
          throw new Error(`Person ${id} not found`);
        }

        // Optimistic update
        // (null in the input means "clear"; Person models that as absent)
        const updatedPerson: Person = {
          ...previousPerson,
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.note !== undefined ? { note: data.note ?? undefined } : {}),
          ...(data.interestRate !== undefined
            ? { interestRate: data.interestRate ?? undefined }
            : {}),
          ...(data.phone !== undefined ? { phone: data.phone ?? undefined } : {}),
        };

        set(
          (state) => ({
            people: state.people.map((p) => (p.id === id ? updatedPerson : p)),
          }),
          false,
          'updatePerson/optimistic'
        );

        try {
          const saved = await peopleApi.update(id, data);

          // Update with server response
          set(
            (state) => ({
              people: state.people.map((p) => (p.id === id ? saved : p)),
            }),
            false,
            'updatePerson/success'
          );

          // The update returns the server row — no people-list refetch.
          return saved;
        } catch (error) {
          console.error('[People] Update person failed:', error);

          // Rollback to previous state
          set(
            (state) => ({
              people: state.people.map((p) =>
                p.id === id ? previousPerson : p
              ),
              error: getErrorMessage(error),
            }),
            false,
            'updatePerson/rollback'
          );

          throw error;
        }
      },

      deletePerson: async (id: string) => {
        const { people, personTransactions, netByPerson } = get();

        // Store previous state for rollback
        const previousPerson = people.find((p) => p.id === id);
        const previousTransactions = personTransactions[id];

        // Optimistic delete - remove immediately
        set(
          (state) => ({
            people: state.people.filter((p) => p.id !== id),
            selectedPersonId:
              state.selectedPersonId === id ? null : state.selectedPersonId,
            recentPersonIds: state.recentPersonIds.filter((pid) => pid !== id),
            personTransactions: Object.fromEntries(
              Object.entries(state.personTransactions).filter(
                ([pid]) => pid !== id
              )
            ),
            netByPerson: Object.fromEntries(
              Object.entries(state.netByPerson).filter(([pid]) => pid !== id)
            ),
          }),
          false,
          'deletePerson/optimistic'
        );

        try {
          await peopleApi.delete(id);
          // Success - the person, their ledger and net are already removed
          // locally (the DB cascades the same rows); no list refetch.

        } catch (error) {
          console.error('[People] Delete person failed:', error);

          // Rollback - restore person
          if (previousPerson) {
            set(
              (state) => ({
                people: [...state.people, previousPerson],
                personTransactions: previousTransactions
                  ? { ...state.personTransactions, [id]: previousTransactions }
                  : state.personTransactions,
                netByPerson:
                  id in netByPerson
                    ? { ...state.netByPerson, [id]: netByPerson[id] }
                    : state.netByPerson,
                error: getErrorMessage(error),
              }),
              false,
              'deletePerson/rollback'
            );
          }

          throw error;
        }
      },

      // ==========================================
      // Interest Actions (ByajKhata)
      // ==========================================

      // A double tap while the first accrual is in flight shares its promise;
      // the server's (person_id, interest_month) unique index (020) catches
      // anything else (another device, a later tap in the same month).
      recomputeInterest: (personId: string) =>
        inflight.run(`interest:${personId}`, () => accrueInterest(get, set, personId)),

      // ==========================================
      // Person Transaction Actions
      // ==========================================

      createPersonTransaction: async (
        data: CreatePersonTransactionInput
      ) => {
        const { people, personTransactions, netByPerson } = get();
        const ledgerWasLoaded = data.personId in personTransactions;

        // Optimistic entry (temp id until the API confirms)
        const tempId = `temp_ptxn_${Date.now()}`;
        const optimisticTxn: PersonTransaction = {
          id: tempId,
          personId: data.personId,
          description: data.description,
          amount: data.amount,
          type: data.type,
          date: localDateKey(data.date),
          occurredAt: toOccurredAt(data.date),
          category: data.category,
        };

        set(
          (state) => ({
            personTransactions: {
              ...state.personTransactions,
              [data.personId]: [
                optimisticTxn,
                ...(state.personTransactions[data.personId] || []),
              ],
            },
            people: state.people.map((p) =>
              p.id === data.personId
                ? {
                    ...p,
                    balance: roundMoney(
                      p.balance + personTransactionDelta(data)
                    ),
                    transactionCount: p.transactionCount + 1,
                  }
                : p
            ),
            netByPerson: shiftNet(
              state.netByPerson,
              data.personId,
              personTransactionDelta(data)
            ),
          }),
          false,
          'createPersonTransaction/optimistic'
        );

        try {
          const txn = await peopleApi.createTransaction(data);

          // Replace temp with real txn
          set(
            (state) => ({
              personTransactions: {
                ...state.personTransactions,
                [data.personId]: (
                  state.personTransactions[data.personId] || []
                ).map((t) => (t.id === tempId ? txn : t)),
              },
            }),
            false,
            'createPersonTransaction/success'
          );

          // The ledger now holds the server row — derive balance/net from it.
          await convergeAfterWrite(get, set, data.personId, ledgerWasLoaded);

          return txn;
        } catch (error) {
          console.error('[People] Create transaction failed:', error);

          // Rollback to captured pre-action state
          set(
            {
              personTransactions,
              people,
              netByPerson,
              error: getErrorMessage(error),
            } as Partial<PeopleState>,
            false,
            'createPersonTransaction/rollback'
          );

          throw error;
        }
      },

      updatePersonTransaction: async (
        personId: string,
        transactionId: string,
        data: UpdatePersonTransactionInput
      ) => {
        const { people, personTransactions, netByPerson } = get();
        const previous = (personTransactions[personId] || []).find(
          (t) => t.id === transactionId
        );
        if (!previous) {
          throw new Error(`Transaction ${transactionId} not found`);
        }

        // Only defined fields patch the entry (undefined = unchanged).
        const patched: PersonTransaction = {
          ...previous,
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.amount !== undefined ? { amount: data.amount } : {}),
          ...(data.type !== undefined ? { type: data.type } : {}),
          ...(data.date !== undefined
            ? { date: localDateKey(data.date), occurredAt: toOccurredAt(data.date) }
            : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
        };
        const balanceShift =
          personTransactionDelta(patched) - personTransactionDelta(previous);

        set(
          (state) => ({
            personTransactions: {
              ...state.personTransactions,
              [personId]: (state.personTransactions[personId] || []).map((t) =>
                t.id === transactionId ? patched : t
              ),
            },
            people: state.people.map((p) =>
              p.id === personId
                ? { ...p, balance: roundMoney(p.balance + balanceShift) }
                : p
            ),
            netByPerson: shiftNet(state.netByPerson, personId, balanceShift),
          }),
          false,
          'updatePersonTransaction/optimistic'
        );

        try {
          const txn = await peopleApi.updateTransaction(transactionId, data);

          set(
            (state) => ({
              personTransactions: {
                ...state.personTransactions,
                [personId]: (state.personTransactions[personId] || []).map(
                  (t) => (t.id === transactionId ? txn : t)
                ),
              },
            }),
            false,
            'updatePersonTransaction/success'
          );

          // The ledger now holds the server row — derive balance/net from it.
          // (An update needs the row in the ledger, so the ledger is loaded.)
          await convergeAfterWrite(get, set, personId, true);

          return txn;
        } catch (error) {
          console.error('[People] Update transaction failed:', error);

          set(
            {
              personTransactions,
              people,
              netByPerson,
              error: getErrorMessage(error),
            } as Partial<PeopleState>,
            false,
            'updatePersonTransaction/rollback'
          );

          throw error;
        }
      },

      deletePersonTransaction: async (
        personId: string,
        transactionId: string
      ) => {
        const { people, personTransactions, netByPerson } = get();
        const previous = (personTransactions[personId] || []).find(
          (t) => t.id === transactionId
        );

        set(
          (state) => ({
            personTransactions: {
              ...state.personTransactions,
              [personId]: (state.personTransactions[personId] || []).filter(
                (t) => t.id !== transactionId
              ),
            },
            people: previous
              ? state.people.map((p) =>
                  p.id === personId
                    ? {
                        ...p,
                        balance: roundMoney(
                          p.balance - personTransactionDelta(previous)
                        ),
                        transactionCount: Math.max(0, p.transactionCount - 1),
                      }
                    : p
                )
              : state.people,
            netByPerson: previous
              ? shiftNet(
                  state.netByPerson,
                  personId,
                  -personTransactionDelta(previous)
                )
              : state.netByPerson,
          }),
          false,
          'deletePersonTransaction/optimistic'
        );

        try {
          await peopleApi.deleteTransaction(transactionId);

          // The ledger already dropped the row — derive balance/net from it.
          await convergeAfterWrite(get, set, personId, previous !== undefined);
        } catch (error) {
          console.error('[People] Delete transaction failed:', error);

          set(
            {
              personTransactions,
              people,
              netByPerson,
              error: getErrorMessage(error),
            } as Partial<PeopleState>,
            false,
            'deletePersonTransaction/rollback'
          );

          throw error;
        }
      },

      // ==========================================
      // Selection Actions
      // ==========================================

      setSelectedPerson: (id: string | null) => {
        set({ selectedPersonId: id }, false, 'setSelectedPerson');
      },

      // ==========================================
      // State Management Actions
      // ==========================================

      reset: () => {
        sessionEpoch += 1;
        inflight.clear();
        set(initialState, false, 'reset');
      },

      setError: (error: string | null) => {
        set({ error }, false, 'setError');
      },
    }),
    { name: 'PeopleStore' }
  )
);

// ==========================================
// Persisted cache (stale-while-revalidate)
// ==========================================

/** Data that survives a restart: the list, nets and recently opened ledgers. */
export interface PeopleCacheData {
  people: Person[];
  netByPerson: Record<string, number>;
  personTransactions: Record<string, PersonTransaction[]>;
  recentPersonIds: string[];
}

export const peopleCache = createPersistedCache<PeopleCacheData>({ name: 'people', version: 1 });

const isTemp = (row: { id: string }) => row.id.startsWith('temp_');

export function selectPeopleCache(state: PeopleState): PeopleCacheData {
  const personTransactions: Record<string, PersonTransaction[]> = {};
  for (const id of state.recentPersonIds) {
    const ledger = state.personTransactions[id];
    if (ledger) personTransactions[id] = ledger.filter((t) => !isTemp(t));
  }
  return {
    people: state.people.filter((p) => !isTemp(p)),
    netByPerson: state.netByPerson,
    personTransactions,
    recentPersonIds: state.recentPersonIds,
  };
}

export function applyPeopleCache(data: PeopleCacheData): Partial<PeopleState> {
  return {
    people: data.people ?? [],
    netByPerson: data.netByPerson ?? {},
    personTransactions: data.personTransactions ?? {},
    recentPersonIds: data.recentPersonIds ?? [],
  };
}

export function watchPeopleCache(state: PeopleState): unknown[] {
  return [state.people, state.netByPerson, state.personTransactions, state.recentPersonIds];
}

// ==========================================
// Selector Hooks
// ==========================================

/**
 * Get the currently selected person
 *
 * @returns Selected person or null
 */
export function useSelectedPerson(): Person | null {
  return usePeopleStore(
    useShallow((state) => {
      const { people, selectedPersonId } = state;
      if (!selectedPersonId) return null;
      return people.find((p) => p.id === selectedPersonId) || null;
    })
  );
}

/**
 * Get statistics for the selected person
 *
 * @returns Person stats
 */
export function usePersonStats(): PersonStats {
  return usePeopleStore(
    useShallow((state) => {
      const { selectedPersonId, personTransactions } = state;

      if (!selectedPersonId) {
        return {
          balance: 0,
          totalCredited: 0,
          totalDebited: 0,
          transactionCount: 0,
          lastActivity: null,
        };
      }

      const transactions = personTransactions[selectedPersonId] || [];
      return calculatePersonStats(transactions);
    })
  );
}

/**
 * Get transactions for the selected person
 *
 * @returns Person transactions
 */
export function useSelectedPersonTransactions(): PersonTransaction[] {
  return usePeopleStore(
    useShallow((state) => {
      const { selectedPersonId, personTransactions } = state;
      if (!selectedPersonId) return [];
      return personTransactions[selectedPersonId] || [];
    })
  );
}

/**
 * Get people grouped by type (creditor, debtor, settled)
 *
 * @returns Grouped people
 */
export function usePeopleByType(): PeopleByType {
  return usePeopleStore(
    useShallow((state) => {
      return groupPeopleByType(state.people);
    })
  );
}

/**
 * Get filtered and sorted people
 *
 * @param filters - Filter options
 * @param sortBy - Sort criteria
 * @returns Filtered and sorted people
 */
export function useFilteredPeople(
  filters?: { type?: 'creditor' | 'debtor' | 'settled'; query?: string },
  sortBy: 'name' | 'balance' | 'transactionCount' = 'name'
): Person[] {
  return usePeopleStore(
    useShallow((state) => {
      let result = state.people;

      // Apply type filter
      if (filters?.type) {
        result = filterPeopleByType(result, filters.type);
      }

      // Apply search filter
      if (filters?.query) {
        result = filterPeople(result, filters.query);
      }

      // Apply sorting
      result = sortPeople(result, sortBy);

      return result;
    })
  );
}

/**
 * Get total balance across all people
 *
 * @returns Total balance
 */
export function useTotalBalance(): number {
  return usePeopleStore(
    useShallow((state) => {
      return state.people.reduce((sum, p) => sum + p.balance, 0);
    })
  );
}

/**
 * Interest breakdown for a person (ByajKhata pattern)
 *
 * @param personId - Person ID
 * @returns Interest rate plus net interest accrued from interest-category entries
 */
export function useInterestSummary(personId: string): InterestSummary {
  return usePeopleStore(
    useShallow((state) => {
      const person = state.people.find((p) => p.id === personId);
      const transactions = state.personTransactions[personId] || [];

      const rate = person?.interestRate ?? null;

      // Net directional value of interest entries (positive = in your
      // favour, i.e. interest they owe you)
      let net = 0;
      for (const t of transactions) {
        if (t.category === 'interest') {
          net += personTransactionDelta(t);
        }
      }

      return {
        rate,
        accrued: roundMoney(net),
        net: roundMoney(net),
      };
    })
  );
}

/**
 * Get loading state combined
 */
export function useIsLoading(): boolean {
  return usePeopleStore(
    (state) =>
      state.isLoading ||
      state.isLoadingPeople ||
      state.isLoadingTransactions
  );
}
