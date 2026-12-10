# CI/CD

One Supabase project (production, `llkyvmrsadrwiawbfcyt`); there is no staging.

| Workflow | Trigger | What it does |
|---|---|---|
| `ci.yml` | every PR; push to `dev`/`main` | `npm ci`, type-check, Jest |
| `eas-build.yml` | tag `v*` → release; or manual (pick profile) | Tag: EAS preview APK, then a GitHub release with the APK. Manual: EAS build of any profile. Uses EAS credits |
| `dependabot-automerge.yml` | Dependabot PRs | Queues patch/minor updates for auto-merge (squash) once CI passes; comments on majors and leaves them |
| `cleanup-branches.yml` | PR closed; weekly; manual | Deletes `dependabot/*` branches that have no open PR |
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

`.github/dependabot.yml` groups updates so there is at most one open PR per
kind: one for security fixes, one weekly for minor/patch versions, one for
GitHub Actions. Packages pinned by the Expo SDK (`expo`, `expo-*`, `react`,
`react-native*`, NativeWind) and all major versions get no version-update PRs; they are upgraded by hand (`npx expo install --fix` for SDK packages). Security fixes still arrive.
`dependabot-automerge.yml` queues non-major PRs for auto-merge, and the
`main` ruleset merges them only after "Type-check and test" passes.

Dependabot merges land on `main`, so bring them into `dev` before pushing
`dev` to `main`:

```bash
git switch dev && git pull --no-rebase origin main && git push origin dev:main
```

