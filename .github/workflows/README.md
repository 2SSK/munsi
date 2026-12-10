# CI/CD

One Supabase project (production, `llkyvmrsadrwiawbfcyt`); there is no staging.

| Workflow | Trigger | What it does |
|---|---|---|
| `ci.yml` | every PR; push to `dev`/`main` | `npm ci`, type-check, Jest |
| `eas-build.yml` | tag `v*` → release; or manual (pick profile) | Tag: EAS preview APK, then a GitHub release with the APK. Manual: EAS build of any profile. Uses EAS credits |
| `supabase-deploy-prod.yml` | manual only | links the project, shows `migration list`, **dry run**, then `db push` |
| `supabase-functions.yml` | manual only (optionally one function) | deploys Edge Functions (`--no-verify-jwt` for functions marked `verify_jwt: false`) |

The Supabase workflows are manual: environment required reviewers need a
paid GitHub plan for private repos, so a push-triggered deploy would run
without approval. Migrations are normally applied through the Supabase MCP
(then `supabase/scripts/reconcile_migration_history.sql`).

## Secrets

| Secret | Used by |
|---|---|
| `EXPO_TOKEN` | EAS builds |
| `SUPABASE_ACCESS_TOKEN` | CLI auth (personal access token) |
| `SUPABASE_PROD_REF` | `llkyvmrsadrwiawbfcyt` |
| `SUPABASE_DB_PASSWORD` | `supabase link` / `db push` |

Function runtime secrets (SMTP for feedback email, etc.) are set on the
project with `supabase secrets set`, not in GitHub.

## Before the first migration deploy

Migrations applied by hand through the Supabase MCP are recorded under
timestamp versions; the CLI matches the `001…NNN` file prefixes. After
applying migrations that way, run
`supabase/scripts/reconcile_migration_history.sql` (see its header) so the
history matches the files — the workflow's dry run fails otherwise. Keep its
`local_migrations` list in step with `supabase/migrations/`.

## Dependabot

Dependabot PRs are off (no `dependabot.yml`, security updates disabled);
vulnerability alerts stay on under Security. Most open alerts are in Expo's
build tooling and clear with the next Expo SDK upgrade (`npx expo install --fix`).
