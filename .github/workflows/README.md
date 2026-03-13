# Supabase Migrations CI/CD

## Overview
This directory contains GitHub Actions workflows for managing Supabase migrations, Edge Functions, and deployments.

## Workflows

### 1. `supabase-migrations.yml` - Staging Migrations
- **Trigger**: Push to `main` branch
- **Action**: Automatically deploys migrations to staging
- **Environment**: Staging

### 2. `supabase-deploy-prod.yml` - Production Deployment
- **Trigger**: Push to `main` branch + Manual approval required
- **Action**: Deploys migrations and Edge Functions to production
- **Environment**: Production (requires approval)

### 3. `supabase-functions.yml` - Edge Functions Deployment
- **Trigger**: Push to `main` (auto-deploy to staging), Release tags (production)
- **Action**: Deploys Edge Functions
- **Environments**: Staging (auto), Production (manual)

## Required GitHub Secrets

Add these secrets to your GitHub repository:

| Secret | Description |
|--------|-------------|
| `SUPABASE_STAGING_REF` | Staging project reference ID |
| `SUPABASE_PROD_REF` | Production project reference ID |
| `SUPABASE_ACCESS_TOKEN` | Supabase CLI access token |
| `EXPO_TOKEN` | Expo token for EAS builds (already exists) |

## Usage

1. **Staging Deployments**: Push to `main` branch - migrations run automatically
2. **Production Deployments**: 
   - Create a release tag: `git tag v1.0.0 && git push --tags`
   - Or manually trigger from GitHub Actions
   - Requires manual approval

## Migration Naming Convention
- Format: `XXX_description.sql`
- Example: `001_init_schema.sql`, `002_add_users.sql`
- Keep sequential order

## Rollback
To rollback a migration:
1. Create a new migration that undoes the changes
2. Or restore from a backup (see Backups section)

## Support
- Supabase CLI: https://github.com/supabase/cli
- GitHub Actions: https://github.com/features/actions
