# Munsi

Personal finance, business income, and people-lending tracker — one place for your money. React Native / Expo app with NativeWind (Tailwind), Zustand state, Supabase (Postgres + RLS) and Google sign-in.

## Status

Phases 0–3.5 are complete and the app runs on Supabase only (mock layer removed at the 3.4 cutover). Next: Phase 4 (backup + export/import).

| Phase | Status |
|-------|--------|
| 0 — Stabilize | ✅ |
| 1 — Demo-data frontend | ✅ |
| 2 — Auth (Google OAuth) | ✅ |
| 3 — Supabase integration | ✅ cutover done; live verification in ROADMAP |
| 4 — Backup + export/import | ⬜ Next |
| 5 — v2 backlog | ⬜ |

UI follows `docs/design-system.md` (Tokyo Night, shared with sskbtw.xyz).

See `ROADMAP.md` for the detailed, live tracking document.

## Tabs

| Tab          | Route                 | What it does                                                           |
| ------------ | --------------------- | ---------------------------------------------------------------------- |
| **Personal** | `(tabs)/index.tsx`    | Income/expense ledger, monthly view, add/delete transactions, accounts |
| **People**   | `(tabs)/people.tsx`   | Lend/borrow tracking — people, transactions, interest, settle up       |
| **Business** | `(tabs)/business.tsx` | Income sources and business income                                     |
| **Settings** | `(tabs)/settings.tsx` | Currency, accounts, categories (CRUD), passcode, backup, help          |

Plus a **Stats** screen (`app/stats.tsx`): month picker, category donut, month-over-month deltas, top payees, account balances, net worth.

## Quick start

```bash
npm install
npm start                 # Expo dev server (QR / simulator)
npm run ios               # iOS simulator
npm run android           # Android emulator
npm run web               # web browser (expo web)
```

No environment setup needed for development — the app ships with mock data and runs fully offline. Copy `.env.example` → `.env` only when you need Supabase credentials for Phase 3.

## Testing

```bash
npm run validate          # type-check + full test suite (26 suites, 386 tests)
npm run type-check        # tsc --noEmit
npm test                  # jest
npm run test:watch        # watch mode
npm test -- path/to/file.test.ts
npm test -- --testNamePattern="describe"
```

## Architecture

```
src/
├── app/                    # Expo Router screens (file-based routing)
├── features/               # Feature modules — see below
│   └── {personal, people, business, categories, settings}/
│       ├── api/           # API layer for the feature
│       ├── stores/        # Zustand store (single writer for the feature)
│       ├── components/    # Feature components
│       ├── hooks/         # Feature-specific hooks (derived data)
│       ├── services/      # Business logic
│       ├── utils/         # Pure helpers
│       ├── types.ts       # Feature types
│       └── index.ts       # Public API barrel
├── providers/              # ThemeProvider, AuthProvider, MockDataProvider
├── services/               # Cross-feature services + the mock↔API seam
│   ├── types.ts           # Service interfaces (the one seam)
│   ├── mock/              # Mock implementations + seed data
│   ├── api/               # Real API implementations (Supabase, stubs for now)
│   ├── supabase/          # Supabase client
│   ├── storage/           # AsyncStorage wrapper
│   └── index.ts           # Service selection (mock vs API)
└── shared/                 # Shared ui/, utils/, hooks/, types/, theme/
```

### Feature isolation

Features never import from each other. Cross-feature data flows through:

- **Props** for parent → child,
- **Shared types** from `@/types`,
- **Global store state** (Zustand stores are cross-feature readable).

### Stores are the single writer

Screens never touch mock/API layers directly. They call store actions (e.g. `usePersonalStore(s => s.fetchTransactions)`); stores call services. Optimistic CRUD lives in the store, not the screen.

## Data layer

Service interfaces live in `src/services/types.ts`; the Supabase-backed
implementations are in `src/services/api/*`. Screens never call them directly:
screens → feature stores (`src/features/*/stores`) → feature api
(`src/features/*/api`) → services. Stores write optimistically, then re-fetch
from the server (the source of truth) after every mutation.

## Path aliases

```ts
import { Transaction } from "@/types";
import { usePersonalStore } from "@/features/personal/stores";
import { cn } from "@/shared/utils";
import { supabase } from "@/services/supabase/client";
import { useTheme } from "@/providers";
```

| Alias           | Maps to           |
| --------------- | ----------------- |
| `@/`            | `src/`            |
| `@/features/*`  | `src/features/*`  |
| `@/shared/*`    | `src/shared/*`    |
| `@/services/*`  | `src/services/*`  |
| `@/providers/*` | `src/providers/*` |
| `@/config/*`    | `src/config/*`    |

## Stack

- **React Native / Expo** — Expo Router file-based navigation
- **NativeWind v4** — Tailwind CSS for React Native, dark/light theming via CSS variables
- **Zustand** — global state, one store per feature
- **Lucide React Native** — icons
- **React Native SVG** — charts (stats donut, etc.)
- **react-native-reanimated** — animations
- **TypeScript** (strict) — full type coverage
- **Jest + Testing Library (React Native)** — 26 suites / 386 tests
- **Supabase** (client wired, integration in Phase 3)

## Environment variables

Required in `.env` (gitignored):

```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

The Supabase client also supports an MCP/proxy route via `EXPO_PUBLIC_SUPABASE_MCP_URL` + `EXPO_PUBLIC_SUPABASE_MCP_ANON_KEY` (used automatically when present) — see `src/services/supabase/client.ts`.

Optional: `EXPO_PUBLIC_SUPPORT_EMAIL` and `EXPO_PUBLIC_SUPPORT_WHATSAPP` (Settings → Help rows; see `src/config/support.ts`).

If the Supabase URL or anon key is missing, the app shows a full-screen "App is not configured" error instead of crashing (`supabaseConfigError` in `src/services/supabase/client.ts`).

### EAS builds

`.env` is not uploaded to EAS, and `EXPO_PUBLIC_` values are inlined into the JS bundle at build time, so they must exist on EAS before `eas build`. Never put them (or any secret) in `eas.json`. Create them once per environment:

```bash
for env in development production; do
  eas env:create --environment $env --name EXPO_PUBLIC_SUPABASE_URL --value "https://<ref>.supabase.co" --visibility plaintext
  eas env:create --environment $env --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "<anon key>" --visibility sensitive
  eas env:create --environment $env --name EXPO_PUBLIC_SUPPORT_EMAIL --value "<support inbox>" --visibility plaintext
  eas env:create --environment $env --name EXPO_PUBLIC_SUPPORT_WHATSAPP --value "<E.164 digits>" --visibility plaintext
done
eas env:list --environment production   # verify
```

Each build profile in `eas.json` names the EAS environment it reads (`"environment"`: `development` / `production`). The anon key is public by design (RLS protects data); the service-role key must never be an `EXPO_PUBLIC_` var.

## Current features

- **Transactions**: income/expense add + delete, monthly filtering, realtime-correct stats
- **Categories**: consolidated tree, CRUD with color palette + icon mapping
- **Accounts**: personal + business accounts, recomputed live balances
- **People**: lend/borrow, interest, settle up
- **Business**: income source tracking
- **Stats**: month navigation (future blocked), category donut, real MoM deltas, top payees, net worth (accounts + lend/borrow net)
- **Settings**: currency selection (INR default), passcode, backup screen

## Known issues

- NativeWind v4 + Jest: UI component tests skipped due to `cssInterop` compatibility (utils/stores/hooks are fully tested)
- `src/components/` holds app-level composites only (layout, brand, keypad, add-transaction sheet); primitives live in `src/shared/ui`, utilities in `src/shared/utils` (the old `src/components/ui` and `src/lib` twins were removed)
