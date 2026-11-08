/**
 * Jest Setup — environment variables.
 *
 * Runs before test files are imported (wired via `setupFiles` in
 * jest.config.js). Provides the Supabase env vars that
 * src/services/supabase/client.ts reads at module scope, so the client is
 * constructible in tests. Prefer this over globally mocking
 * @supabase/supabase-js — mock at the service boundary instead.
 */
process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://local.test.supabase.co';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';