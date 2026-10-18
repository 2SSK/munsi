# CI/CD

One Supabase project (production, `llkyvmrsadrwiawbfcyt`); there is no staging.

| Workflow | Trigger | What it does |
|---|---|---|
| `ci.yml` | every PR; push to `dev`/`main` | `npm ci`, type-check, Jest — make it a required check on `main` |
| `eas-build.yml` | push to `main` → development build; tag `v*` → production build | EAS Android builds (uses EAS credits) |
| `supabase-deploy-prod.yml` | push to `main` touching `supabase/migrations/**`, or manual | links the project, shows `migration list`, **dry run**, then `db push` |
| `supabase-functions.yml` | push to `main` touching `supabase/functions/**`, or manual (optionally one function) | deploys Edge Functions (`--no-verify-jwt` for functions marked `verify_jwt: false`) |

Both Supabase workflows run in the GitHub **`production` environment**: add
yourself as a required reviewer (Settings → Environments → production) so
nothing reaches the database without an approval.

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
