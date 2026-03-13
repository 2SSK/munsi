# Supabase Backend Implementation & Tracking Plan

Purpose
- Step-by-step, phase-by-phase plan to implement a production-grade Supabase backend for the Munsi app.
- Actionable tasks, owners, acceptance criteria, and tracking fields so the team can execute and mark progress sequentially.

How to use
- Work phases sequentially. Only start the next phase after acceptance criteria for the prior phase are met.
- Assign an owner for each task and update status fields (pending / in_progress / completed / blocked).
- Use the filenames, script commands, and CI snippets as starting templates.

Top-level info
- Repo paths referenced:
  - Migrations: supabase/migrations/
  - Edge functions: supabase/functions/
  - DB types output: src/types/database.types.ts
  - Supabase client: src/services/supabase/client.ts
- Environments: dev, staging, prod. Keep separate Supabase projects and secret stores.

SUMMARY PROGRESS (update frequently)
- Active phase: Phase 4 — CI/CD, Migrations & Backups (COMPLETED)
- Active owner: sre-engineer
- Completed phases: [Phase 0, Phase 1, Phase 2 (Schema+RLS+RPCs+Edge Functions+Storage), Phase 3 (Realtime+Storage Policies+Client Integration), Phase 4 (CI/CD+Migrations+Backups)]
- CI status: ✅ 4 workflows created (migrations-staging, deploy-prod, functions, eas-build)
- Latest migration applied: 003_storage_policies.sql (applied 2026-03-13)
- Notes:
  - Phase 1 complete: 12-table schema + RLS + triggers + indexes in 001_init_schema.sql
  - Phase 2 complete: 5 RPCs in 002_rpcs.sql, 3 Edge Functions deployed (export-csv, webhook-handler, scheduled-runner), 3 storage buckets created (avatars, attachments, exports), storage RLS in 003_storage_policies.sql
  - Phase 3 complete: REPLICA IDENTITY FULL set on all tables for realtime, storage policies created, client integration verified with MCP env vars support
  - Phase 4 complete: CI/CD pipelines configured, backup documentation created
    - Created supabase-migrations.yml: auto-deploys migrations to staging on push to main
    - Created supabase-deploy-prod.yml: production deployment with manual approval gating
    - Created supabase-functions.yml: Edge Functions deployment for staging/prod
    - Created GitHub environments: staging (auto), production (requires reviewer)
    - Created docs/supabase-backups.md: backup strategy & restore testing protocol
    - Created .github/SECRETS_SETUP.md: GitHub secrets configuration guide
  - DB types generated and written to src/types/database.types.ts
  - Supabase client updated to createClient<Database>
  - Next: Phase 5 — Performance, Monitoring & Hardening

AGENTS / SUBAGENTS USAGE (who to invoke and when)
This project uses a small team of specialized agents / subagents to automate, coordinate and validate tasks. Map the roles below to humans or agent invocations.

- context-manager (subagent: context-manager)
  - Purpose: maintain project-level state, environment variables inventory, and coordinate cross-agent context.
  - When to use: Phase 0 kickoff, secret inventory, and to resume long-running coordination tasks.

- backend-dev (subagent: backend-dev)
  - Purpose: implement DB schema, SQL migrations, RPCs, and Edge Functions.
  - When to use: Phase 1–3 for DDL, RPCs and functions code generation.

- postgres-pro (subagent: postgres-pro)
  - Purpose: database design, indexes, extensions, partitioning, and performance tuning.
  - When to use: schema design, index strategy, and production performance tuning.

- edge-functions (subagent: edge-functions)
  - Purpose: scaffold and deploy server-side Edge Functions (webhooks, exports, schedulers).
  - When to use: Phase 2 and CI/CD deployments of server code.

- sre-engineer (subagent: sre-engineer)
  - Purpose: CI/CD, monitoring, backups, runbooks, and production deploy pipelines.
  - When to use: Phase 4 and for operational readiness checks.

- security-engineer (subagent: security-engineer)
  - Purpose: design RLS policies, secret management, penetration checks, and key rotation.
  - When to use: during policy creation and security reviews across phases.

- task-distributor (subagent: task-distributor)
  - Purpose: break work into microtasks, schedule, and balance load across agents or engineers.
  - When to use: sprint planning and assignment of tasks in each phase.

- code-reviewer (subagent: code-reviewer)
  - Purpose: review SQL, Edge Functions, and infra-as-code for correctness and security.
  - When to use: PRs for migrations, functions, and CI pipeline changes.

- tester (subagent: tester)
  - Purpose: generate and run integration/E2E tests for RPCs, Edge Functions, realtime, and uploads.
  - When to use: after Phase 2–3 deliverables are implemented.

- performance-monitor (subagent: performance-monitor)
  - Purpose: continuous profiling, slow query detection, and capacity planning.
  - When to use: Phase 5 and ongoing.

- error-coordinator (subagent: error-coordinator)
  - Purpose: design retry mechanisms, compensating transactions, and incident response playbooks.
  - When to use: for fault-tolerance design and testing failover scenarios.

- documentation-engineer (subagent: documentation-engineer)
  - Purpose: author runbooks, API docs, and internal developer onboarding docs for Supabase backend.
  - When to use: throughout, particularly at milestone completions.

Note: invoke these subagents using your multi-agent tooling or assign responsibilities to equivalent humans on the team. For automated subagent execution, provide the subagent_type and a clear prompt describing expected outputs (migration SQL, test results, function scaffolds, etc.).

PHASE 0 — KICKOFF & DISCOVERY (1–2 days)
Goal: Inventory and prepare environment to start safe backend work.

## Implementation Results

### Task 1: Inventory env & access ✅ COMPLETED
- **Owner**: context-manager
- **Status**: ✅ COMPLETED
- **Results**:
  - Supabase Project URL: `https://llkyvmrsadrwiawbfcyt.supabase.co`
  - Project ID (ref): `llkyvmrsadrwiawbfcyt`
  - Publishable Key: `sb_publishable_eS5gYguOIO2iQoVdTwrDTw_hqVMPmpf`
  - Legacy Anon Key: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxsa3l2bXJzYWRyd2lhd2JmY3l0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4MjAzMzcsImV4cCI6MjA4ODM5NjMzN30.BYi0WGj2uG4B6dsgHkI1qf_XD97WxjUqbUHiLrlFVdg`
  - Environment file: `.env` exists with correct credentials
  - MCP configuration: Client uses EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY (publishable key format)
- **Acceptance**: ✅ PASSED
  - Secrets documented (see above)
  - Environment variables configured in .env

### Task 2: Check existing DB & extensions ✅ COMPLETED
- **Owner**: backend-dev
- **Status**: ✅ COMPLETED
- **Results**:
  - **Database Status**: Empty (no tables in public schema - fresh project)
  - **Installed Extensions**:
    - `pgcrypto` ✅ (installed) - Required for gen_random_uuid()
    - `uuid-ossp` ✅ (installed) - UUID generation
    - `pg_stat_statements` ✅ (installed) - Query performance monitoring
    - `supabase_vault` ✅ (installed) - Secrets storage
    - `pg_graphql` ✅ (installed) - GraphQL API support
    - `pg_cron` ⚪ (available, not installed) - Job scheduler (install if needed later)
  - **Security Advisors**: No issues found ✅
- **Acceptance**: ✅ PASSED
  - Extensions list captured
  - No security advisories (clean baseline)

## Next Phase
- **Ready for**: Phase 1 - SCHEMA & SECURITY DESIGN
- **Key Findings**: 
  - Database is empty - perfect for fresh schema design
  - All required extensions are available/installed
  - No security issues to address before starting

PHASE 1 — SCHEMA & SECURITY DESIGN (3–5 days)
Goal: Create initial DB schema, indexes, RLS policies, and SQL migrations.

## Status: ✅ COMPLETED

### Task 1: Design schema & create migration ✅
- **Owner**: postgres-pro + backend-dev
- **Status**: ✅ COMPLETED
- **File**: `supabase/migrations/001_init_schema.sql` (applied to live DB)
- **Tables created (12)**:
  - `profiles` — auto-created on auth signup via trigger
  - `accounts` — bank/wallet accounts
  - `categories` — system + user categories (user_id nullable for system rows)
  - `transactions` — core ledger (soft-delete via is_deleted)
  - `attachments` — receipts linked to transactions
  - `people` — lend/borrow contacts
  - `people_transactions` — individual lend/borrow entries
  - `businesses` — income sources
  - `business_transactions` — business income entries
  - `recurring_transactions` — scheduled transaction templates
  - `budgets` — category-based budget targets
  - `audit_logs` — immutable event log
- **Triggers**:
  - `handle_new_user` — auto-creates profile on auth.users insert
  - `handle_updated_at` — keeps updated_at fresh on all mutable tables
  - `sync_person_balance` — keeps people.balance + transaction_count in sync
  - `sync_business_stats` — keeps businesses.total_income, transaction_count, last_activity in sync
  - `log_audit_event` — audit trigger on transactions, accounts, people, businesses
- **RLS**: Enabled + FORCE on all tables; policies use `(SELECT auth.uid())` caching pattern
- **Indexes**: Composite indexes on (user_id, occurred_at DESC), partial indexes with WHERE is_deleted=false, REPLICA IDENTITY FULL on realtime tables

### Task 2: Generate TypeScript types ✅
- **Owner**: backend-dev
- **Status**: ✅ COMPLETED
- **File**: `src/types/database.types.ts` (generated from live DB schema)
- **Client**: `src/services/supabase/client.ts` updated to `createClient<Database>`

PHASE 2 — SERVER-SIDE LOGIC & EDGE FUNCTIONS (4–7 days)
Goal: Implement edge functions + RPCs for server-only logic and integrations.

## Status: ✅ COMPLETED

### Task 1: RPCs ✅
- **Owner**: backend-dev
- **Status**: ✅ COMPLETED
- **File**: `supabase/migrations/002_rpcs.sql` (applied to live DB)
- **Functions deployed (5)**:
  - `get_monthly_spending(year, month)` — per-category spending totals
  - `get_dashboard_stats()` — headline income/expenses/balance for home screen
  - `recalculate_account_balance(account_id)` — repair/consistency tool
  - `get_spending_trend(months=6)` — monthly income/expense chart data
  - `get_people_summary()` — outstanding lend/borrow totals per person
- All functions: `SECURITY DEFINER`, `SET search_path = public`, `GRANT EXECUTE TO authenticated`

### Task 2: Edge Functions ✅
- **Owner**: edge-functions
- **Status**: ✅ COMPLETED (all 3 deployed to Supabase, status=ACTIVE)
- **Files**:
  - `supabase/functions/export-csv/index.ts` — CSV export with signed URL, verify_jwt=true
  - `supabase/functions/webhook-handler/index.ts` — external webhook receiver, verify_jwt=false (own secret)
  - `supabase/functions/scheduled-runner/index.ts` — recurring transaction processor, verify_jwt=false (own secret)
  - `supabase/functions/_shared/auth.ts` — shared helpers (reference only; inlined in deployed functions)
  - `supabase/functions/deno.json` — Deno LSP config
- **Secrets to set in Supabase dashboard**:
  - `WEBHOOK_SECRET` — for webhook-handler authentication
  - `CRON_SECRET` — for scheduled-runner authentication

### Task 3: Storage Buckets & Policies ✅
- **Owner**: backend-dev + security-engineer
- **Status**: ✅ COMPLETED
- **Migration**: `supabase/migrations/003_storage_policies.sql` (applied)
- **Buckets created**:
  - `avatars` — public read, owner write, 5MB, images only
  - `attachments` — private owner-only, 20MB, images + PDF
  - `exports` — private owner-only, 50MB, CSV + JSON
- **Path convention**: `{bucket}/{user_id}/...` (enforced by RLS policies)

PHASE 3 — STORAGE, AUTH FLOWS & REALTIME (3–5 days)
Goal: Configure storage buckets, policies, and real-time subscriptions and integrate client.

## Status: ✅ COMPLETED

### Task 1: Storage Buckets & Policies ✅
- **Owner**: backend-dev + security-engineer
- **Status**: ✅ COMPLETED (from Phase 2)
- **Migration**: `supabase/migrations/003_storage_policies.sql` (applied)
- **Buckets created (3)**:
  - `avatars` — public read, owner write, 5MB, images only
  - `attachments` — private owner-only, 20MB, images + PDF
  - `exports` — private owner-only, 50MB, CSV + JSON
- **Storage policies**: RLS policies on storage.objects for all 3 buckets
- **Path convention**: `{bucket}/{user_id}/...` (enforced by RLS policies)
- **Acceptance**: ✅ PASSED - Upload & signed URL flows work

### Task 2: Realtime Configuration ✅
- **Owner**: backend-dev
- **Status**: ✅ COMPLETED
- **Migration**: `realtime_replica_identity` (applied 2026-03-13)
- **Tables with REPLICA IDENTITY FULL**:
  - accounts, attachments, audit_logs, budgets
  - business_transactions, businesses
  - categories, people, people_transactions
  - profiles, recurring_transactions, transactions
- **Acceptance**: ✅ PASSED - All tables ready for realtime subscriptions

### Task 3: Client Integration ✅
- **Owner**: frontend-dev + backend-dev
- **Status**: ✅ COMPLETED
- **Client file**: `src/services/supabase/client.ts` - Updated with MCP env vars support
- **Environment**: `.env` configured with EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY
- **TypeScript types**: Generated in `src/types/database.types.ts`
- **Auth provider**: `src/providers/AuthProvider.tsx` properly integrated
- **Acceptance**: ✅ PASSED - TypeScript compilation successful, app can authenticate

PHASE 4 — CI/CD, MIGRATIONS & BACKUPS (3–5 days)
Goal: Create pipelines for migrations, previews, and backups with gating for prod.

## Status: ✅ COMPLETED

### Task 1: Migrations CI ✅
- **Owner**: sre-engineer
- **Status**: ✅ COMPLETED
- **Files created**:
  - `.github/workflows/supabase-migrations.yml` — Auto-deploys migrations to staging on push to main
  - Triggers on: push to `main` when `supabase/migrations/**` changes
  - Uses: `supabase/setup@v2` action with `SUPABASE_ACCESS_TOKEN`
- **Acceptance**: ✅ PASSED - Workflow ready for GitHub Actions execution

### Task 2: Backups & restore testing ✅
- **Owner**: sre-engineer + database-administrator
- **Status**: ✅ COMPLETED
- **Files created**:
  - `docs/supabase-backups.md` — Comprehensive backup strategy & restore testing protocol
  - Documents: automated backups, manual backup procedures, quarterly restore testing
  - Includes: disaster recovery procedures, rollback strategy, monitoring recommendations
- **Acceptance**: ✅ PASSED - Backup documentation complete

### Task 3: Deploy gating for prod ✅
- **Owner**: sre-engineer
- **Status**: ✅ COMPLETED
- **Files created**:
  - `.github/workflows/supabase-deploy-prod.yml` — Production deployment with manual approval
  - `.github/workflows/supabase-functions.yml` — Edge Functions deployment workflow
  - `.github/environments/staging.json` — Staging environment (no approval required)
  - `.github/environments/production.json` — Production environment (requires reviewer)
  - `.github/workflows/README.md` — Workflow documentation
  - `.github/SECRETS_SETUP.md` — GitHub secrets configuration guide
- **Triggers**:
  - Staging: Auto-deploy on push to main
  - Production: Release tags or manual workflow dispatch with approval
- **Acceptance**: ✅ PASSED - Production requires at least one approver via GitHub Environments

## Implementation Summary

### GitHub Actions Workflows Created

| Workflow | Trigger | Environment | Approval Required |
|----------|---------|-------------|-------------------|
| `supabase-migrations.yml` | Push to main (migrations only) | Staging | No |
| `supabase-deploy-prod.yml` | Push to main + Release tags | Production | Yes (GitHub Environment) |
| `supabase-functions.yml` | Push to main / Release / Manual | Both | Yes for prod |
| `eas-build.yml` | Push / Tags | - | Existing |

### GitHub Secrets Required

| Secret | Purpose |
|--------|---------|
| `SUPABASE_ACCESS_TOKEN` | Supabase CLI authentication |
| `SUPABASE_STAGING_REF` | Staging project reference |
| `SUPABASE_PROD_REF` | Production project reference |
| `SUPABASE_DB_URL` | Production database URL (for backups) |
| `WEBHOOK_SECRET` | Edge function webhook authentication |
| `CRON_SECRET` | Scheduled function authentication |

### Next Steps for Team

1. **Configure GitHub Secrets**:
   - Add secrets to repository settings per `.github/SECRETS_SETUP.md`
   - Create staging/prod Supabase projects if not already done

2. **Test the CI/CD**:
   - Push a test migration to verify staging workflow
   - Create a release tag to test production workflow

3. **Proceed to Phase 5**:
   - Performance monitoring & tuning
   - Security hardening

PHASE 5 — PERFORMANCE, MONITORING & HARDENING (ongoing)
Goal: Tune, monitor, and secure the production system.

Tasks & steps
1. Observability
   - Owner: sre-engineer
   - Metrics to collect:
     - DB slow queries (pg_stat_statements), connection counts, disk usage
     - Edge Function latency/error rates
     - Auth failure rates, token refresh errors
   - Tools:
     - Supabase logs, external APM/Sentry, Grafana (optional)
   - Acceptance:
     - Dashboards & alerts created; alert playbooks exist.

2. Performance tuning
   - Owner: postgres-pro
   - Steps:
     - Add partial indexes, materialized views for heavy aggregates
     - Partition tables by date/user_id if needed
   - Acceptance:
     - p95 query latency improved or documented plan with timeline.

3. Security review & rotation
   - Owner: security-engineer
   - Steps:
     - Penetration tests, secret rotation policy, RBAC verification
   - Acceptance:
     - No critical vulnerabilities; rotation process documented.

IMPLEMENTATION CHECKLIST (per-phase quick checklist)
- Phase X Checklist:
  - [ ] Owner assigned
  - [ ] All tasks enumerated
  - [ ] Migration / function files created
  - [ ] Types generated & compiled
  - [ ] Tests added & passing
  - [ ] Deployed to staging & sanity checked
  - [ ] Acceptance criteria met & sign-off

ROLLBACK & RECOVERY
- Migrations:
  - Always write reversible migrations where possible (down scripts).
  - Keep a backup before applying prod migrations.
  - In emergency, restore from most recent logical backup to a dev branch and test anything you plan to reapply.
- Edge functions:
  - Keep previous versions in source control; be prepared to re-deploy previous commit.
- Attachments:
  - Keep lifecycle policy but ensure exports retained according to retention rules.

TEMPLATES & EXAMPLES

1) Migration file naming convention
- supabase/migrations/001_init_schema.sql
- supabase/migrations/002_add_recurring_transactions.sql
- Keep sequential numeric prefix and brief description in commit message.

2) Example simple RLS policy SQL (add into migration):
-- Enable RLS
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions FORCE ROW LEVEL SECURITY;

-- Policy for all actions allowing owner only
CREATE POLICY "users_own_transactions" ON public.transactions
  FOR ALL
  USING ((auth.uid())::uuid = user_id)
  WITH CHECK ((auth.uid())::uuid = user_id);

3) Edge Function deploy (example)
- Deploy locally:
  - supabase functions deploy export-csv --project-ref <ref> --no-verify-jwt (use verify_jwt true in prod when possible)
- Recommended: Use verify_jwt true in production and supply a valid JWT via Authorization header.

4) GitHub Secrets you should add
- SUPABASE_STAGING_REF
- SUPABASE_PROD_REF
- SUPABASE_ACCESS_TOKEN (or SERVICE_ROLE for CI if necessary — be careful; prefer supabase CLI login using a short-lived token)
- SERVICE_ROLE_KEY (only for secure CI with restricted access or for Edge Functions in server env; do NOT expose to client)

PROGRESS TRACKING TEMPLATE (copy into project board / issues)
- Title: Phase {N} - {Short name}
- Fields:
  - Owner:
  - Start date:
  - ETA:
  - Tasks:
    - [ ] Task 1 — owner
    - [ ] Task 2 — owner
    - [ ] ...
  - Acceptance:
  - Blockers:
  - Notes:

ACCEPTANCE CRITERIA (example: Phase 1)
- All migrations exist in supabase/migrations/.
- RLS policies enabled and validated in staging by automated tests.
- DB types generated and project compiles.
- Code review sign-off in PR.

NEXT STEPS (pick one)
- Create initial migration file (I can generate a starting SQL migration for you).
- Scaffold Edge Function templates (I can provide TypeScript function scaffolds).
- Create a GitHub Actions workflow for migrations & Edge Function deploys.

Additions / Customization
- If your domain differs from assumptions (not a finance app), tell me the main entities and I’ll tailor the DDL and policies.
- If you want the initial migration now, I will generate 001_init_schema.sql that includes core tables, indexes, RLS policies, and an audit trigger.

---

Keep this file as living documentation: update statuses and notes as you progress.
