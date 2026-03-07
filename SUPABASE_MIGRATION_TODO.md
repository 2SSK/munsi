Phase-by-phase plan to integrate Supabase (replace mocks) and harden the Expo app
=================================================

This file lists the phases and concrete steps to move the project from mock-mode
to production-ready Supabase integration. Follow the phases in order and run
type-check/tests after each completed item.

PHASE 0 — Prep (high priority)
- [ ] Add `.env.example` documenting required envs:
  - `EXPO_PUBLIC_SUPABASE_URL`
  - `EXPO_PUBLIC_SUPABASE_ANON_KEY` (publishable)
  - `EXPO_PUBLIC_USE_MOCKS` (default `true` for local dev; set to `false` for staging/prod)
- [ ] Configure CI/Expo secrets for staging/production (store anon key securely).
- [ ] Ensure service_role key is never committed and only used server-side.

PHASE 1 — Client + Auth (high priority — some work done)
- [x] Canonical Supabase client at `src/services/supabase/client.ts` (adapter from utils).
- [x] Implement `AuthProvider` at `src/providers/AuthProvider.tsx` and `useAuth()`.
- [ ] Wire `setupSupabaseAutoRefresh()` in app lifecycle (verify native behavior).
- Verification:
  - With `EXPO_PUBLIC_USE_MOCKS=false` and local anon key, verify sign-in/out and session persistence.
  - Run `npm run type-check` and `npm test`.

PHASE 2 — API Services (high priority)
- [ ] Implement `apiTransactionService` using `supabase.from('transactions')` (list/get/create/update/delete).
- [ ] Implement `apiAccountService` and `apiUserService` (auth wrappers where needed).
- [ ] Map Supabase errors to `ServiceError` types and add retry/backoff for idempotent ops.
- [ ] Update `src/services/index.ts` to return API services when `EXPO_PUBLIC_USE_MOCKS=false`.
- Verification:
  - Unit tests with Supabase client mocked; integration smoke tests against dev Supabase.

PHASE 3 — DB schema, migrations & types (high priority)
- [ ] Create SQL migrations (track in repo):
  - Enable RLS & FORCE ROW LEVEL SECURITY for user tables.
  - Policies using `(SELECT auth.uid()) = user_id` for USING and WITH CHECK.
  - Indexes on `user_id` and composite indexes for common queries (e.g. `(user_id, created_at DESC)`).
  - `ALTER TABLE <table> REPLICA IDENTITY FULL` for tables used by realtime subscriptions.
- [ ] Apply migrations to dev/staging via Supabase CLI or dashboard.
- [ ] Generate typed DB types and add to repo:
  - `npx supabase gen types typescript --project-id <id> > src/types/database.types.ts`
- Verification:
  - Confirm RLS prevents cross-user access using a limited client token.

PHASE 4 — Realtime & Optimistic UX (medium priority)
- [ ] Implement realtime hooks: `useRealtimeTransactions(userId)`, `useRealtimeCategories(userId)`.
- [ ] Add optimistic update helpers for create/update/delete with rollback on error.
- [ ] Ensure realtime subscriptions are torn down properly and channels removed.
- Verification:
  - Two clients logged into same account see updates in real time.

PHASE 5 — Storage & Media (medium priority)
- [ ] Migrate avatars/images to Supabase Storage.
- [ ] Configure bucket policies (public vs private) and use signed URLs for private content.
- [ ] Use Supabase image transformations or server-side resizing for efficiency.

PHASE 6 — Testing, CI & Releases (high priority)
- [ ] Update Jest setup to mock Supabase client for unit tests; add integration test suite that uses a test Supabase project in CI.
- [ ] Add CI steps: `npm run type-check`, `npm test`, regenerate types step when schema changes.
- [ ] Add basic e2e / smoke tests for login and critical flows.

PHASE 7 — Remove Mocks & Cleanup (medium priority)
- [ ] Switch `EXPO_PUBLIC_USE_MOCKS` default to `false` for staging/production pipelines.
- [ ] Remove or archive `src/services/mock` (keep tests updated or move mock helpers to `tests/helpers`).
- [ ] Update docs and developer README with how to run in mock vs live mode.

PHASE 8 — Security & Observability (ongoing)
- [ ] Confirm publishable keys only on client; service_role key only on trusted servers.
- [ ] Run `supabase_get_advisors` and address any security/performance advisories.
- [ ] Integrate Sentry/LogRocket for runtime error monitoring and capture Supabase errors with context.
- [ ] Add monitoring/alerts on realtime channel usage and failed auth refreshes.

Commands & Snippets
- Generate types after migrations: npx supabase gen types typescript --project-id <id> > src/types/database.types.ts
- Type check: npm run type-check
- Run tests: npm test

Migration SQL template (example)
-- migrations/2026-03-07-enable-rls.sql
--
-- ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE transactions FORCE ROW LEVEL SECURITY;
-- CREATE POLICY users_own_transactions ON transactions
--   FOR ALL TO authenticated
--   USING ((SELECT auth.uid()) = user_id)
--   WITH CHECK ((SELECT auth.uid()) = user_id);
-- CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions (user_id);
-- ALTER TABLE transactions REPLICA IDENTITY FULL;

Notes
- Work incrementally and verify at each phase. Keep `EXPO_PUBLIC_USE_MOCKS` available as an escape hatch for local development.
- Commit generated types (`src/types/database.types.ts`) after migrations so the code is type-safe.

Next immediate actions (recommended)
1. Add `.env.example` and add CI secrets for staging/production (Phase 0).
2. Implement `apiTransactionService` and update `src/services/index.ts` to use API services behind the feature flag (Phase 2).

If you want I can now:
- create `SUPABASE_MIGRATION_TODO.md` in the repo (done),
- add `.env.example`, and
- start implementing `apiTransactionService`.
