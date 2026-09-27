/**
 * `useApi` seam flag contract (Phase 3.2)
 *
 * `EXPO_PUBLIC_USE_API` is the single switch that drives the whole mock↔real
 * data seam: feature stores read it through `usePersonalApi` / `usePeopleApi` /
 * `useBusinessApi`, and each feature api layer derives its `USE_MOCK_MODE`
 * from the same value. This suite pins the parsing contract so the flag cannot
 * silently invert:
 *
 *  - it is OFF by default (no env var, or an unset/empty var) until the
 *    Phase 3.4 cutover, and
 *  - only the exact string 'true' turns it ON.
 *
 * Both the store lever and the api layer re-evaluate `process.env` at module
 * load, so each case re-requires `@/config` through a fresh module registry.
 */

const ENV_VAR = 'EXPO_PUBLIC_USE_API';

/** Load a pristine copy of `@/config` with EXPO_PUBLIC_USE_API set to `value`. */
function loadUseApi(value: string | undefined): boolean {
  const previous = process.env[ENV_VAR];

  if (value === undefined) {
    delete process.env[ENV_VAR];
  } else {
    process.env[ENV_VAR] = value;
  }

  let useApi!: boolean;
  try {
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      useApi = require('@/config').useApi;
    });
  } finally {
    if (previous === undefined) {
      delete process.env[ENV_VAR];
    } else {
      process.env[ENV_VAR] = previous;
    }
  }

  return useApi;
}

describe('useApi flag parsing', () => {
  afterEach(() => {
    delete process.env[ENV_VAR];
  });

  it('is OFF when EXPO_PUBLIC_USE_API is not set (default before the 3.4 cutover)', () => {
    expect(loadUseApi(undefined)).toBe(false);
  });

  it('is OFF for the literal string "false"', () => {
    expect(loadUseApi('false')).toBe(false);
  });

  it('is ON for the literal string "true"', () => {
    expect(loadUseApi('true')).toBe(true);
  });

  it('is OFF for an empty string (a blank .env entry must not enable the API)', () => {
    expect(loadUseApi('')).toBe(false);
  });

  // Strict `=== 'true'` keeps the flag from being flipped by a stray
  // truthy value copied from another env var or a shell export.
  it.each(['1', 'TRUE', 'True', 'yes', 'on', 'api', ' true', 'true '])(
    'is OFF for the near-miss value %p',
    (value) => {
      expect(loadUseApi(value)).toBe(false);
    }
  );
});

describe('useApi flag as the single seam source', () => {
  it('is the value every per-feature store lever re-exports', () => {
    // Importing the stores here (rather than re-implementing the rule) is the
    // point: if a store ever stops deriving its lever from this flag, the
    // store↔api-layer parity suite in src/features/__tests__/seamParity
    // fails, and this documents the single source of truth.
    jest.isolateModules(() => {
      process.env[ENV_VAR] = 'true';
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { useApi } = require('@/config');
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { usePersonalApi } = require('@/features/personal/stores/personalStore');
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { usePeopleApi } = require('@/features/people/stores/peopleStore');
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { useBusinessApi } = require('@/features/business/stores/businessStore');

      expect(useApi).toBe(true);
      expect(usePersonalApi).toBe(useApi);
      expect(usePeopleApi).toBe(useApi);
      expect(useBusinessApi).toBe(useApi);
    });
  });

  it('leaves every per-feature lever OFF when the env var is unset', () => {
    delete process.env[ENV_VAR];
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { useApi } = require('@/config');
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { usePersonalApi } = require('@/features/personal/stores/personalStore');
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { usePeopleApi } = require('@/features/people/stores/peopleStore');
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { useBusinessApi } = require('@/features/business/stores/businessStore');

      expect(useApi).toBe(false);
      expect(usePersonalApi).toBe(false);
      expect(usePeopleApi).toBe(false);
      expect(useBusinessApi).toBe(false);
    });
  });
});
