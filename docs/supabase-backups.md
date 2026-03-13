# Supabase Backup & Restore Documentation

## Overview

This document outlines the backup strategy for the Munsi Supabase backend, including automated backups, manual backup procedures, and restore testing protocols.

---

## Automated Backups (Supabase)

Supabase provides automatic database backups as part of the platform:

### Backup Schedule
- **Free/Pro Plans**: Daily automated backups retained for 7 days
- **Team Plan**: Daily backups retained for 30 days
- **Enterprise**: Custom retention policies

### Verification Steps

1. **Check Backup Status in Dashboard**:
   - Go to: https://supabase.com/dashboard/project/{project_ref}/settings/backups
   - Verify "Automated backups" is enabled
   - Note the backup schedule and retention period

2. **Check via CLI**:
   ```bash
   supabase backup list --project-ref <project-ref>
   ```

---

## Manual Backup Procedures

### Creating a Manual Backup

```bash
# Using Supabase CLI
supabase db dump --project-ref <project-ref> --db-url <database-url> > backup_$(date +%Y%m%d).sql
```

### Exporting Data

```bash
# Export all tables to JSON
supabase db dump --project-ref <project-ref> --data-only --format json > backup_$(date +%Y%m%d).json
```

---

## Restore Testing Protocol

### Quarterly Restore Test (Recommended)

**Frequency**: Every quarter (3 months)

**Steps**:

1. **Create a Test Branch**:
   ```bash
   supabase branch create restore-test
   ```

2. **Restore to Branch**:
   The branch will automatically have the latest production data restored.

3. **Verify Data Integrity**:
   ```sql
   -- Check row counts
   SELECT 'profiles' as table_name, COUNT(*) as row_count FROM profiles
   UNION ALL SELECT 'accounts', COUNT(*) FROM accounts
   UNION ALL SELECT 'transactions', COUNT(*) FROM transactions
   UNION ALL SELECT 'categories', COUNT(*) FROM categories
   UNION ALL SELECT 'people', COUNT(*) FROM people
   UNION ALL SELECT 'businesses', COUNT(*) FROM businesses;
   ```

4. **Verify Application Functionality**:
   - Test authentication flow
   - Verify RLS policies work
   - Check that Edge Functions can connect

5. **Clean Up**:
   ```bash
   supabase branch delete restore-test
   ```

6. **Document Results**:
   - Date of test
   - Row counts verified
   - Any issues found
   - Remediation actions taken

---

## Disaster Recovery Procedures

### In Case of Data Loss

1. **Identify the Issue**:
   - Determine which tables are affected
   - Identify the timeframe of data loss

2. **Choose Recovery Point**:
   - Most recent backup
   - Point-in-time recovery (if available on your plan)

3. **Restore Process**:
   ```bash
   # Create a restoration branch
   supabase branch create recovery
   
   # Push the backup
   psql < backup_file.sql
   
   # Verify data
   # ...
   
   # Swap with production (careful!)
   ```

4. **Post-Restore Validation**:
   - Run integrity checks
   - Verify user access
   - Test critical workflows

---

## Backup Secrets & Configuration

### Required GitHub Secrets

| Secret | Description |
|--------|-------------|
| `SUPABASE_STAGING_REF` | Staging project reference |
| `SUPABASE_PROD_REF` | Production project reference |
| `SUPABASE_DB_URL` | Production database URL |

### Backup Storage

- **Primary**: Supabase automated backups (in dashboard)
- **Secondary**: GitHub Actions artifacts (for critical migrations)
- **Export**: JSON exports to storage buckets (optional)

---

## Rollback Strategy

### Migration Rollback

1. **Never modify existing migrations** - always create a new one
2. **Example rollback migration**:
   ```sql
   -- 004_rollback_feature.sql
   -- Reverse the changes from migration 003
   
   -- Example: Drop a column added in previous migration
   ALTER TABLE transactions DROP COLUMN IF EXISTS temp_column;
   
   -- Example: Remove a function
   DROP FUNCTION IF EXISTS get_deprecated_function();
   ```

### Edge Function Rollback

1. **Redeploy Previous Version**:
   ```bash
   # Find the previous commit
   git log --oneline -10
   
   # Checkout previous version
   git checkout <previous-commit>
   
   # Deploy
   supabase functions deploy <function-name> --project-ref <ref>
   
   # Return to main
   git checkout main
   ```

2. **Git Tag Strategy**:
   - Tag releases: `git tag -a v1.0.0 -m "Production release"`
   - Easy to find previous working versions

---

## Monitoring & Alerts

### Recommended Checks

1. **Backup Success**: Set up alerts for failed backups
2. **Storage Usage**: Monitor database size growth
3. **RLS Violations**: Check for policy errors in logs

### Log Monitoring

```bash
# View database logs
supabase logs --project-ref <project-ref> --db

# View edge function logs  
supabase logs --project-ref <project-ref> --functions
```

---

## Contact & Escalation

- **Supabase Support**: https://supabase.com/dashboard/project/_/support
- **Emergency**: Create a support ticket with "Urgent" priority

---

## Last Verified

Date: 2026-03-13
Status: Supabase automated backups enabled (verified via dashboard)
Next Test: Q2 2026
