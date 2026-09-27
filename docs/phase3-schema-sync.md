# Phase 3.0/3.1 — Supabase Schema Sync & API Service Report

**Project:** `llkyvmrsadrwiawbfcyt` (`https://llkyvmrsadrwiawbfcyt.supabase.co`)
**Date:** 2026-09-27
**Owner:** backend-developer
**Scope:** `src/types/database.types.ts`, `src/services/api/**`, `src/features/*/api/**`, `supabase/**`, `docs/**`

---

## 1. Summary

| Area | Result |
|---|---|
| Live schema vs local migrations | Synced. Two live migrations were missing locally; both reconstructed as `005`/`006`. |
| Generated types | Regenerated from the live project (not hand-edited). |
| RLS | All 12 user-owned tables `ENABLE` + `FORCE`d, cached `(SELECT auth.uid())` policies, RLS columns indexed. |
| Security advisor | 1 exploitable finding found and fixed (5 `SECURITY DEFINER` trigger functions were callable by `anon`). |
| API services | 6 services + 3 feature API seams audited. 2 real defects fixed, 1 new profile-write surface added. |
| Tests | 571 passing / 571 total, 42 suites. 16 tests added by this task. |
| Type-check | Clean. |

---

## 2. Schema vs app-model discrepancy matrix

Legend: ✅ match · ⚠️ lossy / needs a mapper · ❌ app-only (no column) · ➕ DB-only (not modelled)

### 2.1 `accounts`

| App field (`src/types`) | Live column | |
|---|---|---|
| `id` | `id uuid` PK | ✅ |
| `name` | `name text` NOT NULL | ✅ |
| `type` | `type text` CHECK `cash\|bank\|credit\|wallet\|investment\|other` | ⚠️ text+CHECK, not an enum; `toAccount` coerces unknown → `other` |
| `balance` | `balance numeric(18,2)` | ✅ raw column, never recomputed from transactions |
| `currency?` | `currency text` NOT NULL DEFAULT `'USD'` | ✅ |
| `color?` | `color text` nullable | ✅ |
| `isActive?` | `is_active boolean` NOT NULL DEFAULT `true` | ✅ |
| `pending?` | — | ❌ mock-only, dropped on write |
| `creditLimit?` | — | ❌ mock-only, dropped on write |

### 2.2 `categories`

| App field | Live column | |
|---|---|---|
| `id`, `name`, `icon`, `color` | `id`, `name`, `icon`, `color` | ✅ |
| `type` | `type text` CHECK `expense\|income\|transfer` | ⚠️ coerced to `expense` when unknown |
| `parentId?` | `parent_id uuid` self-FK, `ON DELETE SET NULL` | ✅ tree source of truth |
| — | `user_id uuid` nullable | ➕ `NULL` = system default (seeded), readable by every user |
| — | `position integer` NOT NULL DEFAULT `0` | ➕ sort order within a level |
| — | `deleted_at timestamptz` nullable | ➕ soft delete; delete sets it and reparents children |

### 2.3 `transactions`

| App field | Live column | |
|---|---|---|
| `id`, `description`, `amount` | `id`, `description`, `amount` | ✅ |
| `type: 'income' \| 'expense'` | `type text` CHECK `income\|expense\|transfer` | ⚠️ app type is 2-valued; DB has `transfer`; mapper coerces `transfer` → `expense` (**lossy, intentional**) |
| `category: string` | `category_id uuid` FK | ⚠️ app stores the **name**, DB stores the **id**; `list()` joins `categories(name)` |
| `account: string` | `account_id uuid` NOT NULL FK | ⚠️ same — joined from `accounts(name)` |
| `date: 'YYYY-MM-DD'` | `occurred_at timestamptz` | ⚠️ mapper slices `.slice(0, 10)`; instant is preserved in the DB |
| — | `status text` CHECK, `is_deleted boolean`, `note`, `attachment_path`, `created_at`, `updated_at` | ➕ not modelled |

### 2.4 `people`

| App field | Live column | |
|---|---|---|
| `id`, `name`, `note?` | `id`, `name`, `note` nullable | ✅ |
| `balance` | `balance numeric` — **maintained by the `sync_person_balance` trigger** (`SUM(credit) − SUM(debit)`) | ⚠️ positive = *the person owes you*. The mock seed had the opposite sign for person-1 (+850 vs −850). |
| `transactionCount` | `transaction_count integer` — trigger-maintained | ✅ |
| `interestRate?` | — | ❌ **mock-only** (ByajKhata). See §5. |

### 2.5 `people_transactions`

| App field | Live column | |
|---|---|---|
| `id`, `personId`, `description`, `amount` | `id`, `person_id`, `description`, `amount` | ✅ |
| `type: 'credit' \| 'debit'` | `type text` CHECK | ✅ |
| `date` | `occurred_at timestamptz` | ⚠️ slice |
| `category?: 'principal' \| 'interest'` | — | ❌ **mock-only** (see §5) |
| `balanceAfter?` | — | ❌ **mock-only** — recomputed client-side from the running balance |

> Asymmetry worth noting: `business_transactions.category` **does** exist; `people_transactions.category` does not.

### 2.6 `businesses` / `business_transactions`

| App field | Live column | |
|---|---|---|
| `Business.*` (id, name, type, description?, monthlyIncome, totalIncome, transactionCount, lastActivity, createdAt, isActive) | `id`, `name`, `type` CHECK, `description`, `monthly_income`, `total_income`, `transaction_count`, `last_activity`, `created_at`, `is_active` | ✅ all present, but **denormalized and trigger-maintained** by `sync_business_stats` — do not write them directly. |
| `BusinessTransaction.category?` / `.notes?` | `category text` / `notes text` nullable | ✅ (unlike the people equivalent) |

### 2.7 `profiles`

| App field (`User`) | Source | |
|---|---|---|
| `id` | `profiles.id` = `auth.users.id` | ✅ |
| `name` | `profiles.full_name` | ⚠️ falls back to OAuth `user_metadata.full_name`, then the email local part |
| `email` | `auth.users.email` — **not** a `profiles` column | ⚠️ |
| `createdAt` | `auth.users.created_at` — **not** a `profiles` column | ⚠️ previously hard-coded to `''`; fixed in `toUser()` |
| — | `avatar_path`, `currency`, `timezone`, `locale`, `metadata jsonb` | ➕ now writable via `apiUserService.updateProfile()` |

### 2.8 "Enum" representation

There are **no Postgres enums**. Every domain is `text` + `CHECK`, so generated types are `string` and narrowing happens in mappers:

| Column | Domain |
|---|---|
| `accounts.type` | cash, bank, credit, wallet, investment, other |
| `categories.type` | expense, income, transfer |
| `transactions.type` | income, expense, transfer |
| `businesses.type` | salary, business, freelance, investment, rental, other |
| `business_transactions.type` | income, expense |
| `people_transactions.type` | credit, debit |
| `transactions.status` | pending, completed, failed |
| `budgets.period` | weekly, monthly, yearly |
| `audit_logs.operation` | INSERT, UPDATE, DELETE (uppercase) |

---

## 3. Schema work performed

### 3.1 Types regenerated

`src/types/database.types.ts` was regenerated from the live project (Supabase MCP; the local CLI is not installed). **No table column or relationship changed.** The diff is:

- `PostgrestVersion` `"14.4"` → `"14.5"`.
- Added the `Functions` block that the previous hand-maintained file omitted:
  `get_dashboard_stats`, `get_monthly_spending`, `get_people_summary`, `get_spending_trend`, `recalculate_account_balance`.
- Generator helper generic formatting updated to the current emitted form.

### 3.2 Local migration history back-filled

The live database had two migrations with no local file. Both were reconstructed **from verified live state** and are idempotent, so re-running them against the live project is a no-op.

| New file | Reconstructs | Verified live state |
|---|---|---|
| `supabase/migrations/005_fix_search_path_and_missing_fk_indexes.sql` | `20260313171913` | `handle_updated_at` is `SECURITY DEFINER` + `search_path=public`; 4 FK indexes exist |
| `supabase/migrations/006_realtime_replica_identity.sql` | `20260313172550` | all 12 tables report `relreplident = 'f'` |

`005` adds the four foreign-key indexes Postgres does not create for you — `transactions.category_id`, `budgets.category_id`, `recurring_transactions.account_id`, `recurring_transactions.category_id` — and pins `search_path` on `handle_updated_at`, which `001` created without it.

`006` extends `REPLICA IDENTITY FULL` to the 7 tables `001` missed, so realtime UPDATE/DELETE subscribers receive a populated `old_record` instead of an empty one.

Ordering note: live ran the category seed (`20260926093200`, local `004`) *after* `005`/`006`, whereas file order applies it before. Neither `005` nor `006` depends on seed rows, so both orders converge on the same schema.

### 3.3 Security fix — applied to the live project

Applied to the live project as two migrations, one per fix attempt — the local files mirror that exactly:

| Local file | Live migration name | |
|---|---|---|
| `007_revoke_trigger_function_execute.sql` | `revoke_trigger_function_execute` | first attempt — `PUBLIC` only, **did not fix it** |
| `008_revoke_trigger_function_execute_roles.sql` | `revoke_trigger_function_execute_roles` | completes the fix by name |

**Finding:** five `SECURITY DEFINER` functions that exist only as *trigger* functions were callable by an **unauthenticated** caller via `/rest/v1/rpc/<fn>`:

`handle_new_user`, `handle_updated_at`, `log_audit_event`, `sync_person_balance`, `sync_business_stats`

**Root cause worth recording:** `REVOKE … FROM PUBLIC` was **not sufficient** on the first attempt. Supabase applies `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role`, so each function carries *explicit* `anon=X` / `authenticated=X` ACL entries. All three roles must be revoked. Verified: the first apply reported success while `has_function_privilege('anon', …)` still returned true.

Result after the fix:

| Function | `anon` | `authenticated` | `service_role` |
|---|---|---|---|
| 5 trigger functions | ❌ | ❌ | ✅ |
| 5 read-model RPCs | ❌ | ✅ | ✅ |

All 20 app triggers remain attached and enabled (`tgenabled = 'O'`). Trigger invocation is not privilege-gated, so the revoke cannot break them. Advisor lint `anon_security_definer_function_executable` cleared (5 → 0) and `authenticated_security_definer_function_executable` dropped 10 → 5.

### 3.4 RLS verification (catalog-level)

All 12 tables: `ENABLE` + `FORCE`d, every policy uses the cached `(SELECT auth.uid())` form, and the RLS column is indexed (`profiles.id` via its primary key). `categories` additionally allows read of `user_id IS NULL` system rows and scopes writes to the owner. `audit_logs` is read-only (`FOR SELECT`). Storage policies: 11 policies across `avatars` / `attachments` / `exports`, all owner-scoped via `storage.foldername(name)[1] = auth.uid()`, plus a public read on `avatars` only.

**Not verified:** cross-user isolation with a real second authenticated account (no second test user was provisioned — see §7).

### 3.5 Advisors deliberately not actioned

| Advisor | Count | Why not |
|---|---|---|
| `pg_graphql_anon_table_exposed` | 12 | Supabase's default grants `SELECT` to `anon`. RLS is forced, so no rows are readable, and revoking would break the anon-key auth flow the app depends on. |
| `pg_graphql_authenticated_table_exposed` | 12 | The app needs `authenticated` `SELECT`. |
| `authenticated_security_definer_function_executable` | 5 | Intentional — the read-model RPCs. Each scopes its own rows with `(SELECT auth.uid())`. |
| `auth_leaked_password_protection` | 1 | A Supabase **Auth dashboard** setting, not expressible in SQL. Should be enabled by the project owner. |

---

## 4. API service audit (Phase 3.1)

Contrary to the original task brief, `src/services/api/*` and the three feature API seams were already implemented in commits `2256242` / `3d26271`. This pass verified them against the roadmap and fixed what was wrong.

### 4.1 Defects fixed

1. **`getByMonth` dropped the last day of every month** — `src/features/personal/api/personalApi.ts`
   The upper bound was `new Date(y, m + 1, 0)`, which resolves to the last day **at 00:00 local**. Since the service filters `occurred_at <= endDate`, every transaction later that day fell outside the window — the month totals screen silently lost the 28th–31st. Now derived from the first instant of the following month, extracted as a pure exported `getMonthRange()` and covered by 5 regression tests (31-day, 30-day, leap February, December rollover, and the exact `> last day start` assertion that fails against the old code).

2. **`User.createdAt` was always `''`, and `User.name` ignored OAuth metadata** — `src/services/api/userService.ts`
   The old private `currentUserFromProfile()` hard-coded `createdAt: ''` and only read `profiles.full_name`, so a Google user whose profile row was not yet synced got an empty display name. Replaced by an exported, tested `toUser(authUser, profile)` mapper with a documented precedence chain: `profiles.full_name` → `user_metadata.full_name` → email local part. `signIn` now shares this mapper.

### 4.2 Added

**`apiUserService.updateProfile()`** — PHASE3.md explicitly listed "Profile editing … read-side only" as *not covered*. This closes it:

- Accepts `{ fullName?, avatarPath?, currency?, timezone?, locale? }`; writes only the supplied fields and skips the round trip entirely when nothing is supplied.
- Scoped by `.eq('id', authUser.id)`; the forced `profiles_owner` RLS policy is the real guard.
- Returns the updated `User`; surfaces `PGRST116` → `NOT_FOUND` and `42501` → `FORBIDDEN` through the existing `toServiceError` mapping.
- The input type lives in the service file, not `src/services/types.ts` — `IUserService` is a frozen contract and the profile surface is additive.

> **Deviation, deliberate:** ROADMAP 3.1 names a `me()` read. `getCurrentUser()` *is* that read — it is the `IUserService` member — so no second alias was added. Adding one would be exactly the duplicate/renaming the roadmap's own "no compatibility layers" rule forbids.

### 4.3 Verified correct, no change needed

- **Joins:** `list()` selects `category:category_id(name), account:account_id(name)`; mappers fall back to `''` when a relation is null.
- **Category tree:** parent/child read from `parent_id` with `position` ordering; system rows (`user_id IS NULL`) flagged `isSystem` and read-only.
- **People settle-up:** `balance`/`transaction_count` are trigger-maintained, so the service never writes them; `balanceAfter` is derived client-side.
- **Business stats:** read from the denormalized trigger-maintained columns.
- **Error taxonomy:** all services route failures through `toServiceError` and the `ServiceError` constructors; no raw PostgREST error escapes.
- **No service-role key** anywhere in client code; no `fetch` wrapper introduced.

### 4.4 Open finding — needs a decision, not a silent fix

`transactions.is_deleted` is filtered by **every** read (`list()`, `getById`, and all five RPCs) and drives four partial indexes, but `ApiTransactionService.delete()` performs a **hard** delete and never writes the column. PHASE3.md documents the delete policy for categories (soft) and accounts/businesses (cascade) but is silent on transactions.

Visible behaviour would be identical if this became a soft delete (reads already exclude the row), and it would additionally preserve `attachments` rows and the `audit_logs` trail. **Left unchanged pending an explicit decision**, since it alters user-visible delete semantics.

### 4.5 Pre-existing dead code (out of my file ownership)

`src/services/api/client.ts` is a standalone `fetch` wrapper that nothing imports. It is re-exported from `src/services/api/index.ts` **and** from `src/services/index.ts` — the latter is outside my allowed paths, so removing it requires a one-line change in a file I do not own. ROADMAP 3.4 already schedules mock-service deletion; this wrapper should be removed in the same pass.

---

## 5. People interest — blocked by ownership, not by design

`Person.interestRate`, `PersonTransaction.category` (`principal | interest`) and `balanceAfter` exist in the app types and the mock seed but have **no column** in the database, and `src/services/types.ts` documents interest as mock-only.

The services therefore accept and drop `interestRate` (documented in `peopleService.ts`), and no interest entry can be persisted or listed. Persisting it requires, together:

1. an additive migration (`people.interest_rate numeric`, `people_transactions.category text CHECK (category IN ('principal','interest'))`, plus an index and a `sync_person_balance` update),
2. a change to `src/services/types.ts`, and
3. a change to the people stores to stop discarding it.

Steps 2 and 3 are outside this phase's ownership. **No migration was applied for this** — flagging rather than half-implementing.

---

## 6. Verification

```
npm test          → Test Suites: 42 passed, 42 total
                    Tests:      571 passed, 571 total   (0 skipped, 0 failed)

npm run type-check → clean, no errors
```

> Counts include the concurrent UI work that landed alongside this task
> (`seamParity` / business-flag tests and a `ContentColumn.tsx` fix that was
> briefly failing type-check mid-task). The API-focused subset is
> `npx jest src/services/api/__tests__ src/features/personal/api/__tests__`
> → 4 suites, 54 tests passing.

New/changed test files (this task):

| File | Tests |
|---|---|
| `src/services/api/__tests__/mappers.test.ts` | +5 `toUser` mapper cases |
| `src/services/api/__tests__/userService.test.ts` | 9 (new file) — `getCurrentUser`, `getById`, `updateProfile` |
| `src/features/personal/api/__tests__/personalApi.monthRange.test.ts` | 7 (new file) — month bounds + `getByMonth` wiring |

---

## 7. Not verified / recommended follow-ups

1. **Cross-user RLS isolation** — catalog-level checks only. Provisioning a second test user and asserting that user B cannot read user A's rows through the client was out of scope here.
2. **Enable leaked-password protection** in Supabase Auth settings.
3. **Decide the `transactions.is_deleted` policy** (§4.4).
4. **Remove `src/services/api/client.ts`** together with its re-export in `src/services/index.ts` (§4.5).
5. **People interest** needs the three-part change in §5 before the ByajKhata interest feature can be real.
6. **Reconcile the mock seed's person-1 balance sign** (+850 vs the DB's −850) so mock and real mode agree.
