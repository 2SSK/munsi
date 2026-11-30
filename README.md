# Munsi

Personal money, people khata and business income in one place, in English and हिन्दी. React Native / Expo app with NativeWind, Zustand and Supabase (Postgres + RLS), Google sign-in.

## Status

v1 is complete and merged to `main` (PR #1). The app runs on Supabase only; migrations `001`–`020` are applied to production. `ROADMAP.md` is the live tracker.

| Phase | Status |
|-------|--------|
| 0 — Stabilize | ✅ |
| 1 — Frontend features | ✅ |
| 2 — Auth (Google OAuth) | ✅ |
| 3 — Supabase integration | ✅ RLS cross-user check passed |
| 4 — Backup + export/import | ✅ (personal monthly PDF open) |
| 5 — v2 backlog | 🔄 receipts, net worth, secure passcode done; budgets, recurring, offline writes open |

UI follows `docs/design-system.md` (Tokyo Night, Inter + JetBrains Mono).

## Features

| Tab / screen | What it does |
|---|---|
| **Personal** (`(tabs)/index.tsx`) | Expenses, income and transfers between your own accounts; categories with subcategories; receipt photos (compressed); search; monthly totals |
| **People** (`(tabs)/people.tsx`, `people/[id].tsx`) | Lend/borrow khata per person, net balance, monthly interest (once per month), call and WhatsApp/SMS reminders, khata PDF |
| **Hisaab** (`(tabs)/business.tsx`, `business/[id].tsx`) | Income sources with in/out records and PDF statements |
| **Stats** (`stats.tsx`) | Spending by category, month-over-month, cash flow, top payees, account balances, net worth |
| **Settings** | Theme, language, currency, accounts, categories, passcode lock, backup/restore (JSON), Excel export/import, feedback, help (WhatsApp + email), user guide |

Data opens instantly from a per-user cache and refreshes in the background; every save is optimistic with rollback on failure.

## Quick start

```bash
npm install
cp .env.example .env      # fill in the Supabase URL + anon key (required)
npm start                 # Expo dev server
npm run android           # Android emulator
npm run ios               # iOS simulator
```

The app needs a dev client build (it uses native modules such as `expo-secure-store` and `expo-image-manipulator`), not Expo Go. On Linux, Waydroid works: start the session, `adb connect <ip>:5555`, run `npx expo start`, and open the dev client.

## Testing

```bash
npm run validate          # type-check + full test suite (75 suites, 915 tests)
npm run type-check        # tsc --noEmit
npm test                  # jest (TZ pinned to Asia/Kolkata in jest.config.js)
npm test -- path/to/file.test.ts
```

SQL checks for row-level security live in `supabase/tests/` (`rls_isolation.sql`, `hardening_020.sql`); run them against the project with `execute_sql` — they roll back.

## Architecture

```
src/
├── app/            # Expo Router screens
├── features/       # personal, people, business, categories, backup, security, settings
│   └── {feature}/  # api/ stores/ components/ hooks/ services/ utils/ types.ts index.ts
├── providers/      # Theme, Auth, DataCacheGate (cache-first launch)
├── services/       # api/ (Supabase services), supabase/ (client + config), storage/
├── shared/         # ui/, utils/, hooks/, theme/, components/
├── config/         # support contacts
└── i18n/           # en + hi
```

- **Screens → stores → feature api → services.** Screens never call Supabase directly; stores are the single writer and patch themselves with the server's row after each write.
- **Features don't import each other.** Share through props, `@/types` and store state.
- **Dates** are bucketed by the device's local day (`shared/utils/occurredAt.ts`); the full `occurred_at` instant is kept for edits.
- **Path aliases:** `@/` → `src/`, plus `@/features/*`, `@/shared/*`, `@/services/*`, `@/providers/*`, `@/config/*`.

## Environment variables

See `.env.example`. App variables (public, baked into the bundle):

| Variable | Required | Purpose |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | yes | Anon key (RLS protects data) |
| `EXPO_PUBLIC_SUPPORT_EMAIL` | no | Help → Email support |
| `EXPO_PUBLIC_SUPPORT_WHATSAPP` | no | Help → Live chat (E.164 digits, e.g. `919876543210`) |
| `EXPO_PUBLIC_SUPABASE_MCP_URL` / `_MCP_ANON_KEY` | no | Optional proxy; wins when set |

Missing Supabase values show an "App is not configured" screen instead of crashing. Never expose the service-role key as an `EXPO_PUBLIC_` variable.

**EAS** doesn't read `.env`; set the same names per EAS environment (`development`, `preview`, `production`):

```bash
npx eas-cli env:create --name EXPO_PUBLIC_SUPABASE_URL --value "https://<ref>.supabase.co" \
  --environment development --environment preview --environment production \
  --visibility plaintext --scope project
npx eas-cli env:list --environment preview   # verify
```

## Builds

| Profile | Output | Use |
|---|---|---|
| `development` | Dev-client APK | Loads JS from Metro (local development, Waydroid) |
| `preview` | Standalone APK | Install directly on a phone for testing |
| `production` | Signed `.aab` | Google Play upload |

```bash
npx eas-cli build --platform android --profile preview
```

Builds always run on EAS, never locally. Versions: `app.json` `version` is the
user-facing version; EAS tracks the Android `versionCode` remotely and bumps it
on every preview build, so a new APK installs over the old one.

### Releasing

The app is distributed as an APK on GitHub Releases (not Google Play):

1. Merge to `main`, then `npx eas-cli build --platform android --profile preview`.
2. Download the artifact as `munsi-<version>.apk`.
3. `gh release create v<version> munsi-<version>.apk --target main --title "Munsi <version>" --notes-file notes.md`.

App icons and splash are generated from one geometry: `scripts/generate-brand-assets.sh` (needs `rsvg-convert` and ImageMagick).

## Database (Supabase)

- Migrations: `supabase/migrations/001`–`020`. They're applied through the Supabase MCP (`apply_migration`); afterwards run `supabase/scripts/reconcile_migration_history.sql` so the history matches the file versions, then regenerate `src/types/database.types.ts`.
- Edge Function `feedback-notify` emails new feedback over SMTP (port 465). Its secrets live in Supabase → Edge Functions → Secrets: `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `CONTACT_EMAIL` (see its README).
- Backups and restore notes: `docs/supabase-backups.md`.

## CI

`.github/workflows/`: `ci.yml` (type-check + Jest on PRs and pushes to `dev`/`main`), `eas-build.yml` (tags `v*` or manual), and manual-only Supabase deploy workflows (environment approvals need a paid plan for private repos). Details in `.github/workflows/README.md`.

## Docs

`ROADMAP.md` · `docs/user-guide.md` · `docs/design-system.md` · `docs/i18n.md` · `docs/performance.md` · `AGENTS.md` (contributor/agent guidelines)

## Known issues

- NativeWind v4 + Jest: UI component render tests are skipped (`cssInterop`); stores, services, hooks and utils are fully tested.
- `npm audit` reports issues in Expo's build tooling (CLI/Metro), not in code shipped to phones; they clear with the next Expo SDK upgrade.
- xlsx is installed from the SheetJS CDN (`allow-remote=root` in `.npmrc`, needed on npm 12).
