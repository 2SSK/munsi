# Performance: cache-first data

Goal: "instead of seeing loading screens I want to see data in milliseconds".
This doc has the profile taken before the change, what changed, the numbers
measured in Jest, and how to measure on a device.

---

## 1. Profile (before)

Read from the stores (`src/features/{personal,people,business,categories}/stores`),
the feature APIs and `src/services/api/*` at `a8379e6`.

### Every request cost two round trips

`requireUserId()` (`services/api/supabaseUtils.ts`) called
`supabase.auth.getUser()`, which is a **network call** to `/auth/v1/user`. Every
list and every write awaited it **before** sending its own query, so each call
took at least 2 sequential RTTs. On a 150 ms mobile RTT, the fastest possible
list was about 300 ms.

### What each screen fetched on mount

| Screen | Fetch on mount | Queries (+ getUser each) | Notes |
|---|---|---|---|
| Launch | nothing cached except `accounts` (personalStore) | – | every tab started empty |
| Personal tab | `fetchAll`: **all** transactions (with `categories(name)` + `accounts(name)` embeds), accounts, categories | 3 (+3) | spinner while `isLoading` and the month is empty |
| Stats | `fetchAll` if no categories, `fetchPeople` if no people | 0–5 (+0–5) | full-screen spinner when stores are empty |
| People tab | people list + **every** ledger row (`listLedgerRows`) | 2 (+2) | spinner when the list is empty |
| Person detail | `fetchPerson` (= `getById`: person **and** the full ledger) + `fetchTransactions` (the ledger **again**) | 3 (+3) | the ledger was downloaded twice |
| Hisaab tab | businesses + **all** business transactions (`select *`) | 2 (+2) | `{isLoading ? spinner : list}`: **the list was blanked on every visit**, even with data |
| Business detail | `fetchAll` again + `useCategories` fetch | 3 (+3) | |
| Settings → Accounts | on **every focus**: accounts + **all** transactions | 2 (+2) | balances were recomputed from the full history |
| Create/edit transaction | accounts + categories on mount, categories again on focus | 3 (+3) | |
| Categories (feature) | `useCategories` fetched on every mount of every consumer | 1 (+1) each | persisted with zustand `persist` under one **non-user-scoped** key |

### Full history vs ranged

Transactions were always fetched **in full** (`personalApi.transactions.list()`
with no range), because account balances and month-over-month stats were
computed client-side from every row. Business transactions and the people
ledger (`listLedgerRows`) were also fetched in full.

All three were **unpaged**. Hosted PostgREST caps a response at `max_rows`
(1000 by default on Supabase), so past 1000 rows the lists were silently cut
off **and balances were wrong**.

### Refetch storms after writes

| Write | Requests after the write itself |
|---|---|
| Personal create/update/delete transaction | full-history refetch (+getUser). A transfer is 2 creates, so 2 full refetches. A create was getUser → account lookup → insert → getUser → full list, about 5 sequential RTTs. |
| Account create/delete, category create/update/delete | full list refetch |
| People ledger create/update/delete, interest accrual | `refetchAfterWrite`: ledger, then person (which fetches the ledger again), then people list + every ledger row. About 5 queries + 5 getUser, **sequential**, so 8–10 RTTs. |
| Person create/update/delete | people list + every ledger row |
| Business transaction create/update/delete | all business transactions; delete business refetched both lists |

### Spinners

Personal list (empty month during the load), Stats (full screen), People list,
Person detail (person + ledger), Hisaab (**always**, even with data), Business
detail, Settings → Accounts (no accounts yet). Apart from accounts, nothing
survived a restart, so every cold start showed these spinners.

---

## 2. What changed

### Cache-first (stale-while-revalidate)

- **`src/shared/utils/persistedCache.ts`**: one small helper.
  `createPersistedCache({ name, version })` gives a per-user, versioned,
  debounced (300 ms) AsyncStorage cache. The key is
  `munsi:cache:<name>:v<version>:<userId>`, and the envelope repeats the
  userId and version. `bindStoreCache(store, cache, { userId, select, apply, watch })`
  hydrates a zustand store once and mirrors **data slices only** (never
  loading/error flags, never optimistic `temp_` rows). It also never applies
  the cache over data that landed first.
- Every store defines its cache next to its state (`personalCache`,
  `peopleCache`, `businessCache`, `categoriesCache`, each with
  `select*/apply*/watch*`):
  - personal: transactions window (capped at about 6 months), accounts,
    categories (icon component dropped and re-resolved from `iconName`),
    `accountNet`, `loadedFrom`;
  - people: people, `netByPerson`, and the ledgers of the **10 most recently
    opened** people (`recentPersonIds`);
  - business: sources + transactions;
  - categories tree.
- The old accounts-only cache in personalStore was migrated onto the helper.
  The categories store dropped zustand `persist`, whose `munsi:categories` key
  wasn't user-scoped. Both legacy keys are deleted on sign-out.
- **`src/providers/DataCacheGate.tsx`** (inside `AuthGate` in `_layout.tsx`):
  for a signed-in user it binds and hydrates every store, holding the first
  paint for at most **300 ms** (it renders `null`, so there's no spinner
  flash). Then it starts the preload.
- Background revalidation never sets the loading flags. `isLoading*` is only
  true when there is nothing to show: a truly empty first load, or an older
  month the user just navigated to (`isLoadingOlder`). Hisaab now spins only
  with an empty list.
- Sign-out: `clearUserData()` in `AuthProvider` also calls
  `clearAllStoreCaches()` (`providers/data/clearCaches.ts`). That clears every
  `munsi:cache:*` key, cancels pending debounced writes, and removes the legacy
  keys. A direct account switch keeps only the incoming user's cache.
- Stores also drop responses that started before a `reset()`, so a slow
  request can't put the previous user's data back after sign-out.

### Preload + de-duplication

- `preloadAllStores()` (`providers/data/storeCaches.ts`) runs personal
  `fetchAll`, people `fetchPeople`, business `fetchAll` and the category tree
  in parallel, once per sign-in or launch.
- `src/shared/utils/inflight.ts`: each store de-duplicates in-flight requests
  by key. When the preload, a tab's mount effect and a focus effect ask for the
  same data at once, they share one HTTP request. `apiCategoryService.list` is
  de-duplicated too: the personal store and the categories feature list the
  same table on launch.
- `requireUserId()` now reads the **local session** (no network) and falls
  back to `getUser()` only without one. RLS still verifies the JWT on the real
  request.

### Ranged queries

- `src/features/personal/utils/transactionWindow.ts` (pure, tested):
  - The store holds `[loadedFrom, ∞)`. The first load and every revalidation
    fetch the **head window**: the current month + the previous 2, open-ended
    so future-dated rows are included.
  - Navigating back (`setSelectedMonth` → `ensureMonthLoaded`) fetches only the
    gap down to 2 months before the selected one. The previous month is always
    loaded, for Stats deltas.
  - `mergeRange` replaces exactly the rows inside a fetched range, so
    server-side edits and deletes converge and optimistic rows survive.
  - Older months that are already loaded are re-checked quietly, one month at
    a time.
  - Range bounds are UTC midnights because `Transaction.date` is the UTC slice
    of `occurred_at`.
- All-time aggregates stay correct without the history:
  - **`accountNet`** (Σ signed amounts per account) comes from the new
    `account_balance_deltas()` RPC. Balances are `opening + net`
    (`balanceFromNet`, `useComputedBalance`, `useAccountsWithBalances`, the new
    `useAccountBalanceMap` used by the transaction form). Until migration 018
    is applied, the client falls back to light rows (4 columns, no joins,
    paged) and nets them locally.
  - **`netByPerson`** comes from `person_net_balances()`. Until 018 is applied,
    it falls back to the (now paged) ledger rows.
- Columns:
  - the transactions list dropped the unused `categories(name)` embed;
  - business lists select only the mapped columns instead of `*`;
  - the person detail fetches the person row only (`peopleApi.getPerson`), so
    the ledger is no longer downloaded twice.
- Every unbounded list pages past `max_rows` (`fetchAllPages`): transactions,
  business transactions, ledger rows, and the balance fallback.

### Writes patch instead of refetching

- **Personal:**
  - create/update/delete patches the row in place (`upsertTransaction`, which
    keeps newest-first order);
  - `accountNet` moves by the row's delta (`netAfterReplace`), and rollback
    applies the inverse;
  - one `account_balance_deltas()` re-check runs 1.5 s after writes go quiet.
    An aggregate that raced a write is discarded, because the deltas already
    hold the right numbers;
  - bulk import (`refetch: false`) skips the re-check;
  - transfers are correct because each leg carries its own delta;
  - account and category writes keep the server row, and deleting an account
    drops its cascaded rows locally.
- **People:**
  - after a ledger write the server row is already in the ledger, which is the
    person's whole history, so balance, count and net are derived locally;
  - if the ledger wasn't loaded *before* the write, only that person's ledger
    and row are refetched;
  - person writes keep the server row.
- **Business:**
  - the server row is upserted, and stats are derived from the rows;
  - a per-business fetch now replaces only that business's rows. It used to
    replace the whole list.

### Storage

- Receipt photos are compressed before upload
  (`services/api/imageCompression.ts`, wired into
  `ApiAttachmentService.upload`, which `attachmentSync` uses):
  - the long side is capped at **1600 px**, re-encoded as **JPEG q0.7**;
  - PDFs pass through;
  - any failure uploads the original;
  - the **10 MB guard** still applies to the file actually uploaded.

  Expect a 3–12 MB camera photo to become about 150–400 KB.
- **Row compression is not needed:** Postgres TOAST already compresses
  `text`/`jsonb` values over ~2 KB (pglz/lz4) and moves them out of line. Munsi
  rows are small (a transaction row is a few hundred bytes, and `metadata` is
  tiny). The real storage wins are the receipt images above and indexes.
- **Indexes:** no new index is needed. `idx_transactions_user_occurred_at
  (user_id, occurred_at DESC) WHERE NOT is_deleted` (001) serves the windowed
  list and the aggregate's user filter. `idx_people_transactions_user_id`
  (001) serves `person_net_balances()`.

  The advisor reports **16 unused-index infos** (ROADMAP, 2026-10-18). I
  couldn't query the project from here. Likely candidates from the schema vs.
  app queries:
  - `idx_transactions_type_status`: nothing filters on `status`;
  - `idx_transactions_category`: overlaps `idx_transactions_category_id` (005);
  - the `recurring_transactions` / `budgets` indexes: features not built;
  - `idx_audit_logs_table`;
  - `idx_businesses_user_type`: the type filter is unused by screens.

  Each unused index costs write amplification and disk. Confirm before
  dropping (stats reset on restarts, and this change alters query patterns):

  ```sql
  SELECT relname, indexrelname, idx_scan, pg_size_pretty(pg_relation_size(indexrelid))
  FROM pg_stat_user_indexes WHERE schemaname = 'public' ORDER BY idx_scan, relname;
  ```

### Request counts (after)

| Moment | Before | After |
|---|---|---|
| Cold launch → all tabs warm | ~10 queries + ~10 getUser, full history ×3, tabs fetched only when opened | **8–9 queries in parallel, 1 RTT each, no getUser**: window, accounts, categories (shared), balances RPC, people, net RPC, businesses, business txns. Data paints from the cache first. |
| Switch tab after launch | 2–6 requests + spinner | 0 visible waits. The mount revalidates in the background or joins the preload. |
| Open a recently viewed person | 3 queries + 3 getUser + spinner | ledger + person row in the background, painted from the cache |
| Add a personal transaction | ~5 sequential RTTs incl. full-history refetch | account check + insert (2 RTTs), + 1 tiny aggregate 1.5 s later |
| Add a ledger entry (person) | ~8–10 sequential RTTs | **1** (the insert) |
| Add a business transaction | insert + full list | **1** (the insert) |
| Settings → Accounts focus | accounts + full history | accounts + 1 aggregate |

---

## 3. Measured (Jest / jsdom)

`src/providers/__tests__/storeCaches.test.ts` (`[perf-bench]` lines) and
`src/providers/__tests__/storeCaches.test.ts › preloadAllStores`:

| Scenario | Result |
|---|---|
| Cached first data, 300 transactions (52 KB cache) | **2.0 ms** (hydrate + apply all stores) |
| Cached first data, 2000 transactions (353 KB cache) | **3.0 ms** |
| Network first data (one simulated 150 ms RTT, parallel requests, no getUser) | 151–153 ms |
| Same, old path (getUser + query sequential, full history) | ≥ 2 RTT = **≥ 300 ms** plus payload |
| Launch preload while the tabs also mount | **9** requests total (each dataset once) |

Caveats: the Jest AsyncStorage mock is in-memory. On a device the read goes
through the native module (SQLite on Android, files on iOS), typically
**5–30 ms** for a few hundred KB, which is still far below one network RTT.
JSON parse cost scales with cache size, and the transaction cache is capped at
about 6 months.

---

## 4. Measuring on a device

The app logs dev-only timings (`src/shared/utils/perfMarks.ts`, no-ops when
`__DEV__` is false), measured from JS start:

```
[perf] cache:hydrated +41ms (tookMs=12, stores=personal+people+business+categories, rt=…)
[perf] personal:first-data +58ms (source=cache, rows=212, rt=…)
[perf] preload:done +690ms (tookMs=630, rt=…)
```

1. **Rebuild the dev client.** `expo-image-manipulator` is a native module:
   `npx expo run:android` / `npx expo run:ios`, or an EAS dev build. Then
   `npx expo start`.
2. **Apply migration 018** (see below). Without it everything works on the
   fallbacks, but balances and nets are heavier.
3. **Network-first number:** sign out, sign in. The caches are wiped, so the
   first launch is `source=network`. Note `personal:first-data`.
4. **Cache-first number:** kill the app (swipe away) and relaunch. Note
   `cache:hydrated` and `personal:first-data` (`source=cache`).
5. Repeat 3–4 a few times and on mobile data, then take the median. The gap
   between `personal:first-data` and `preload:done` is the network time you
   no longer wait for.
6. For a before baseline, run the previous build (`a8379e6`) and time from
   launch to the list being visible (a screen recording at 60 fps is enough).
   That build has no perf marks.

Compression check: attach a camera photo, then compare the object's size in
Supabase Studio → Storage → `attachments` (or `attachments.file_size`) with
the original.

---

## 5. Migration

`supabase/migrations/018_balance_aggregates.sql`:

- `account_balance_deltas()` and `person_net_balances()`;
- `SECURITY INVOKER`, `STABLE`, `search_path` pinned;
- EXECUTE revoked from PUBLIC/anon/authenticated by name, then granted to
  `authenticated`;
- idempotent.

After applying it, regenerate the types:

```bash
npx supabase gen types typescript --project-id <id> > src/types/database.types.ts
```

The two function signatures were hand-added to `database.types.ts` so the
client compiles before then.
