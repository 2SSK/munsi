# Phase 3 — Supabase API integration

## What this phase delivers

Real data access backed by the Supabase project. The app still runs in **mock
mode by default** (see "Enabling real mode" below), but every feature API now
has a working real branch pointing at the Supabase Postgres schema from
`supabase/migrations/001_init_schema.sql`.

### New / rewritten modules

| Path | What |
|---|---|
| `src/services/api/supabaseUtils.ts` | Shared helpers: `toServiceError` (PostgREST error → domain `ServiceError`), `requireUserId`, `escapeLike` |
| `src/services/api/transactionService.ts` | Full CRUD + filters for `transactions` (account name→id resolution, category id passthrough) |
| `src/services/api/accountService.ts` | Full CRUD for `accounts` (6 types, `currency` default `USD`) |
| `src/services/api/categoryService.ts` | Full CRUD for `categories` (system rows read-only; delete = soft-delete + reparent children) |
| `src/services/api/peopleService.ts` | Full CRUD for `people` + `people_transactions` (creditor/debtor/settled filters) |
| `src/services/api/businessService.ts` | Full CRUD for `businesses` + `business_transactions` |
| `src/services/api/userService.ts` | `signIn` / `signOut` / `getCurrentUser` / `isAuthenticated` |
| `src/services/api/index.ts` | Barrel re-exporting all services + mappers + helpers |
| `src/services/types.ts` | Seam interfaces: `ITransactionService`, `IAccountService`, `ICategoryService`, `IPeopleService`, `IBusinessService`, `IUserService` + entity/DTO types |
| `supabase/seed/seed_demo_data.sql` | Idempotent demo data (see "Seeding") |

### Feature API wiring

- `src/features/personal/api/personalApi.ts` — real branches for transactions,
  accounts and categories.
- `src/features/people/api/peopleApi.ts` — real branches for people + transactions.
- `src/features/business/api/businessApi.ts` — real branches for businesses + transactions.

Each file keeps its `USE_MOCK_MODE` constant; the mock branches and mock data
are untouched.

## Enabling real mode

1. Provide the environment variables (already used by the Supabase client):

   ```bash
   EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   # optional MCP/proxy URL + key, preferred when set:
   EXPO_PUBLIC_SUPABASE_MCP_URL=...
   EXPO_PUBLIC_SUPABASE_MCP_ANON_KEY=sb_publishable_...
   ```

2. Flip the single seam flag (Phase 3.2):

   ```bash
   EXPO_PUBLIC_USE_API=true
   ```

   Each feature api's `USE_MOCK_MODE` const derives from `useApi`
   (`src/config/index.ts` reads the env var), so the store layer's
   refetch-after-mutate semantics and the api layer's mock↔real data source
   switch flip **together** — one env var controls the whole seam.

3. (Legacy auth flag, unrelated to data) `src/services/index.ts` prefers the
   API implementation whenever `EXPO_PUBLIC_USE_MOCKS !== 'true'`.

4. Restart the Expo dev server (`npm start -- --clear`) so env vars are read.

### Staged per-feature rollout (optional, ahead of the global cutover)

Temporarily hardcode the api layer const for **one** feature:

```ts
// src/features/personal/api/personalApi.ts
const USE_MOCK_MODE = false;   // ← personal only, others stay on mocks
```

Do NOT flip the store lever (`usePersonalApi`) alone — it is a pure re-export
of `useApi` and flipping it without the api const would desync store semantics
from the data source.

## Seeding demo data

Run migrations first, then seed for an existing auth user:

```bash
# 1. apply schema (hosted or local)
npx supabase db push   # hosted
# -- or local --
supabase start && supabase db reset

# 2. grab an auth user id (from Supabase dashboard -> Authentication -> Users),
#    then seed:
psql "$DATABASE_URL" \
  -v user_id="<replace-with-uuid>" \
  -f supabase/seed/seed_demo_data.sql
```

The seed is idempotent (`ON CONFLICT (id) DO NOTHING`, fixed ids). It creates:

- **6 accounts** mirroring `src/services/mock/data/accounts.ts` (INR currency),
- **26 categories** (7 expense parents + leaves + 3 income + 1 transfer) — a
  representative subset of the app's ~43-node mock tree,
- **21 transactions** (the 20 rows from `data/transactions.ts` + 1
  `type='transfer'` row),
- **5 people** whose trigger-derived balances match the mock totals exactly
  (Alice +850, Bob −1200, Carol +2500, David −500, Eve 0),
- **5 businesses** whose trigger-derived `total_income`/`transaction_count`/
  `last_activity` match `businessApi.ts` mock totals exactly
  (42000 / 21600 / 5400 / 222000 / 15000).

> The seed targets the exact schema in `001_init_schema.sql`. If the schema
> changes (e.g. new NOT NULL columns), re-run the seed against a fresh branch.

## Behavioural discrepancies (real vs mock) — expected

These are deliberate and safe, but worth knowing:

1. **`transfer` type → `expense`.** The app's `Transaction` type has no
   `transfer`; the real API maps DB `transfer` rows to `expense` client-side
   (lossy). Seed txn `...0510` demonstrates this.
2. **Store filter mismatch.** `personalStore.ts` ~lines 898–904 filters by the
   *selected account id* while the UI/API pass account *name*; in real mode
   accounts carry inline names (HDFC Savings ↔ `acc-001` ids match), so the
   filter still works; if an account is renamed this filter breaks silently.
3. **`002_rpcs` views** (`get_people_summary`, `get_business_summary`) use
   `'lent'/'borrowed'` while 001's `people_transactions.type` CHECK is
   `('credit','debit')` — the two migrations disagree. People reads go through
   direct table queries, not the views, so no runtime impact.
4. **Mock-only fields at the app layer** (columns exist — values are never
   written/read by the API): `people.interest_rate`,
   `people_transactions.balance_after` + `category`,
   `accounts.pending` + `credit_limit`. Counter-example worth noting:
   `business_transactions.category` is a real TEXT column and the seed fills
   it, but the API deliberately drops it (the seam has no category field) —
   so it reads as effectively mock-only too.
5. **Row counts differ** between mock files and seed (seed uses representative
   sets; e.g. Bob Smith has 4 rows vs 12 in the mock file). Balances/totals
   match.
6. **`Account.balance` maintenance.** Accounts carry a raw `balance` column;
   nothing in 001 recomputes it from transactions. The API reads/writes it
   verbatim, exactly like the mock.
7. **Category delete is a soft delete** (`deleted_at`), account delete
   **cascades** to its transactions, business delete cascades to its
   transactions. Mock mode deleted them fully in memory.
8. **System categories vs user categories.** DB has many `user_id IS NULL`
   categories (seeded) readable by everyone via RLS; creating a category with
   the same name creates a second one. No dedup logic (documented limitation).
9. **`incomeSources` dates.** Mock `incomeSources.ts` uses `'Jan 15, 2025'`
   strings; real businesses use ISO dates. Screens parse both.
10. **Currency.** `accounts.currency` defaults to `USD` in 001; the seed
    explicitly uses `INR` to match the app's INR formatting.

## Not covered in this phase

- Profile editing (avatar upload, full_name updates) — read-side only.
- Real-time subscriptions (Supabase Realtime channels) — the
  `useRealtimeTransactions` pattern exists in AGENTS.md but is not wired.
- Backend paging for transaction lists (client `range()` cap at 500).
- CI/dev-ops around Supabase (RPC security definer audit below).

## Verification

```bash
npm run type-check
npm test -- src/services
```

Tests added under `src/services/api/__tests__/`:

- `supabaseUtils.test.ts` — PostgREST error code mapping (`PGRST116` → 404,
  `42501` → 403, unique violation → 409, FK/check → 400, network → 503), and
  `escapeLike` escaping.
- `mappers.test.ts` — pure mapper behaviour for `toTransaction`,
  `toAccount`, `toCategory`, `toPerson`, `toPersonTransaction`,
  `toBusiness`, `toBusinessTransaction` (type coercion, system-category flag,
  null/optional handling).

> Note: the service modules import the Supabase client at module load, so the
> mapper tests mock `@/services/supabase/client` at top level.