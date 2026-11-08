# GitHub Secrets Setup Guide

This document describes the GitHub secrets needed for the Supabase CI/CD pipelines.

## Required Secrets

### For All Environments

| Secret | Description | How to Get |
|--------|-------------|------------|
| `SUPABASE_ACCESS_TOKEN` | Supabase CLI authentication token | Run: `npx supabase login` or create from https://supabase.com/dashboard/account/tokens |

### For Staging Environment

| Secret | Description | How to Get |
|--------|-------------|------------|
| `SUPABASE_STAGING_REF` | Staging project reference ID | From Supabase dashboard URL: `supabase.co/project/{ref}` |
| `WEBHOOK_SECRET` | Secret for webhook-handler function | Generate a secure random string |
| `CRON_SECRET` | Secret for scheduled-runner function | Generate a secure random string |

### For Production Environment

| Secret | Description | How to Get |
|--------|-------------|------------|
| `SUPABASE_PROD_REF` | Production project reference ID | From Supabase dashboard URL |
| `SUPABASE_DB_URL` | Production database URL | From Supabase dashboard: Settings > Database |
| `WEBHOOK_SECRET` | Secret for webhook-handler function | Generate a secure random string |
| `CRON_SECRET` | Secret for scheduled-runner function | Generate a secure random string |

## Setup Instructions

### 1. Get Supabase Access Token

```bash
# Using Supabase CLI
npx supabase login

# Or create manually:
# 1. Go to https://supabase.com/dashboard/account/tokens
# 2. Create a new token with appropriate scopes
# 3. Copy the token
```

### 2. Get Project References

1. Go to your Supabase project dashboard
2. The project reference is in the URL: `https://supabase.com/dashboard/project/{ref}/settings/general`
3. Copy the project ref (e.g., `llkyvmrsadrwiawbfcyt`)

### 3. Configure GitHub Secrets

```bash
# Using GitHub CLI (if available)
gh secret set SUPABASE_ACCESS_TOKEN --body "your-token-here"
gh secret set SUPABASE_STAGING_REF --body "your-staging-ref"
gh secret set SUPABASE_PROD_REF --body "your-prod-ref"
gh secret set SUPABASE_DB_URL --body "postgresql://..."
gh secret set WEBHOOK_SECRET --body "your-webhook-secret"
gh secret set CRON_SECRET --body "your-cron-secret"
```

Or via GitHub UI:
1. Go to Repository Settings > Secrets and variables > Actions
2. Click "New repository secret"
3. Add each secret

### 4. Generate Secure Secrets

```bash
# Generate random secrets
openssl rand -base64 32
# Or
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

## Verify Setup

After configuring secrets, you can verify by running the workflows:

1. **Test Staging Migration**:
   ```bash
   git commit --allow-empty -m "test: trigger staging migration"
   git push
   ```

2. **Check GitHub Actions**:
   - Go to: https://github.com/{org}/{repo}/actions
   - Verify the workflow runs successfully

## Security Best Practices

1. **Rotate secrets regularly** - At least every 90 days
2. **Use different secrets for staging/production**
3. **Never commit secrets to the repository**
4. **Use GitHub's secret scanning** - Enabled by default
5. **Review access** - Check who has access to secrets

## Troubleshooting

### "Invalid token" error
- Regenerate your Supabase access token
- Ensure the token has the correct scopes

### "Project not found" error
- Verify the project reference is correct
- Ensure you have access to the project

### "Permission denied" error
- Check that the token has proper project access
- Verify the project is active
