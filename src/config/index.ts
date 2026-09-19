import Constants from 'expo-constants';

const ENV = (Constants.expoConfig?.extra?.env as string) || 'development';

export const config = {
  env: ENV,
  api: {
    baseUrl: ENV === 'production' 
      ? 'https://api.munsi.app/v1'
      : 'https://api.staging.munsi.app/v1',
    timeout: 30000,
  },
  storage: {
    prefix: '@munsi_',
  },
  features: {
    enableAnalytics: ENV === 'production',
    enableCrashReporting: true,
  },
} as const;

export type AppConfig = typeof config;

/**
 * Global "route through the real API layer" flag (Phase 3.2).
 *
 * When `true`, feature stores route data reads/writes through the server-backed
 * API layer (refetch-after-mutate semantics, server-side filtering). When
 * `false` (the default until the Phase 3.4 cutover), stores use the mock API
 * layer and optimistic in-memory updates.
 *
 * Controlled by the `EXPO_PUBLIC_USE_API` env var. For a staged per-feature
 * rollout ahead of the global cutover, flip the per-feature lever exported by
 * each store (e.g. `usePersonalApi`), which defaults to this flag.
 */
export const useApi = process.env.EXPO_PUBLIC_USE_API === 'true';
