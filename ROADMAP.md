# Munsi — Implementation Roadmap

Live tracking document. Check boxes off as you complete each item. Keep this file updated with the codebase.

**Confirmed decisions (2026-09-13):**
- Auth: **Google OAuth only** for v1 (phone OTP deferred — costs per SMS, revisit post-launch)
- Currency: **INR default**, user-selectable via Settings → Currency
- Architecture: **clean, modular, simple** — feature-scoped modules, single writer per feature (store), service interfaces as the only mock↔API seam, no dead code, no backward-compat layers

**Global quality gates (every phase):**
```bash
npm run type-check   # must pass
npm run test         # must stay green (target: 280/280)
npm run lint         # no warnings
git commit           # small, focused commits per task
```

---

## Progress Tracker

| Phase | Status |
|-------|--------|
| 0 — Stabilize | ✅ Complete (2026-09-13) |
| 1 — Complete demo-data frontend | ✅ Complete (2026-09-17) |
| 2 — Auth (Google OAuth) | ✅ Complete (2026-10-17, device-verified) |
| 3 — Supabase integration | ✅ Cutover done; RLS cross-user PASS; migrations 001–020 applied (2026-11-08) |
| 3.5 — Deferred Phase 1 gaps | ✅ Complete (2026-10-17) |
| UI — Design system (Tokyo Night) | ✅ All screens, Inter, single `shared/ui` (2026-10-18) |
| 4 — Backup + export/import | ✅ JSON backup/restore, xlsx export/import (SheetJS 0.20.3), Hisaab + khata PDFs, secure passcode. Open: personal monthly PDF, device restore round-trip |
| 5 — v2 backlog | 🔄 5.3 receipts ✅, 5.4 net worth on Stats ✅, 5.7 secure passcode ✅; budgets, recurring, offline write queue, OTP ⬜ |

---

## Architecture Principles (restate constantly)

1. **One seam between mock and real data.** Service interfaces live in `src/services/types.ts`. Mock implementations:
   `src/services/mock/*`. Real implementations: `src/services/api/*` (currently stubs throwing `NOT_IMPLEMENTED`). Screens NEVER touch either directly — they go through feature stores (`src/features/<feature>/stores/*`).
2. **Stores are the single writer.** Optimistic CRUD lives in the store, not the screen. Screens call store actions; stores call services.
3. **One canonical route per screen.** Duplicates get deleted, not reconciled (see Phase 0.5).
4. **One formatter.** `formatCurrency(amount, currency)` lives in `src/shared/utils/formatters.ts`. Feature utils (`business/utils`, `people/utils`, `personal/utils`) currently each define their own with `USD` defaults — they must delegate to the shared one.
5. **Feature modules own their domain.** `src/features/{personal,people,business,categories,settings}/` each contain `types`, `api`, `stores`, `hooks`, `services`, `utils`, `components`, `screens`.
6. **Persisted user settings** (currency, passcode) live in one place: the settings feature, backed by AsyncStorage.

---

## Phase 0 — Stabilize

**Objective:** green tests, one data layer, no duplicates, INR correct. Everything after this gets easier because the ground is solid.

**Scope:** tests + data-layer consolidation + currency + cleanup. No new features.

### 0.1 — Fix the 10 failing tests

Files: 
- `src/features/personal/hooks/__tests__/useMonthlyTransactions.test.ts` (6 failures — month navigation)
- `src/features/personal/hooks/__tests__/useTransactions.test.ts` (1 — selected-month format)
- `src/features/personal/hooks/__tests__/useTransactionsWithMocks.test.ts` (1)
- `src/features/personal/stores/__tests__/personalStore.test.ts` (2 — initial state, month boundaries)
- `src/providers/__tests__/Providers.test.tsx` (suite error — see 0.2)

- [x] Read each failing test + its unit. The code was refactored (store now holds month state); the *tests* are stale, not the code. Update expectations to the current, correct behavior — do not revert the refactor.
- [x] Verify month-boundary logic is actually correct (e.g. Jan 31 → Feb, Dec → Jan) while fixing the tests. If the code is wrong, fix the code and write the correct expectation. Found + fixed one genuine bug: `reset()` froze the month at module-import time; it now recomputes at call time.
- [x] `npm run test` → 295/295 green (suite previously errored before running its 11 tests; all 19 suites now run).

### 0.2 — Mock Supabase env in Jest

Problem: `Providers.test.tsx` fails because the supabase client throws `supabaseUrl is required` — Jest never gets `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

- [x] Create `jest-setup.ts` beside the jest config, setting:
  ```ts
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://local.test.supabase.co'
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key'
  ```
- [x] Wire it in the jest config (`setupFiles: ['<rootDir>/jest-setup.ts']` in `jest.config.js` — the repo's actual config).
- [x] Prefer this over mocking `@supabase/supabase-js` globally — the client itself should be constructible in tests; mock at the service boundary instead.

### 0.3 — One data layer

Problem: two overlapping layers — deprecated barrel `src/data/mockData.ts` (screens import it directly) and the decomposed `src/services/mock/*` (used by feature api layers).

- [x] `grep -rn "@/data/mockData" src/app src/features` → listed every consumer (Personal/People/Business tabs, detail screens, stats, TransactionRow).
- [x] Points using the barrels' *data only*: switched to the feature api layer's mock mode / stores; `categorySpending` became a personal-store selector (`useCategorySpending`) consumed by stats.
- [x] String helpers/constants (`mockPeople`, `mockIncomeSources`) → `src/services/mock/data/people.ts` + `incomeSources.ts`, exported via `src/services/mock/*`.
- [x] Delete `src/data/mockData.ts` and the `@/data` alias usage. No consumer left behind (grep confirms zero refs).

### 0.4 — Screens read stores, not data files

- [x] `src/app/(tabs)/index.tsx` (Personal tab): reads the `personal` store (`usePersonalStore`, `useMonthlyTransactions`, `useMonthlyStats`), hydrates via `fetchAll()` (mock mode) on mount.
- [x] `src/app/(tabs)/people.tsx`: re-pointed to `@/services/mock`; full store wiring deferred to Phase 1 (1.2) as scoped.
- [x] `src/app/(tabs)/business.tsx` + `src/app/business/[id].tsx`: re-pointed to `@/services/mock`; store wiring deferred to 1.3 as scoped.
- [x] `src/app/stats.tsx`: computes from `useMonthlyStats`/`useCategorySpending`/`usePersonalStore`; no mock imports.

### 0.5 — Currency: INR default, selectable

- [x] `src/shared/utils/formatters.ts`: default `currency` param changed from `'USD'` to `'INR'`.
- [x] Delegate: `personal/utils`, `people/utils`, `business/utils` format helpers call the shared `formatCurrency` (pass through currency param, no local defaults).
- [x] Compact formatter (`formatCurrencyCompact`) — added to shared, feature utils delegate.
- [x] `src/features/settings/`: `settingsStore` added (Zustand + AsyncStorage persist, `currency` default `'INR'`), plus `constants.ts` (CURRENCIES list) and `useCurrency()` hook; 4 unit tests cover it.
- [x] `src/app/setting/currency.tsx`: reads/writes the settings store; CURRENCIES constant-list rows with the active one checked; simplified (old picker-sheet + FX toggles deleted as obsolete).
- [x] `useCurrency()` hook used across Personal tab, Stats, People detail, Business detail, Accounts, Settings→Configuration, Create-transaction (memo reacts to the selected currency). All hardcoded `'USD'` in screens removed (grep zero).
- [x] Mock data is INR-flavored and now renders as ₹ via the shared formatter.

### 0.6 — Kill duplicates

AGENTS.md rule: delete obsolete paths, no compatibility layers.

- [x] Create-transaction: `src/app/transaction/create.tsx` + the whole `src/app/transaction/` dir deleted; `src/app/create-transaction.tsx` remains the FAB target (and `src/features/personal/components/create-transaction/*` legacy components deleted — the screen now uses its own form).
- [x] Categories: `src/app/settings/categories/` deleted; `src/app/setting/categories/` kept as the canonical route. No route refs to the deleted path remain.
- [x] Test config: `mock-api/` json-server is not on disk and is referenced nowhere — mock mode is in-memory (`USE_MOCK_MODE` in `personalApi`), nothing to remove. The `mock-api` npm script remains in package.json but is harmless; consider removing it when the API swap lands (Phase 3).

### Phase 0 — Acceptance

- [x] `npm run validate` green — type-check clean, **295/295 tests across 19 suites** (278 pre-existing + 11 previously-erroring Providers tests + 4 new settings-store tests + 2 net-new from source fixes... counted via runner: 295 total).
- [x] Personal tab renders ₹, correct months, from the store (mock mode).
- [x] No imports of `@/data/mockData` remain (`grep -rn` confirms zero).
- [x] Single `formatCurrency` in shared; feature utils delegate.
- [x] `npm run type-check` passes after duplicate deletions.

---

## Phase 1 — Complete the demo-data frontend

**Objective:** every screen fully functional against mock data through the store→service seam. Shapes must match the Supabase tables (compare against `supabase/migrations/001_init_schema.sql`) so Phase 3 is a pure service swap.

### 1.1 — Transactions: edit, delete, search

- [x] Tap a `TransactionRow` → opens `/create-transaction` in edit mode (`transactionId` param); form prefills from the store, `TypeSelector` hidden (type is fixed to income/expense in edit), CTA becomes "Save Changes", header "Edit Expense/Income".
- [x] Delete button in edit mode → confirm dialog → store `remove()` (optimistic) → back to the list.
- [x] Search box on Personal tab → store `searchQuery` → `useFilteredTransactions` matches description, category name, or account name (case-insensitive); empty-state differentiates "No results" from "No transactions".
- [x] Create-transaction form hook: edit-aware submit (`updateTransaction(id)` vs `createTransaction`), `initializeForm()` prefill via `INITIALIZE` action; AccountPills balance no longer hardcodes `$`.
- [~] Sync `personalStore` transactions shape to `transactions` table columns — **deferred to the Supabase phase** (shape stays demo-friendly; simplest-implementation decision).
- [x] Verified: `npm run validate` green — type-check clean, **308/308 tests across 20 suites** (295 + 4 new store search tests + 9 new `useTransactionForm` tests).

### 1.2 — People: lend/borrow with interest + settle-up

Schema anchors: `people`, `people_transactions` (has `interest`? verify columns in `001_init_schema.sql`; if not, add `interest_rate` to `people` in a new migration *later* — mock first, keep the model plain).

- [x] `people` store: `list/add/update/remove/settleUp`, hydrated from mock services.
- [x] Screen data model: `Person` + `PersonTransaction[]` ledger matching the tables.
- [x] **Interest (ByajKhata pattern):** optional `interestRate` per person (monthly %, applied manually or a `recomputeInterest()` store action — no cron in v1). Show accrued vs. paid interest in the ledger.
- [x] **Settle-up flow:** "Settle" button → creates a balancing `people_transaction` (payment), ledger shows net balance → 0.
- [x] **"Balance as of date":** ledger date filter showing net balance at any past date.
- [x] `src/app/(tabs)/people.tsx` + `src/app/people/[id].tsx`: full CRUD via store. Add person persists to the store (in-memory in mock mode).
- [x] **→ Moved to 3.5b (done).** ~~Deferred (Supabase phase):~~ `interest_rate` column on `people` + `interest` on `people_transactions` migration; `category` (`'principal'|'interest'`) column; phone field on person (UI placeholder `Phone` icon removed — schema has no phone column).

### 1.3 — Business: income sources + brick kiln P&L

Schema anchors: `businesses`, `business_transactions`. Model BUSINESS as an income/expense stream, not just "salary".

- [x] `business` store: `list/add/update/remove`, hydrated from mock services.
- [x] **Brick kiln as a first-class business** ("Shah's Brick Kiln" seed): income (brick sales) + expense categories specific to kiln ops — raw materials (coal, clay), labour, transport/trucking, utilities. (Categories constants defined in `business/utils` as `BUSINESS_CATEGORIES`; formal tree with `parent_id` landed for the personal categories pool in 1.5.)
- [x] Monthly P&L view per business: `income − expenses` grouped by expense category — the money metric you actually care about. `calculateMonthlyPnL` util + memoized `useBusinessMonthlyPnL` selector + month navigation on the detail screen.
- [x] `src/app/(tabs)/business.tsx` + `src/app/business/[id].tsx`: CRUD via store; add-source screen replaced by the same create-transaction form scoped to business mode (with category chips). Business tab (list + add via store, no raw mock imports).
- [x] **→ Moved to 3.5d** (tracked there). ~~Deferred (Supabase/categories phase):~~ wire the business form/P&L to the shared categories tree instead of the kiln-specific `BUSINESS_CATEGORIES` keys (business transactions store category **keys** today, personal ones store category **ids**); `businesses.description`/`transaction_count` denormalized column sync in real API mode.

### 1.4 — Accounts: real CRUD + recomputed balances

Schema anchor: `accounts` (has `type`, `balance`, `currency`, `is_active`).

- [x] `accounts` store: `list/add/update/remove`; balances recomputed from the transaction store (sum by account **name** matching) instead of a stored stale number. `Account.balance` is now the **opening balance** (set at creation); the displayed balance is `computeAccountBalance(account, transactions)` = opening + Σ(income) − Σ(expense), recomputed live via the `useComputedBalance(accountId)` selector. Optimistic create/update/delete with position-preserving rollback.
- [x] `src/app/setting/accounts.tsx`: store-backed list with add/edit/delete + active toggle (Switch); AccountEditorModal form (name, type chips across 6 types, currency chips, opening balance, credit limit when `type='credit'`); `AccountType` widened to `cash | bank | credit | wallet | investment | other` (DB CHECK parity).
- [x] Card type: show available credit (`creditLimit + min(0, computedBalance)`) when `type='credit'`.
- [x] **→ Moved to 3.5c** (tracked there). ~~Deferred (Supabase phase):~~ `currency`/`credit_limit`/`is_active` are mock-only fields — add the real `accounts` schema columns + `credit_limit`/`currency`/`is_active` in the DB; migrate balance matching from account **name** to `account_id` FK (mock transactions keep names today).

### 1.5 — Categories: consolidated tree with subcategories

- [x] `CategoryType` (`expense | income | transfer`) added to `CategoryBase`, `CategoryLocal`, and `CategoryWithIcon` (DB CHECK parity). Mock categories rewritten as a hierarchy (~43 nodes, hex colors, lucide icon names) with transactions remapped to leaf ids; category icon/color registries (`categoryIcons.ts`, `categoryColors.ts`) drive icon/color picking everywhere.
- [x] Mock API `categoryApi` (`list/getById/create/update/remove`) mutating the module-level mock array; store actions `createCategory`/`updateCategory`/`deleteCategory` with optimistic updates + rollback (delete reparents orphans to top-level, mirroring the API). `buildCategoryTree` util (cycle-guarded) + tests.
- [x] Category editor: consolidated screen with parent rows (chevron expand/collapse), nested subcategory list, type badge, and per-row edit/delete; `CategoryEditorModal` upgraded with ~60-icon palette, 17-color swatches, expense/income toggle, and same-type parent selector. Delete keeps subcategories (moves them to top level).
- [x] Create-transaction form: `CategorySelector` filters by transaction type (expense vs income) and keeps parent/child grouping; transfers show account selectors (no category). Recent + suggested categories are type-aware.
- [x] **→ Moved to 3.5a (done).** ~~Deferred (Supabase phase):~~ match `categories` table columns exactly (`position`, `deleted_at`, `updated_at`; `icon` stored as string name, not lucide component) — store type carries `parentId`/`type`/`color`/`icon-component` today.

### 1.6 — Stats from stores

- [x] `src/app/stats.tsx`: no mock imports — all figures come from store selectors; month picker (prev/next, future blocked, shared `selectedMonth`), SVG donut of expense-by-category (colors from category palette, palette fallback), real month-over-month deltas (`useMonthlyStatsFor`), top payees (`useTopPayees`, expense descriptions as merchant labels), account balances recomputed live (`useAccountsWithBalances`).
- [x] Net worth line on Stats: accounts (recomputed balances) + lend/borrow net (`useTotalBalance` from people store); people store hydrated alongside personal on mount.
- [x] New pure util `getTopPayees` + tests; new store selectors `useMonthlyStatsFor`, `useTopPayees`, `useAccountsWithBalances` (+ `useCategorySpending` rebuilt on stable slices + `useMemo` to fix a latent `useShallow` re-render loop) — all with tests.
- [x] **→ Moved to Phase 5** (5.4 net-worth view; payee column with it). ~~Deferred (v2/5.x):~~ net-worth trend line over months; real `payee` column threaded into app `Transaction` type (top payees currently key off `description`).

### 1.7 — README refresh

- [x] Rewritten: 4 tabs + routes + what each does, current status/phases table, quick start, testing commands, architecture (feature isolation, stores as single writer, mock/API seam with the exact `USE_MOCKS` logic), path aliases table, stack, env vars (including MCP proxy vars), current features, known issues.

### Phase 1 — Acceptance

- [x] Every screen works end-to-end on demo data; zero UI-only screens. Verified: no screen imports `services/mock` or mock services directly — 10 screens fetch via feature stores.
- [x] Mock models vs `001_init_schema.sql` diff (accepted divergences documented inline):
  - **accounts**: `currency`/`is_active` ARE in schema — fixed stale `@mock-only — schema column deferred` comments in `src/types/index.ts` + `personal/types.ts`. `creditLimit` and `pending` remain genuinely mock-only (no schema column).
  - **businesses/income sources**: `incomeSources.ts` mock `IncomeSourceType` was missing `'rental'` (schema CHECK + feature type have it) — fixed.
  - **accepted (Phase 3 territory):** app `Transaction` uses `category`/`account` as display-name strings, not `category_id`/`account_id` FKs; no `payee`/`notes`/`status`/`currency`/`is_deleted`/`metadata` yet (payee deferral noted in 1.6). `categories` maps `icon`→`iconName`; `position`/`deleted_at`/`user_id` not modeled. `people.interestRate` + `people_transactions.category` (principal/interest) are mock-only.
- [x] `npm run validate` green (26 suites / 386 tests); formatters default to ₹ (INR), month logic covered by tests.
- [x] `grep` for hardcoded `'USD'` in UI files → only the legitimate currency-picker list in `settings/constants.ts`; zero elsewhere.

---

## Phase 2 — Auth: Google OAuth only

**Objective:** sign in with Google → Supabase session → profile row exists → private routes guarded.

**Supabase console setup (manual, one-time):**
- [x] Enable Google provider in Supabase Dashboard → Authentication → Providers; add your Google OAuth client ID/secret (from Google Cloud Console). **Done 2026-09-19:** provider enabled with web client ID/secret, nonce checks OFF, allow-without-email OFF.
- [x] Add redirect URLs. **Verified in the console: `munsi://**` and `exp://**`** (site URL `https://llkyvmrsadrwiawbfcyt.supabase.co`). The old text suggested a stale `mscom.sk.munsi://` — the actual scheme in `app.json` is `munsi`, and Supabase needs the wildcard `munsi://**` (deep-link return from the auth browser via `makeRedirectUri()`) plus `exp://**` (classic Expo Go dev-client return).
- Note: phone OTP is deferred — do NOT enable it (SMS costs).

### 2.1 — Dependencies

- [x] `npx expo install expo-web-browser expo-auth-session expo-crypto`
- [x] Confirm `app.json` scheme is set (it is: `munsi`) — this is the deep-link anchor.

### 2.2 — Login screen

- [x] `src/app/login.tsx` (or `src/app/(auth)/login.tsx`): Munsi logo/title + "Continue with Google" button — single action, Tokyo Night styling.
- [x] Implement via Supabase OAuth pattern:
  ```ts
  import * as WebBrowser from 'expo-web-browser'
  import { makeRedirectUri } from 'expo-auth-session'
  const redirectTo = makeRedirectUri()           // munsi:// (deep link)
  await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } })
  WebBrowser.openAuthSessionAsync(url, redirectTo)
  ```
  `onAuthStateChange` in `AuthProvider` receives `SIGNED_IN` — no polling needed.

### 2.3 — Session → profile sync & guards

- [x] `src/providers/AuthProvider.tsx`: on `SIGNED_IN`, upsert `profiles` row (`id, email, full_name, avatar_url, default_currency='INR'`) — direct insert from `database.types.ts`, or the existing `upsert_profile` RPC if present in `002_rpcs.sql`.
  - Note: schema has `full_name`/`avatar_path` (no `email`/`avatar_url`), so the sketch above is adapted: we sync `full_name` + `avatar_path` on existing rows (never clobber `currency`) and insert with `currency='INR'` for brand-new rows. The `handle_new_user()` trigger already creates the row; `syncProfile` is a safety net + metadata sync.
- [x] Route guard in root layout (`src/app/_layout.tsx`): `session === null && route !== login` → redirect `/login`; show `AuthProvider`'s loading state while restoring session from AsyncStorage. (Guard is compiled out in mock mode.)
- [x] Settings screen: show signed-in email + Sign out button (calls `signOut`); mode-aware via `REAL_AUTH_MODE`, re-exported `useAuth` from `src/providers/index.tsx`. New `AuthProvider.test.tsx` (6 tests: session restore, SIGNED_IN seed/avatar, no currency clobber, signOut).

### 2.4 — Manual E2E verification

**Verified on device by the user 2026-10-17** (OAuth sign-in + profile sync).

- [x] Fresh install (dev build or Expo Go with `scheme`): tap Google → browser → deep link back → app signed in.
- [x] Kill & relaunch → still signed in (AsyncStorage session restore).
- [x] Sign out → private routes redirect to `/login`.

### Phase 2 — Acceptance

- [x] Sign-in/out works on a device, survives app restart.
- [x] `profiles` row created for the user with `default_currency='INR'`.
- [x] Unauthenticated users cannot reach tab screens.
- [x] `npm run validate` green.

---

## Phase 3 — Supabase integration (mock → API swap)

**Objective:** every store reads/writes Supabase through the existing service seam. No architectural change — implement the stubs.

### 3.0 — Schema sync (before coding)

- [x] `npx supabase gen types typescript --project-id llkyvmrsadrwiawbfcyt > src/types/database.types.ts` (project id from the file header)
- [x] Diff local mock models vs. table columns; note discrepancies this phase fixes. → written up in `docs/phase3-schema-sync.md` (field-by-field matrix + advisor dispositions).

**Security fix found here (applied to the live project).** Five trigger-only
`SECURITY DEFINER` functions (`handle_new_user`, `handle_updated_at`,
`log_audit_event`, `sync_person_balance`, `sync_business_stats`) were callable by
an **unauthenticated** client through `/rest/v1/rpc/<fn>`. Fixed in
`007`/`008`.

Note for whoever re-derives this: the first attempt **reported success and did
nothing**. Supabase applies
`ALTER DEFAULT PRIVILEGES … GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role`,
so each function carried *explicit* per-role ACL entries that
`REVOKE … FROM PUBLIC` cannot remove — `anon` and `authenticated` both have to be
revoked by name. Both migrations are kept on purpose so the PUBLIC-only dead end
is not repeated. All 20 app triggers stayed attached (trigger firing ignores
EXECUTE); advisor `anon_security_definer_function_executable` cleared 5 → 0.

Resulting EXECUTE grants — 5 trigger fns: `anon` ❌ `authenticated` ❌
`service_role` ✅ · 5 read-model RPCs: `anon` ❌ `authenticated` ✅ `service_role` ✅

### 3.1 — Implement API services (currently `throw ServiceError.notImplemented`)

Files: `src/services/api/accountService.ts`, `transactionService.ts`, `client.ts`, `index.ts`; feature stubs: `people/api/peopleApi.ts`, `business/api/businessApi.ts`, `personal/api/personalApi.ts`, `categories/*`.

- [x] `client.ts`: real HTTP layer via the existing supabase client (`src/services/supabase/client.ts`) — or if stores call services directly, implement services against supabase-js. No separate fetch wrapper needed; keep it simple. → services are implemented directly against supabase-js. `src/services/api/client.ts` is **unused dead code** (only re-exported through the barrels at `src/services/api/index.ts:37` and `src/services/index.ts:149`, zero consumers) — **delete in 3.4**.
- [x] `apiUserService`: `me()`, `updateProfile()` → `profiles` table. → `updateProfile()` added; the `me()` read is `getCurrentUser()`, the existing `IUserService` member — no second alias added, per the no-duplicates rule. `toUser()` is now a tested mapper (it previously hard-coded `createdAt: ''` and ignored OAuth metadata, so a Google user with no synced profile row got a blank name).
- [x] `apiAccountService`: CRUD → `accounts` (RLS scopes to `user_id`).
- [x] `apiTransactionService`: CRUD + `getByMonth` → `transactions` (+ joins: category, account). → **bug fixed**: `getByMonth` used `new Date(y, m+1, 0)` as its upper bound, which resolves to the last day at **00:00**, so every transaction later on the 28th–31st dropped out of month totals. Now derived from the next month's first instant via an exported pure `getMonthRange()` with 5 boundary tests.
- [x] `people` + `people_transactions` services (incl. interest + settle-up writes). → **done in 3.5b** (migration 009). ~~partial: interest is outstanding.~~ It needs a migration *and* changes to `src/services/types.ts` (currently frozen) + the people stores, so it was flagged rather than half-implemented.
- [x] `business` + `business_transactions` services.
- [x] `categories` service (tree query).
- [x] Every service maps DB Row ⇄ feature types; errors wrapped (existing `ServiceError` pattern).

**`transactions.is_deleted` inconsistency — resolved to soft delete.** The column
existed with `NOT NULL DEFAULT false`, all read paths filtered it, and four
partial indexes were keyed on it, but `delete()` hard-deleted and never wrote it.
Hard delete also cascaded into `attachments.transaction_id`
(`ON DELETE CASCADE`) and discarded the row's `audit_logs` trail. `delete()` now
issues `update({ is_deleted: true })` scoped to `(id, user_id, is_deleted=false)`;
`trg_transactions_updated_at` bumps the timestamp. User-invisible (reads already
excluded the row) and covered by
`src/services/api/__tests__/transactionService.delete.test.ts`.

### 3.2 — Wire stores to API services

- [x] Feature stores accept the service via constructor/injection (they already take mocks) — pass API implementations. Use one env flag to choose:
  ```ts
  // src/config/index.ts
  export const useApi = process.env.EXPO_PUBLIC_USE_API === 'true'
  ```
- [x] Keep the flag default OFF until 3.4 lands. Staged per-feature rollout = temporarily hardcode the api layer's `USE_MOCK_MODE` const in one `features/{feature}/api/*.ts` file (do NOT flip the store lever alone — it must stay in sync with the api layer).

The store lever and the api-layer `USE_MOCK_MODE` both derive from the single
`useApi` export, so they cannot drift. That invariant is now **enforced by test**,
not just documented: `src/features/__tests__/seamParity.test.ts` drives the real
env var, reloads the seam in an isolated module registry so the module-scope consts
re-evaluate, and asserts per feature that `storeLever === apiLayerServedRealData`.
Verified it actually fails on drift (flipping one `USE_MOCK_MODE` alone was
temporarily tested, then restored under checksum). Without this, the documented
staged-rollout step would run real Supabase data behind mock-shaped optimistic
store semantics and all 545 other tests would still pass.
`src/config/__tests__/useApi.test.ts` pins the parsing contract (`'true'` only —
`1`, `TRUE`, `yes`, `on`, `' true'` are all rejected).

**Known gap: categories bypass the seam.** `useCategories` →
`src/features/categories/services/categoryService.ts` hits Supabase directly,
`any`-typed, and reads `useApi` **zero** times — so category management always
touches the real DB even when `EXPO_PUBLIC_USE_API=false`. It skips both
`ICategoryService` and `apiCategoryService`. Not fixed here: there is no mock
`ICategoryService` (types.ts says so), so someone must first decide what mock
mode means for categories. Intended fix: delete the local service, route
`useCategories` through `apiCategoryService`, add a mock implementation behind
`USE_MOCK_MODE = !useApi` to match the other features. Note the taxonomy is
readable by anonymous clients by design (`categories_owner_or_system_read` is
`TO public` and permits `user_id IS NULL`).

### 3.3 — Seed remote DB with demo dataset

- [x] Script under `supabase/seed/` (or `scripts/`): insert the same mock dataset (accounts, categories, transactions, people, businesses) for the test user — so local mock screens and remote screens look identical. (landed in `48d91e9`; `supabase/migrations/004_seed_default_categories.sql`)
- [x] Verify seed idempotency (safe re-run).

### 3.4 — Cutover & cleanup (only after all features verified)

**Cut over 2026-10-17** (`063d91f`). The flags are gone: the app always runs
on Supabase with Google sign-in. The cutover surfaced three bugs that only
existed in real mode — `useUserId` lived in MockDataProvider (so
`useCategories` threw without it), and `peopleApi` dropped both
`interestRate` and the ledger `category` — all fixed in the same commit.

- [x] Remove the flag (always real). Login → tabs boot verified on Waydroid (dev-client build).
- [x] Signed-in pass on device (Waydroid, owner's account, 2026-10-18): Personal, People, Hisaab, Settings, add/edit forms, statements, language switch.
- [x] Delete mock services + mock-mode code paths + the flag (AGENTS.md: no compatibility layers). `src/services/mock/*`, mock branches in feature apis, `mock-api/` json-server file if unused.
  - Also delete `src/services/api/client.ts` (dead — zero consumers, only re-exported by the barrels at `src/services/api/index.ts:37` and `src/services/index.ts:149`) and the now-unused `mock-api` npm script in `package.json`.
  - **Before cutover**, close the categories seam gap listed under 3.2 — otherwise deleting the mocks leaves `useCategories` as the only feature still talking to the real DB, and `EXPO_PUBLIC_USE_API=false` would stop meaning "no network".
- [x] `grep -rn "mockTransactions\|mockPeople\|mockAccounts\|mockIncomeSources" src` → zero. (`mock-api` script + json-server dependency removed too.)
- [x] Confirm RLS: a second (different) Supabase user can't read the first user's rows. → **PASS 2026-10-18** (`supabase/tests/rls_isolation.sql`: 9 tables + profiles + categories read-isolated, cross-user insert rejected 42501, update/delete 0 rows) (transaction, always rolled back; impersonates a random user and the owner).

### Phase 3 — Acceptance

- [ ] All data on-device comes from Supabase (verify network tab / remove airplane mode test).
- [ ] RLS enforced (cross-user isolation verified in console). → trigger-function EXECUTE grants verified per role (3.0); **cross-user row isolation still needs a manual console check with a second user.**
- [x] Zero mock imports remain; `EXPO_PUBLIC_USE_API` flag deleted (3.4 cutover, `063d91f`). → one non-runtime type import fixed already (`src/components/TransactionRow.tsx` was pulling `Transaction` from `@/services/mock`).
- [x] `npm run validate` green. → **52 suites / 619 tests, type-check clean (2026-10-18).**

---

## Phase 3.5 — Deferred Phase 1 gaps (must land before 3.4)

**Why this phase exists.** Phase 1 built the full frontend against mock data. Four
items were explicitly deferred to "the Supabase phase" and were never picked up.
They are now the reason 3.4 (cutover) cannot happen: flipping
`EXPO_PUBLIC_USE_API=true` with any of these open means the real services are
missing columns, types, or an entire code path the mock path used to serve.

Split out of Phase 3 rather than folded into it, because each item is
independently shippable and 3.5a is a hard blocker while 3.5b–d are not.

### 3.5a — Categories seam closure ⛔ BLOCKER for 3.4

**Scope grew on inspection — this is two parallel category paths, not one
stray file.** The audit found:

- `ICategoryService` exists (`src/services/types.ts:375`) and `ApiCategoryService`
  is implemented (`src/services/api/categoryService.ts`). The **real** service is
  already used by `personalApi.ts` (lines 493–610) for transaction category
  lookups.
- But `useCategories` — the path behind `ManageCategoriesScreen` and
  `CategoryEditorModal` — imports a **local** `src/features/categories/services/categoryService.ts`
  that talks to Supabase directly, is typed `any`, and reads `useApi` **zero**
  times. So category management hits the real DB even with
  `EXPO_PUBLIC_USE_API=false`.
- That local service exposes `reorder()`, which **is not a member of
  `ICategoryService`** — so it cannot simply be swapped for the interface.
- **No mock `ICategoryService` exists.** `src/services/mock/services/` has
  account, transaction, userService and index only. `types.ts` documents this.
- **Duplicate types:** `CategoryRecord` (`src/features/categories/types.ts:25`)
  and `CategoryEntity` (`src/services/types.ts:334`) model the same row.

- [x] Add `reorder` to `ICategoryService`. Contract: `reorder(updates: Array<{ id: string; position: number }>): Promise<void>`.
- [x] Implement the mock `ICategoryService` in `src/services/mock/services/categoryService.ts`, backed by the same in-memory dataset the other mocks use, honouring `USE_MOCK_MODE`. The dataset (`src/services/mock/data/categories.ts`) mirrors the live system-default tree id-for-id, so mock and API mode are identical for defaults.
- [x] Delete `src/features/categories/services/categoryService.ts` (the `any`-typed bypass and its dead `try/require` fallback, whose `catch` can never fire).
- [x] Rewire `useCategories` through the seam, preserving its existing optimistic behaviour: temp-id insert + `replaceTempId` rollback on create, local-first update/remove/reorder.
- [x] Collapse `CategoryRecord` into `CategoryEntity` — one type, no back-compat alias. (Feature layer keeps its snake_case `Category`; `api/categoriesApi.ts` maps entity → feature row.)
- [x] Extend `seamParity.test.ts` to cover categories (4th feature).
- [x] Delete dead `src/services/api/client.ts` + its barrel re-exports at `src/services/api/index.ts:37` and `src/services/index.ts:149` (zero consumers; queued here rather than in 3.4 so the "no dead code" rule holds).

### 3.5b — People interest columns (DB side only)

**Not unimplemented — Phase 1 already built the whole interest + settle-up flow
in the store and UI (see 1.2, all ticked).** Only the persistence was missing.
Delivered: `people.interest_rate` (monthly %, nullable) and
`people_transactions.category` (`'principal' | 'interest'`).

> **Deviated from this roadmap's wording:** `people_transactions.interest` was
> deliberately **not** added. The app models interest as the `amount` of a row
> whose `category = 'interest'` (via `peopleStore.recomputeInterest` →
> `peopleApi.createTransaction`), so a separate column would be dead data.
> Migration `009_people_interest_columns.sql` ships interest_rate + category
> only.

- [x] Migration: `people.interest_rate` (monthly %, nullable), `people_transactions.category` (`'principal'|'interest'`). `people_transactions.interest` intentionally omitted — see deviation note above.
- [x] Extend `IPeopleService` + `ApiPeopleService` for interest/settle-up writes; map to the new columns.
- [x] Mock `IPeopleService` parity so the store compiles unchanged in both modes. (People keeps its inline mock branch in `peopleApi.ts`, same convention as personal/business.)
- [x] Not included: a `phone` column on `people` (UI placeholder was already removed — revisit with the business spec, not here).

### 3.5c — Accounts: real columns + FK-based balance matching

Deferred from 1.4. `credit_limit` was the only mock-only field left — the audit
found `currency` and `is_active` already exist (`001_init_schema.sql:79-81`),
so the "currency / credit_limit / is_active are mock-only" claim was stale.

- [x] Migration: `accounts.credit_limit` (`011_accounts_credit_limit.sql`, numeric(12,2) NULL). `currency` + `is_active` already exist.
- [x] Wire `credit_limit` through the seam end-to-end: `CreateAccountData`/`UpdateAccountData` carry `creditLimit`; `ApiAccountService` maps/persists it (`toAccount` + insert + update); mock create passes it through; feature `personalApi` stops dropping it in real mode; seed/mock datasets (`seed_demo_data.sql`, `seedAccounts`) carry it for credit accounts; stale "@mock-only" comments corrected.
- [x] Migrate balance matching from account **name** to the `account_id` FK. `Transaction.accountId` is now the identity (balances, filters, most-used, edit preload); `account` is display-only. Fixed a live bug on the way: the form wrote an **id** into the name field, so new transactions never counted toward any balance and edit preloaded nothing. Same class of bug fixed for categories in the API mapper (`category` now carries `category_id`, not the joined name). `resolveAccountId` is id-only (the id-or-name `.or()` filter is gone).

### 3.5d — Business: shared category tree + denormalized columns

Deferred from 1.3. Business transactions store category **keys** today; personal
ones store category **ids**. The two cannot share a tree until that is unified.

- [x] Route the business form/P&L to the shared categories tree. Migration `012_business_shared_categories.sql` seeds a `Business & Kiln` expense parent + kiln leaves and Sales/Rental Income/Consulting income leaves as system rows, adds `business_transactions.category_id` (FK, indexed), backfills from the legacy keys and drops the TEXT `category` column. App side: `BusinessTransaction.categoryId` replaces `category`; `BUSINESS_CATEGORIES`/`getCategoryLabel` deleted; form chips come from `useCategories()` children of the two parents; P&L buckets by `categoryId` (`uncategorized` fallback).
- [x] `businesses.description` / `transaction_count` denormalized column sync in real API mode. Audit: `description` is a plain user field already persisted on create/update; `total_income`/`transaction_count`/`last_activity` are kept by the `sync_business_stats` trigger (001). The real gaps were client-side: the store never re-read businesses after transaction writes (stale counts), and `monthly_income` is a write-once column (always 0 via the app) that the UI labelled "this month" — a value no trigger can keep, since it must roll over without a write. Fix: `withLiveStats` derives monthly/total/count/last-activity from the loaded transactions (trigger semantics), exposed as `useBusinessesWithStats()`; the Business tab reads it. Not handled: the trigger ignores the *old* business when an UPDATE moves a row between businesses — unreachable today (`UpdateBusinessTransactionData` has no `businessId`).

### Phase 3.5 — Acceptance

- [x] `useCategories` reads zero `supabase` imports; `grep -rn "supabase" src/features/categories` → none outside the seam.
- [x] **Verified 2026-10-17 (Expo web, Playwright, all 18 routes):** zero Supabase/data requests in mock mode. Only external request is the Google Fonts stylesheet `global.css` `@import`s for Inter — web-only (native never evaluates it); goes away when Inter is bundled (UI section). ~~With `EXPO_PUBLIC_USE_API=false`, **no** screen issues a network request (verify in the network tab / airplane mode).~~ Categories no longer bypasses the seam (3.5a closed); remaining candidates are the auth/session bootstrap and any realtime subscription, which are all out of the seam's scope.
- [x] `CategoryRecord` deleted; only `CategoryEntity` remains.
- [x] `npm run validate` green.

---


## Shipped beyond the original plan (2026-10-17 → 18)

- [x] **Hisaab** (Business tab renamed; ledger icon): monthly Income | Spent | Net, per-source net with in/out, editable/deletable records, records ordered summary → transactions → by category.
- [x] **Statements:** PDF passbook per Hisaab (all sources or one), period picker (this/last month, this week, custom), Munsi ji header, en + hi.
- [x] **Transfers** between own accounts: type `transfer` legs linked by `metadata.transfer_id`, excluded from income/spend, one list row, delete both legs.
- [x] **Optimistic saves** everywhere (transactions, people entries, accounts): UI updates immediately, writes + refetch in background, rollback + alert.
- [x] **People:** net balance on the list (client-side ledger aggregate), edit/delete entries, phone (013), call + WhatsApp/SMS reminders with balance-aware text; "balance as of" and settle-up removed.
- [x] **Accounts:** active toggle fixed (empty-update bug), inactive accounts listed but excluded from pickers/defaults, cached list for instant load, live balances.
- [x] **i18n:** English + हिन्दी (i18next), language picker, typed keys, PDF statements localized (docs/i18n.md).
- [x] **Brand:** Munsi ji line-art mark (light/dark), iOS light/dark/tinted icons, Android adaptive + monochrome, light/dark splash (`scripts/generate-brand-assets.sh`).
- [x] **Privacy:** per-user data cleared from memory/persisted categories on sign-out or account switch.
- [x] **DB:** 013 (people.phone) + 014 (balance trigger restored; live function had drifted to 'lent'/'borrowed') applied 2026-10-18.

### Known gaps (tracked)
- [x] Receipt photos upload (compressed) and are cleaned up on delete.
- [x] Theme: one source of truth (NativeWind scheme).
- [x] RLS cross-user check → PASS (2026-10-18).
- [x] Advisors: pg_graphql dropped, 002 RPCs → SECURITY INVOKER, anon revoked (020). Only leaked-password protection remains (dashboard toggle).

## Cross-cutting — UI design system (Tokyo Night)

Source of truth: sskbtw.xyz (`app/globals.css`) and the sway/quickshell desktop
(`~/dot-files/.config/quickshell/desktop/Theme.qml`). Principles: one accent
(primary) reserved for active/focus and the single primary action; colour on
amounts only for income / negatives; hairline borders; grouped lists inside one
`rounded-2xl` card; uppercase 11px micro-labels; JetBrains Mono for numbers;
motion = one OutCubic curve at 120/220/400 ms (`src/shared/theme/motion.ts`).

- [x] Exact Tokyo Night tokens in `global.css` + `src/shared/theme` (kept in sync by hand).
- [x] Motion tokens; FAB on the shared curve with haptics; shared FAB on all tabs.
- [x] Tab bar: icons only, workspace-style indicator pill.
- [x] Mono amounts (font loaded at runtime for web too).
- [x] Tabs restyled: Personal, People, Business (Settings already conformed). Verified on Expo web, light + dark.
- [x] Detail screens: `create-transaction` (Money Manager-style category sheet, grouped form), `people/[id]`, `business/[id]`, `stats`.
- [x] `setting/*` screens, shared settings components, account/category editors, switch, `login.tsx`.
- [ ] **Theme: two sources of truth.** `ThemeProvider` resolves `isDark` from RN `useColorScheme()` (system mode) while NativeWind's scheme drives CSS vars/`dark:`; it syncs them via `colorScheme.set()`, which calls `Appearance.setColorScheme()` and **overrides what `useColorScheme()` reports**, so after any explicit apply "system" can no longer see the OS scheme. Symptoms: app light under Waydroid dark mode; navy `expense-foreground` label on the light-theme Save button (dark var in a light UI). Fix: one source of truth (NativeWind scheme, `'system'` passed through instead of a resolved value), with tests.
- [x] Inter for UI text (per-weight font families; `font-semibold` must resolve to a face on Android). `font-sans` / `font-sans-medium` / `font-sans-semibold` / `font-sans-bold` select a face by family; bare weight utilities and `fontWeight:` are test-banned in `src/`. Approach in `docs/design-system.md` → Fonts. Not yet checked on device.
- [x] Delete `src/components/ui` (deprecated duplicate of `src/shared/ui`) after migrating imports. Also removed `src/lib/*`, the `src/components/settings` and `Loader`/`PrimaryButton`/`InitialLayout` re-export shims, and dead `components/personal/NumericKeypad`, `categories/ColorPicker`, `categories/IconPalette`. One `TextClassContext` module now (shared primitives had been importing the legacy `text.tsx`, so two context objects existed).
- [x] On-device pass on Waydroid (debug dev-client build, x86_64): mono font resolves natively; fixed three native-only bugs web hid — Reanimated rejected the RN `Easing` curve (now `EASE_OUT_WORKLET`), the tab bar sat under Android's edge-to-edge nav bar (explicit height disabled React Navigation's inset handling), and person-detail history bubbles collapsed to zero width. Open: Settings footer heart renders black on native.

---

## Cross-cutting — Tablet / adaptive layout

**Not previously on the roadmap.** Added after an audit found the app installed on
iPad (`ios.supportsTablet: true` → full-screen, not compatibility mode) but was
designed for a phone: orientation locked to portrait, **zero** responsive code
(no `useWindowDimensions` / `Dimensions` / breakpoints anywhere in `src/`), and
every screen full-bleed single-column.

**Decision: keep the portrait lock** (`app.json` → `orientation: "portrait"`,
mirrored by `android:screenOrientation`). The 4-tab shell with an absolute tab
bar, corner FAB and bottom-anchored keypad fights landscape, and a side-rail
rework is a product change, not a layout fix. Portrait lock does *not* mean a
fixed window — iPad Split View / Stage Manager and Android multi-window still
resize the app, and `configChanges` already includes
`orientation|screenSize|screenLayout`, so the work is needed regardless.

- [x] `src/components/layout/ContentColumn.tsx` — one place that caps readable
      width (`max-w-[680px] self-center`), exported both as a class string and a
      style object (`SectionList` `className` is unproven in this repo).
- [x] Applied to 11 screens: the 4 tabs, `stats`, `create-transaction`, both
      keypad-hosting detail screens, `AddTransactionSheet`, `NumericKeypad`
      (now `md:h-20` / `md:text-2xl` — 64pt keys were badly proportioned at
      680pt+). Sheets become fully-bordered centered dialogs at `md+`.
- [x] 5 tests guard the class string and style object from drifting apart.

**Cap is width-driven, not breakpoint-driven**, so it does not bind below 680pt:
phones stay full-bleed, a narrow Split View pane still fills its width, and no
`useWindowDimensions` subscription is needed to stay correct. A `useResponsive`
hook was considered and deliberately **not** added — it would have been unused
code, which AGENTS.md forbids.

- [ ] **On-device verification — not done, no simulator was run.** Check: Split
      View at ~400pt, a full 10.5" iPad, and that the `md:` keypad/sheet rules
      actually fire.
- [ ] Tab bar stays full-bleed on purpose (chrome convention). Its style is
      `start:0/end:0`; capping it means over-constrained Yoga edges and
      `yoga-layout` isn't installed, so it wasn't shipped as an unverifiable
      guess. Revisit on-device.
- [x] Remaining screens adapted (`setting/*`, `login`, both detail screens incl. the person-detail header, passcode lock panel). The shared `Sheet` (all 6 feature sheets) and both settings editor modals now use `contentColumnStyle` and become bordered, fully rounded panels at `md+`, like `AddTransactionSheet`.
- [x] Touch-target audit across all screens (the `h-9`/`h-10` heights inherited
      from shadcn's desktop-web sizing are suspects on a large screen).

**Wave 2 polish (queued):**
- [x] Touch-target audit → every interactive element ≥44pt on tablet. ~35 targets got a tablet-only step (`md:h-11`, `md:w-11 md:h-11`, or `md:min-h-11 md:justify-center` on padded pills; `hitSlop` raised on two text/icon-only targets); phone sizes unchanged. `input`/`select` primitives get `md:h-11`. The `stats` header spacer is fine (the back button reaches 48pt via `hitSlop={4}`). Rows sized by content (settings rows, form rows, category grid) already clear 44pt. Representative cases added to `touchTargets.test.ts`. Switches are inside full-width tappable rows.
- [x] Adapt the remaining screens: `setting/*` (accounts, categories, configuration, currency, backup, help, passcode, components, feedback), `login.tsx`, `business/[id].tsx` and `people/[id].tsx` edge cases.
- [x] `BottomSheet.tsx` is dead code (zero importers) — already gone; no file by that name remains.
- [ ] FAB: stays screen-anchored. Moving it to the content-column edge needs JS inset math against the measured column width; only worth it if the on-device pass says the full-bleed FAB looks detached.

---

## Phase 4 — Backup + export/import

**Objective:** never lose data; get data out as xlsx/PDF; get it back in via import.

### 4.1 — Dependencies

- [ ] `npx expo install expo-file-system expo-sharing expo-document-picker`
- [ ] `npm i xlsx` (SheetJS, Hermes-compatible) · `npm i pdf-lib` · `npm i file-saver`? — file-saver not needed in RN; use `expo-file-system` + `expo-sharing` only.

### 4.2 — JSON backup / restore (Settings → Backup)

- [ ] **Backup:** store `exportState()` selector → build one JSON payload {version, exportedAt, accounts, categories, transactions, people, peopleTransactions, businesses, businessTransactions, settings} → write to `FileSystem.documentDirectory` → `Sharing.shareAsync` (native share sheet → Drive/WhatsApp/files).
- [ ] **Restore:** `expo-document-picker` → read file → validate `version` + shape → staged preview (counts per table) → confirm → transactional write through stores/services (all-or-nothing: on failure, leave data untouched).
- [ ] Passcode screen (`src/app/setting/passcode.tsx`): NOW make it persist (AsyncStorage, small hash — not security-grade, note it) since backup contains sensitive data. Wire the "require passcode to restore" checkbox if present.

### 4.3 — Excel export/import (xlsx)

- [ ] **Export:** current month / custom date range → `.xlsx` workbook with sheets: Transactions (date, type, amount, currency, category, subcategory, account, note), Accounts, People with balances.
- [ ] SheetJS: build workbook in memory → `XLSX.write(..., {type:'base64'})` → `expo-file-system` write → `expo-sharing` share.
- [ ] **Import:** document picker → `XLSX.read` → map columns (enforce the export header names) → validate rows → upsert through services. Show row-level errors (date/amount parse failures) before committing.

### 4.4 — PDF statements (pdf-lib)

- [ ] **Monthly summary PDF:** header (month, totals, top categories) + transaction table → share/save.
- [ ] **Per-person khata PDF** (People tab → person → statement): transactions list + accrued interest + **balance as of date** footer (ByajKhata parity) — the differentiator for lend/borrow.
- [ ] pdf-lib: build doc in pure JS, `save()` → base64 → write → share (same pattern as xlsx).

### Phase 4 — Acceptance

- [ ] Backup → wipe-path (or fresh install) → restore → identical data.
- [ ] xlsx export opens in Excel/Sheets; import round-trips (export → re-import → same numbers).
- [ ] PDFs generate for a month and a person; shareable via system sheet.
- [ ] Restore is validated before write (bad/mismatched file cannot corrupt current data).
- [ ] `npm run validate` green.

---

## Phase 5 — v2 Backlog (deliberately NOT scheduled)

Pick up only after Phases 0–4 ship and you've used the app for real. Schema runway already exists for all of these.

- [ ] **5.1 Budgets** per category/month (`budgets` table exists; `scheduled-runner` edge function exists for monthly rollover) → progress bars on Personal tab.
- [ ] **5.2 Recurring transactions** (salary, EMI) auto-insert (`recurring_transactions` exists; `scheduled-runner` already deployed).
- [ ] **5.3 Receipts/photos** per transaction (`attachments` table + storage policies exist) → camera/image picker → attach.
- [ ] **5.4 Net-wort view** (accounts + lend/borrow net) on Stats.
- [ ] **5.5 Offline-first:** local cache + sync queue (only after API is stable — it's real complexity).
- [ ] **5.6 Phone OTP login** — revisit ONLY if SMS cost is acceptable (~₹0.5–1 per OTP via TextLocal/Twilio) and you actually want it.
- [ ] **5.7 Real passcode security** (expo-secure-store + proper hash) once backups hold sensitive data.

---

## Open Items (tracked, low urgency)

- [ ] README fully up to date after Phase 1 (item 1.7; revisit after 3.4).
- [ ] `src/services/mock/` currently contains both `data/` and `services/` — confirm the final split during 0.3 so mock services mirror the interface seam 1:1.
- [ ] Verify `people_transactions` / `business_transactions` columns in `001_init_schema.sql` support interest fields; if missing, add a Phase-4/5 migration rather than squeezing into the mock model.
- [ ] Decide PDF in v1 vs. v1.1 by Week 4 — scope guardrail, not commitment.

---

## Definition of Done — every phase

- [ ] `npm run validate` green (type-check + full test suite)
- [ ] No dead code / no duplicate routes / no mock imports after cutover
- [ ] Every screen in the phase works on a device (Expo Go or dev build), dark + light theme
- [ ] Roadmap checkboxes updated + any new open items appended
- [ ] Small, focused commits with clear messages, pushed to `dev`

## Database log

- **2026-10-18:** applied `013_people_phone` and `014_resync_person_balance` on the live project. Root cause of the zero balances: the live `sync_person_balance` summed the pre-001 `'lent'/'borrowed'` types, while every row is `'credit'/'debit'`. Verification query: 0 mismatched people. Advisors: nothing new. Pre-existing: GraphQL table exposure, 5 SECURITY DEFINER RPCs, leaked-password protection off.
- **2026-10-18:** applied `015_restore_backup` and `016_attachments_transaction_owner`; RLS isolation PASS; advisors unchanged (16 unused-index infos, was 19). `restore_backup` runs under the 8 s `authenticated` statement timeout — very large restores may need batching.
- **CI:** single production project. `supabase-migrations.yml` (staging) removed; migrations and functions deploy behind the `production` environment approval with a dry run first. Run `supabase/scripts/reconcile_migration_history.sql` once before the first CI deploy.
