# Munsi

Personal finance, business income, and people-lending tracker — one place for your money. React Native / Expo app with NativeWind (Tailwind), Zustand state, and a mock-first service layer on the way to Supabase.

## Status

**Phase 1 (complete):** full demo-data frontend — all four tabs render live data from stores, zero UI-only screens, 386 tests green.

Current roadmap:
| Phase | Status |
|-------|--------|
| 0 — Stabilize (tests, data layer, currency) | ✅ Complete |
| 1 — Complete demo-data frontend | ✅ Complete |
| 2 — Auth (Google OAuth) | ⬜ Next |
| 3 — Supabase integration | ⬜ |
| 4 — Backup + export/import | ⬜ |
| 5 — v2 backlog | ⬜ |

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

## Mock/API seam

The only seam between mock and real data is the service interfaces in `src/services/types.ts`:

- **Mock implementations**: `src/services/mock/*` (with seed data in `mock/data/*`)
- **Real implementations**: `src/services/api/*` (currently stubs for Phase 3)

Selection logic in `src/services/index.ts`:

```ts
const USE_MOCKS =
  process.env.EXPO_PUBLIC_USE_MOCKS === "true" ||
  (typeof __DEV__ !== "undefined" && __DEV__);
```

- **Development** → mocks by default (`__DEV__` is true)
- **Production (release builds)** → API services
- `EXPO_PUBLIC_USE_MOCKS=true` forces mock mode even in release builds; note `false` does **not** override `__DEV__` — you can't force API mode in a dev build with this flag (`__DEV__` wins via `||`)

Reset all mock data to seed state at runtime with `resetAllMockData()` (mock mode only). `isUsingMocks()` tells you which mode you're in.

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

Copy `.env.example` → `.env` when needed (Phase 3+):

```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

The Supabase client also supports an MCP/proxy route via `EXPO_PUBLIC_SUPABASE_MCP_URL` + `EXPO_PUBLIC_SUPABASE_MCP_ANON_KEY` (used automatically when present) — see `src/services/supabase/client.ts`.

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
- `src/components/` and `src/lib/` exist for backward compatibility; prefer `src/shared/`
