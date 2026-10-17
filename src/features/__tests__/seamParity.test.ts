/**
 * Store ⇄ api-layer seam parity (Phase 3.2)
 *
 * ROADMAP 3.2 requires that the store-side lever and the api layer's
 * `USE_MOCK_MODE` const "stay in sync". Nothing enforces that today: a
 * contributor can hardcode `const USE_MOCK_MODE = false` in one
 * `features/{feature}/api/*.ts` file (the documented staged-rollout procedure)
 * and every existing test still passes while the app silently runs real data
 * behind optimistic, mock-shaped store semantics.
 *
 * This suite closes that hole. It drives the *real* env flag
 * (`EXPO_PUBLIC_USE_API`) rather than mocking `@/config`, so it exercises the
 * whole chain the way the app does:
 *
 *   process.env → `useApi` → store lever (`usePersonalApi`, …)
 *                              ↘ api layer `USE_MOCK_MODE = !useApi`
 *
 * The real Supabase service barrel (`@/services/api`) is stubbed so the
 * API-mode branch is observable without a network call; the in-memory mock
 * dataset needs no stub and is identified by its known seed ids.
 *
 * Assertions per feature:
 *   1. flag OFF → the real service is never called and mock rows come back;
 *   2. flag ON  → the real service is called and its (mapped) rows come back;
 *   3. parity   → the store lever always equals the api layer's data source.
 */

import type { Transaction } from '@/types';
import type { BusinessEntity, CategoryEntity, PersonEntity } from '@/services/types';

const ENV_VAR = 'EXPO_PUBLIC_USE_API';

// ==========================================
// Stubs for the real (Supabase-backed) service barrel
// ==========================================

interface RealServiceStubs {
  apiTransactionService: { list: jest.Mock };
  apiAccountService: { list: jest.Mock };
  apiCategoryService: { list: jest.Mock };
  apiPeopleService: { list: jest.Mock };
  apiBusinessService: { listBusinesses: jest.Mock };
}

/** Real-mode seed rows, deliberately unlike the mock dataset. */
const REAL_TRANSACTIONS: Transaction[] = [
  {
    id: 'db-txn-1',
    description: 'From Supabase',
    amount: 999,
    type: 'expense',
    category: 'food',
    accountId: 'cash', account: 'Cash',
    date: '2026-02-10',
  },
];

const REAL_PEOPLE: PersonEntity[] = [
  { id: 'db-person-1', name: 'From Supabase', note: 'a real row', balance: 120, transactionCount: 3 },
];

const REAL_BUSINESSES: BusinessEntity[] = [
  {
    id: 'db-biz-1',
    name: 'From Supabase',
    type: 'freelance',
    description: 'a real row',
    monthlyIncome: 10,
    totalIncome: 20,
    transactionCount: 2,
    lastActivity: '2026-02-01',
    createdAt: '2026-01-01',
    isActive: true,
  },
];

const REAL_CATEGORIES: CategoryEntity[] = [
  {
    id: 'db-cat-1',
    name: 'From Supabase',
    type: 'expense',
    parentId: null,
    iconName: 'credit-card',
    color: '#123456',
    position: 0,
    isSystem: true,
  },
];

// ==========================================
// Per-feature seam descriptor
// ==========================================

interface FeatureDescriptor {
  /** Human label used in test names. */
  key: string;
  /** Module exporting the per-feature store lever. */
  storePath: string;
  /** Named export holding the store lever. */
  leverExport: string;
  /** Module exporting the feature api layer. */
  apiPath: string;
  /** Named export of the feature api layer. */
  apiExport: string;
  /** Property path from the api export down to the list endpoint. */
  listPath: string[];
  /** Real service method that the API-mode branch must call. */
  realService: 'apiTransactionService' | 'apiPeopleService' | 'apiBusinessService' | 'apiCategoryService';
  realMethod: string;
  /** Seeded value for the stubbed real service. */
  realResult: unknown[];
  /** Rows the api layer should return once the real branch maps them. */
  expectedInApiMode: unknown[];
  /** An id present only in the in-memory mock dataset. */
  mockMarker: string;
}

const FEATURES: FeatureDescriptor[] = [
  {
    key: 'personal',
    storePath: '@/features/personal/stores/personalStore',
    leverExport: 'usePersonalApi',
    apiPath: '@/features/personal/api',
    apiExport: 'personalApi',
    listPath: ['transactions', 'list'],
    realService: 'apiTransactionService',
    realMethod: 'list',
    realResult: REAL_TRANSACTIONS,
    // The personal API branch returns service rows directly.
    expectedInApiMode: REAL_TRANSACTIONS,
    mockMarker: '1',
  },
  {
    key: 'people',
    storePath: '@/features/people/stores/peopleStore',
    leverExport: 'usePeopleApi',
    apiPath: '@/features/people/api',
    apiExport: 'peopleApi',
    listPath: ['list'],
    realService: 'apiPeopleService',
    realMethod: 'list',
    realResult: REAL_PEOPLE,
    // toPersonFromEntity(): id, name, note ?? undefined, balance, transactionCount.
    expectedInApiMode: [
      {
        id: 'db-person-1',
        name: 'From Supabase',
        note: 'a real row',
        balance: 120,
        transactionCount: 3,
      },
    ],
    mockMarker: 'person-1',
  },
  {
    key: 'business',
    storePath: '@/features/business/stores/businessStore',
    leverExport: 'useBusinessApi',
    apiPath: '@/features/business/api',
    apiExport: 'businessApi',
    listPath: ['businesses', 'list'],
    realService: 'apiBusinessService',
    realMethod: 'listBusinesses',
    realResult: REAL_BUSINESSES,
    // toBusinessFromEntity() keeps every seeded field (lastActivity is non-null).
    expectedInApiMode: REAL_BUSINESSES,
    mockMarker: 'biz_1',
  },
  {
    key: 'categories',
    storePath: '@/features/categories/stores/useCategoryStore',
    leverExport: 'useCategoriesApi',
    apiPath: '@/features/categories/api',
    apiExport: 'categoriesApi',
    listPath: ['list'],
    realService: 'apiCategoryService',
    realMethod: 'list',
    realResult: REAL_CATEGORIES,
    // toCategoryFromEntity(): id, name, type, parent_id, icon, color, position.
    expectedInApiMode: [
      {
        id: 'db-cat-1',
        name: 'From Supabase',
        type: 'expense',
        parent_id: null,
        icon: 'credit-card',
        color: '#123456',
        position: 0,
      },
    ],
    // Food & Dining system-default seed id — present only in the mock dataset.
    mockMarker: '00000000-0000-4000-8000-000000000101',
  },
];

interface LoadedSeam {
  /** The parsed global flag. */
  useApi: boolean;
  /** The store's per-feature lever. */
  lever: boolean;
  /** Calls the api layer's list endpoint. */
  list: () => Promise<unknown[]>;
  stubs: RealServiceStubs;
  /** How many times the real service was called for this feature. */
  realServiceCalls: () => number;
}

/**
 * Re-require the whole seam from scratch with EXPO_PUBLIC_USE_API = `envValue`.
 *
 * A fresh module registry per call is required: both the store lever and the
 * api layer's `USE_MOCK_MODE` are module-scope constants, so they are captured
 * once at import time. Reloading in isolation is the only way to observe the
 * flag flip — and it is what actually happens on an app restart.
 */
function loadSeam(envValue: string | undefined, feature: FeatureDescriptor): LoadedSeam {
  const previous = process.env[ENV_VAR];
  if (envValue === undefined) {
    delete process.env[ENV_VAR];
  } else {
    process.env[ENV_VAR] = envValue;
  }

  const stubs: RealServiceStubs = {
    apiTransactionService: { list: jest.fn().mockResolvedValue(REAL_TRANSACTIONS) },
    apiAccountService: { list: jest.fn().mockResolvedValue([]) },
    apiCategoryService: { list: jest.fn().mockResolvedValue(REAL_CATEGORIES) },
    apiPeopleService: { list: jest.fn().mockResolvedValue(REAL_PEOPLE) },
    apiBusinessService: { listBusinesses: jest.fn().mockResolvedValue(REAL_BUSINESSES) },
  };

  let loaded!: LoadedSeam;
  try {
    jest.isolateModules(() => {
      // Stub only the Supabase-backed barrel. The mock dataset needs no stub —
      // it is what the flag-OFF assertions assert the presence of.
      jest.doMock('@/services/api', () => stubs);

      /* eslint-disable @typescript-eslint/no-var-requires */
      const { useApi } = require('@/config') as { useApi: boolean };
      const storeModule = require(feature.storePath) as Record<string, boolean>;
      const apiModule = require(feature.apiPath) as Record<string, unknown>;
      /* eslint-enable @typescript-eslint/no-var-requires */

      const api = apiModule[feature.apiExport] as unknown;
      const endpoint = feature.listPath.reduce<unknown>(
        (node, key) => (node as Record<string, unknown>)[key],
        api
      );
      const list = (endpoint as () => Promise<unknown[]>).bind(api);

      loaded = {
        useApi,
        lever: storeModule[feature.leverExport],
        list,
        stubs,
        realServiceCalls: () => stubs[feature.realService][feature.realMethod].mock.calls.length,
      };
    });
  } finally {
    if (previous === undefined) {
      delete process.env[ENV_VAR];
    } else {
      process.env[ENV_VAR] = previous;
    }
  }

  return loaded;
}

describe('store ⇄ api-layer seam parity', () => {
  afterEach(() => {
    delete process.env[ENV_VAR];
  });

  // ==========================================
  // flag OFF → the in-memory mock service is used
  // ==========================================

  describe.each(FEATURES)('$key feature', (feature) => {
    it('serves the mock dataset and never calls the real service when the flag is OFF', async () => {
      const seam = loadSeam(undefined, feature);

      expect(seam.useApi).toBe(false);

      const rows = await seam.list();

      // The mock branch ran: the Supabase service was bypassed entirely…
      expect(seam.realServiceCalls()).toBe(0);
      // …and returned in-memory rows carrying mock-only seed ids.
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.map((row) => (row as { id: string }).id)).toContain(feature.mockMarker);
    });

    it('serves the real service when the flag is ON', async () => {
      const seam = loadSeam('true', feature);

      expect(seam.useApi).toBe(true);

      const rows = await seam.list();

      expect(seam.realServiceCalls()).toBe(1);
      expect(rows).toEqual(feature.expectedInApiMode);
      // No mock rows leak through in API mode.
      expect(rows.map((row) => (row as { id: string }).id)).not.toContain(feature.mockMarker);
    });

    it('keeps the store lever equal to the api layer data source for every flag value', async () => {
      // The invariant the roadmap calls out: flipping the store lever alone
      // (or hardcoding the api layer's USE_MOCK_MODE alone) would desync store
      // semantics from the data source. This fails if the two ever disagree.
      for (const envValue of [undefined, 'false', 'true'] as const) {
        const seam = loadSeam(envValue, feature);

        await seam.list();

        const servedFromRealService = seam.realServiceCalls() > 0;
        expect({
          envValue: envValue ?? '(unset)',
          lever: seam.lever,
          servedFromRealService,
        }).toEqual({
          envValue: envValue ?? '(unset)',
          lever: servedFromRealService,
          servedFromRealService,
        });
      }
    });
  });

  // ==========================================
  // Cross-feature guardrails
  // ==========================================

  it('routes all four features off a single env var, with no feature left behind', async () => {
    const off = FEATURES.map((feature) => loadSeam(undefined, feature));
    await Promise.all(off.map((seam) => seam.list()));

    expect(off.map((seam) => seam.realServiceCalls())).toEqual([0, 0, 0, 0]);
    expect(off.map((seam) => seam.lever)).toEqual([false, false, false, false]);

    const on = FEATURES.map((feature) => loadSeam('true', feature));
    await Promise.all(on.map((seam) => seam.list()));

    expect(on.map((seam) => seam.realServiceCalls())).toEqual([1, 1, 1, 1]);
    expect(on.map((seam) => seam.lever)).toEqual([true, true, true, true]);
  });
});
