# Development

Everything you need to run, test, build and release Munsi.

## Quick start

```bash
npm install
cp .env.example .env      # Supabase URL + anon key (required)
npm start                 # Expo dev server
```

Munsi needs a **dev client** (it uses native modules such as `expo-secure-store`
and `expo-image-manipulator`), not Expo Go. Install the `development` EAS build
on a device or emulator, then open it against the dev server.

On Linux, Waydroid works: start the session, `adb connect <ip>:5555`, run
`npx expo start`, and open the dev client.

## Testing

```bash
npm run validate          # type-check + full Jest suite
npm run type-check        # tsc --noEmit
npm test                  # Jest (TZ pinned to Asia/Kolkata in jest.config.js)
npm test -- path/to/file.test.ts
```

Row-level-security checks live in `supabase/tests/` (`rls_isolation.sql`,
`hardening_020.sql`). Run them against the project with `execute_sql`; they roll
back.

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

- **Screens → stores → feature api → services.** Screens never call Supabase
  directly. Stores are the only writers, and they patch themselves with the
  server's row after each write.
- **Features don't import each other.** They share data through props, `@/types`
  and store state.
- **Dates** are grouped by the device's local day (`shared/utils/occurredAt.ts`).
  The full `occurred_at` timestamp is kept for edits.
- **Path aliases:** `@/` → `src/`, plus `@/features/*`, `@/shared/*`,
  `@/services/*`, `@/providers/*`, `@/config/*`.

Translations live in `src/i18n/locales/` (`en.json`, `hi.json`); add a language
by adding its file and registering it in `src/i18n/index.ts`.

## Environment variables

See `.env.example`. App variables are public and baked into the bundle.

| Variable | Required | Purpose |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | yes | Anon key (RLS protects the data) |
| `EXPO_PUBLIC_SUPPORT_EMAIL` | no | Help → Email support |
| `EXPO_PUBLIC_SUPPORT_WHATSAPP` | no | Help → Live chat (E.164 digits, e.g. `919876543210`) |
| `EXPO_PUBLIC_SUPABASE_MCP_URL` / `_MCP_ANON_KEY` | no | Optional proxy; used instead of the URL and key above when set |

If the Supabase values are missing, the app shows an "App is not configured"
screen instead of crashing. Never expose the service-role key as an
`EXPO_PUBLIC_` variable.

EAS doesn't read `.env`. Set the same names in each EAS environment:

```bash
npx eas-cli env:create --name EXPO_PUBLIC_SUPABASE_URL --value "https://<ref>.supabase.co" \
  --environment development --environment preview --environment production \
  --visibility plaintext --scope project
```

## Builds

Builds always run on EAS, never locally.

| Profile | Output | Use |
|---|---|---|
| `development` | Dev-client APK | Loads JS from Metro |
| `preview` | Standalone APK | Install directly on a phone (what releases ship) |
| `production` | Signed `.aab` | Google Play |

```bash
npx eas-cli build --platform android --profile preview
```

`app.json` `version` is the version users see. EAS tracks the Android
`versionCode` remotely and increments it on every preview build, so each new
APK installs over the old one.

## Releasing

Releases are APKs on GitHub Releases:

1. Merge to `main`, then run `npx eas-cli build --platform android --profile preview`.
2. Download the build artifact and save it as `munsi-<version>.apk`.
3. `gh release create v<version> munsi-<version>.apk --target main --title "Munsi <version>" --notes-file notes.md`

App icons and the splash screen are generated from a single source drawing by
`scripts/generate-brand-assets.sh`, which needs `rsvg-convert` and ImageMagick.

## Database

- Migrations are in `supabase/migrations/`. Apply them with the Supabase MCP
  (`apply_migration`), then run
  `supabase/scripts/reconcile_migration_history.sql` and regenerate
  `src/types/database.types.ts`.
- The Edge Function `feedback-notify` emails new feedback over SMTP. Its
  secrets are `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` and `CONTACT_EMAIL`.

## CI

`.github/workflows/`:

- `ci.yml` runs type-check and Jest on pull requests and on pushes to
  `dev`/`main`.
- `eas-build.yml` runs EAS builds and is manual only.
- The Supabase deploy workflows are manual only.

Details are in `.github/workflows/README.md`.

## Known issues

- NativeWind v4 doesn't work under Jest (`cssInterop`), so UI component render
  tests are skipped. Stores, services, hooks and utils are fully tested.
- `npm audit` flags Expo's build tooling (CLI/Metro), not code that ships to
  phones. These clear with the next Expo SDK upgrade.
- xlsx is installed from the SheetJS CDN (`allow-remote=root` in `.npmrc`).
