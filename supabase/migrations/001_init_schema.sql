-- =============================================================================
-- MIGRATION: 001_init_schema.sql
-- Phase 1 — Core schema for Munsi finance app
-- Agent: postgres-pro + backend-dev + security-engineer
-- =============================================================================
-- Tables created:
--   profiles, accounts, categories, transactions, attachments,
--   people, people_transactions, businesses, business_transactions,
--   recurring_transactions, budgets, audit_logs
-- =============================================================================

-- -----------------------------------------------------------------------------
-- EXTENSIONS
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -----------------------------------------------------------------------------
-- HELPER: updated_at trigger function
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- TABLE: profiles
-- Extends auth.users with app-specific data.
-- One row per authenticated user (created on sign-up via trigger).
-- -----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id              uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name       text,
  avatar_path     text,
  currency        text        NOT NULL DEFAULT 'USD',
  timezone        text        NOT NULL DEFAULT 'UTC',
  locale          text        NOT NULL DEFAULT 'en',
  metadata        jsonb       NOT NULL DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT NOW(),
  updated_at      timestamptz NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Auto-create profile row when a new auth user is created
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- TABLE: accounts
-- Financial accounts belonging to a user (cash, bank, credit, etc.)
-- -----------------------------------------------------------------------------
CREATE TABLE public.accounts (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name            text        NOT NULL,
  type            text        NOT NULL DEFAULT 'cash'
                              CHECK (type IN ('cash','bank','credit','wallet','investment','other')),
  balance         numeric(18,2) NOT NULL DEFAULT 0,
  currency        text        NOT NULL DEFAULT 'USD',
  color           text,
  is_active       boolean     NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT NOW(),
  updated_at      timestamptz NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_accounts_updated_at
  BEFORE UPDATE ON public.accounts
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX idx_accounts_user_id ON public.accounts (user_id);

-- -----------------------------------------------------------------------------
-- TABLE: categories
-- Hierarchical transaction categories. System-level when user_id IS NULL.
-- -----------------------------------------------------------------------------
CREATE TABLE public.categories (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        REFERENCES public.profiles(id) ON DELETE CASCADE,
  name            text        NOT NULL,
  type            text        NOT NULL DEFAULT 'expense'
                              CHECK (type IN ('expense','income','transfer')),
  icon            text,
  color           text,
  parent_id       uuid        REFERENCES public.categories(id) ON DELETE SET NULL,
  position        integer     NOT NULL DEFAULT 0,
  deleted_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT NOW(),
  updated_at      timestamptz NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX idx_categories_user_id ON public.categories (user_id);
CREATE INDEX idx_categories_parent_id ON public.categories (parent_id);

-- Partial index for active (non-deleted) categories
CREATE INDEX idx_categories_active ON public.categories (user_id, type)
  WHERE deleted_at IS NULL;

-- -----------------------------------------------------------------------------
-- TABLE: transactions
-- Core financial transactions linked to an account and category.
-- -----------------------------------------------------------------------------
CREATE TABLE public.transactions (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  account_id      uuid        NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  category_id     uuid        REFERENCES public.categories(id) ON DELETE SET NULL,
  type            text        NOT NULL CHECK (type IN ('income','expense','transfer')),
  amount          numeric(18,2) NOT NULL CHECK (amount > 0),
  currency        text        NOT NULL DEFAULT 'USD',
  description     text,
  payee           text,
  notes           text,
  status          text        NOT NULL DEFAULT 'posted'
                              CHECK (status IN ('posted','pending','reconciled','cancelled')),
  occurred_at     timestamptz NOT NULL DEFAULT NOW(),
  is_deleted      boolean     NOT NULL DEFAULT false,
  metadata        jsonb       NOT NULL DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT NOW(),
  updated_at      timestamptz NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Performance indexes
CREATE INDEX idx_transactions_user_occurred_at
  ON public.transactions (user_id, occurred_at DESC)
  WHERE is_deleted = false;

CREATE INDEX idx_transactions_account_occurred_at
  ON public.transactions (account_id, occurred_at DESC)
  WHERE is_deleted = false;

CREATE INDEX idx_transactions_category
  ON public.transactions (user_id, category_id)
  WHERE is_deleted = false;

CREATE INDEX idx_transactions_type_status
  ON public.transactions (user_id, type, status)
  WHERE is_deleted = false;

-- Enable realtime
ALTER TABLE public.transactions REPLICA IDENTITY FULL;

-- -----------------------------------------------------------------------------
-- TABLE: attachments
-- Files (receipts, invoices) attached to transactions.
-- Stored in Supabase Storage; this table tracks metadata.
-- -----------------------------------------------------------------------------
CREATE TABLE public.attachments (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  transaction_id  uuid        REFERENCES public.transactions(id) ON DELETE CASCADE,
  bucket          text        NOT NULL DEFAULT 'attachments',
  object_key      text        NOT NULL,
  mime_type       text,
  file_size       bigint,
  created_at      timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_attachments_user_id ON public.attachments (user_id);
CREATE INDEX idx_attachments_transaction_id ON public.attachments (transaction_id);
CREATE UNIQUE INDEX idx_attachments_object_key ON public.attachments (bucket, object_key);

-- -----------------------------------------------------------------------------
-- TABLE: people
-- Contacts for tracking money lent/borrowed.
-- -----------------------------------------------------------------------------
CREATE TABLE public.people (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name              text        NOT NULL,
  note              text,
  balance           numeric(18,2) NOT NULL DEFAULT 0,
  transaction_count integer     NOT NULL DEFAULT 0,
  created_at        timestamptz NOT NULL DEFAULT NOW(),
  updated_at        timestamptz NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_people_updated_at
  BEFORE UPDATE ON public.people
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX idx_people_user_id ON public.people (user_id);

-- Enable realtime
ALTER TABLE public.people REPLICA IDENTITY FULL;

-- -----------------------------------------------------------------------------
-- TABLE: people_transactions
-- Transactions associated with a person (lent/borrowed).
-- type: 'debit' = you gave them money, 'credit' = they gave you money
-- -----------------------------------------------------------------------------
CREATE TABLE public.people_transactions (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  person_id       uuid        NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  description     text        NOT NULL,
  amount          numeric(18,2) NOT NULL CHECK (amount > 0),
  type            text        NOT NULL CHECK (type IN ('credit','debit')),
  occurred_at     timestamptz NOT NULL DEFAULT NOW(),
  created_at      timestamptz NOT NULL DEFAULT NOW(),
  updated_at      timestamptz NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_people_transactions_updated_at
  BEFORE UPDATE ON public.people_transactions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX idx_people_transactions_user_id
  ON public.people_transactions (user_id, occurred_at DESC);
CREATE INDEX idx_people_transactions_person_id
  ON public.people_transactions (person_id, occurred_at DESC);

-- Trigger: keep people.balance and people.transaction_count in sync
CREATE OR REPLACE FUNCTION public.sync_person_balance()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_person_id uuid;
BEGIN
  v_person_id := COALESCE(NEW.person_id, OLD.person_id);

  UPDATE public.people
  SET
    balance = (
      SELECT COALESCE(SUM(CASE WHEN type = 'credit' THEN amount ELSE -amount END), 0)
      FROM public.people_transactions
      WHERE person_id = v_person_id
    ),
    transaction_count = (
      SELECT COUNT(*) FROM public.people_transactions WHERE person_id = v_person_id
    ),
    updated_at = NOW()
  WHERE id = v_person_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_sync_person_balance
  AFTER INSERT OR UPDATE OR DELETE ON public.people_transactions
  FOR EACH ROW EXECUTE FUNCTION public.sync_person_balance();

-- Enable realtime
ALTER TABLE public.people_transactions REPLICA IDENTITY FULL;

-- -----------------------------------------------------------------------------
-- TABLE: businesses
-- Income sources (freelance, salary, investment, etc.)
-- -----------------------------------------------------------------------------
CREATE TABLE public.businesses (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name              text        NOT NULL,
  type              text        NOT NULL DEFAULT 'other'
                                CHECK (type IN ('salary','business','freelance','investment','rental','other')),
  description       text,
  monthly_income    numeric(18,2) NOT NULL DEFAULT 0,
  total_income      numeric(18,2) NOT NULL DEFAULT 0,
  transaction_count integer     NOT NULL DEFAULT 0,
  last_activity     timestamptz,
  is_active         boolean     NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT NOW(),
  updated_at        timestamptz NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_businesses_updated_at
  BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX idx_businesses_user_id ON public.businesses (user_id);
CREATE INDEX idx_businesses_user_type ON public.businesses (user_id, type)
  WHERE is_active = true;

-- Enable realtime
ALTER TABLE public.businesses REPLICA IDENTITY FULL;

-- -----------------------------------------------------------------------------
-- TABLE: business_transactions
-- Transactions for a specific income source / business.
-- -----------------------------------------------------------------------------
CREATE TABLE public.business_transactions (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_id     uuid        NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  description     text        NOT NULL,
  amount          numeric(18,2) NOT NULL CHECK (amount > 0),
  type            text        NOT NULL CHECK (type IN ('income','expense')),
  category        text,
  notes           text,
  occurred_at     timestamptz NOT NULL DEFAULT NOW(),
  created_at      timestamptz NOT NULL DEFAULT NOW(),
  updated_at      timestamptz NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_business_transactions_updated_at
  BEFORE UPDATE ON public.business_transactions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX idx_business_transactions_user_id
  ON public.business_transactions (user_id, occurred_at DESC);
CREATE INDEX idx_business_transactions_business_id
  ON public.business_transactions (business_id, occurred_at DESC);

-- Trigger: keep businesses.total_income, transaction_count, last_activity in sync
CREATE OR REPLACE FUNCTION public.sync_business_stats()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_business_id uuid;
BEGIN
  v_business_id := COALESCE(NEW.business_id, OLD.business_id);

  UPDATE public.businesses
  SET
    total_income = (
      SELECT COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0)
      FROM public.business_transactions
      WHERE business_id = v_business_id
    ),
    transaction_count = (
      SELECT COUNT(*) FROM public.business_transactions WHERE business_id = v_business_id
    ),
    last_activity = (
      SELECT MAX(occurred_at) FROM public.business_transactions WHERE business_id = v_business_id
    ),
    updated_at = NOW()
  WHERE id = v_business_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_sync_business_stats
  AFTER INSERT OR UPDATE OR DELETE ON public.business_transactions
  FOR EACH ROW EXECUTE FUNCTION public.sync_business_stats();

-- Enable realtime
ALTER TABLE public.business_transactions REPLICA IDENTITY FULL;

-- -----------------------------------------------------------------------------
-- TABLE: recurring_transactions
-- Scheduled / recurring transaction templates.
-- -----------------------------------------------------------------------------
CREATE TABLE public.recurring_transactions (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  account_id      uuid        REFERENCES public.accounts(id) ON DELETE SET NULL,
  category_id     uuid        REFERENCES public.categories(id) ON DELETE SET NULL,
  type            text        NOT NULL CHECK (type IN ('income','expense')),
  amount          numeric(18,2) NOT NULL CHECK (amount > 0),
  currency        text        NOT NULL DEFAULT 'USD',
  description     text        NOT NULL,
  cron_expression text        NOT NULL DEFAULT '0 0 1 * *', -- monthly on 1st
  next_run_at     timestamptz,
  last_run_at     timestamptz,
  is_active       boolean     NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT NOW(),
  updated_at      timestamptz NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_recurring_transactions_updated_at
  BEFORE UPDATE ON public.recurring_transactions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX idx_recurring_transactions_user_id
  ON public.recurring_transactions (user_id)
  WHERE is_active = true;

CREATE INDEX idx_recurring_next_run
  ON public.recurring_transactions (next_run_at)
  WHERE is_active = true;

-- -----------------------------------------------------------------------------
-- TABLE: budgets
-- Monthly/weekly/yearly budget limits per category.
-- -----------------------------------------------------------------------------
CREATE TABLE public.budgets (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_id     uuid        REFERENCES public.categories(id) ON DELETE CASCADE,
  name            text        NOT NULL,
  amount          numeric(18,2) NOT NULL CHECK (amount > 0),
  period          text        NOT NULL DEFAULT 'monthly'
                              CHECK (period IN ('weekly','monthly','yearly')),
  start_date      date        NOT NULL DEFAULT CURRENT_DATE,
  is_active       boolean     NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT NOW(),
  updated_at      timestamptz NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_budgets_updated_at
  BEFORE UPDATE ON public.budgets
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX idx_budgets_user_id ON public.budgets (user_id)
  WHERE is_active = true;

-- -----------------------------------------------------------------------------
-- TABLE: audit_logs
-- Immutable log for important data changes.
-- -----------------------------------------------------------------------------
CREATE TABLE public.audit_logs (
  id              bigserial   PRIMARY KEY,
  user_id         uuid        REFERENCES public.profiles(id) ON DELETE SET NULL,
  table_name      text        NOT NULL,
  operation       text        NOT NULL CHECK (operation IN ('INSERT','UPDATE','DELETE')),
  record_id       uuid,
  old_data        jsonb,
  new_data        jsonb,
  created_at      timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_user_id ON public.audit_logs (user_id, created_at DESC);
CREATE INDEX idx_audit_logs_table ON public.audit_logs (table_name, operation, created_at DESC);

-- Generic audit trigger function
CREATE OR REPLACE FUNCTION public.log_audit_event()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.audit_logs (user_id, table_name, operation, record_id, old_data, new_data)
  VALUES (
    auth.uid(),
    TG_TABLE_NAME,
    TG_OP,
    COALESCE((NEW ->> 'id')::uuid, (OLD ->> 'id')::uuid),
    CASE WHEN TG_OP = 'DELETE' OR TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN to_jsonb(NEW) ELSE NULL END
  );
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Attach audit trigger to key tables
CREATE TRIGGER trg_audit_transactions
  AFTER INSERT OR UPDATE OR DELETE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();

CREATE TRIGGER trg_audit_accounts
  AFTER INSERT OR UPDATE OR DELETE ON public.accounts
  FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();

CREATE TRIGGER trg_audit_people
  AFTER INSERT OR UPDATE OR DELETE ON public.people
  FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();

CREATE TRIGGER trg_audit_businesses
  AFTER INSERT OR UPDATE OR DELETE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();

-- =============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Security enforced by: security-engineer
-- Pattern: (SELECT auth.uid()) = user_id  (SELECT caches uid per statement)
-- =============================================================================

-- profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;
CREATE POLICY "profiles_owner" ON public.profiles FOR ALL
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- accounts
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts FORCE ROW LEVEL SECURITY;
CREATE POLICY "accounts_owner" ON public.accounts FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- categories (user owns their own; system categories (user_id IS NULL) are readable by all)
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories FORCE ROW LEVEL SECURITY;
CREATE POLICY "categories_owner_or_system_read" ON public.categories FOR SELECT
  USING (user_id IS NULL OR (SELECT auth.uid()) = user_id);
CREATE POLICY "categories_owner_write" ON public.categories FOR INSERT
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "categories_owner_update" ON public.categories FOR UPDATE
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "categories_owner_delete" ON public.categories FOR DELETE
  USING ((SELECT auth.uid()) = user_id);

-- transactions
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions FORCE ROW LEVEL SECURITY;
CREATE POLICY "transactions_owner" ON public.transactions FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- attachments
ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attachments FORCE ROW LEVEL SECURITY;
CREATE POLICY "attachments_owner" ON public.attachments FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- people
ALTER TABLE public.people ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.people FORCE ROW LEVEL SECURITY;
CREATE POLICY "people_owner" ON public.people FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- people_transactions
ALTER TABLE public.people_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.people_transactions FORCE ROW LEVEL SECURITY;
CREATE POLICY "people_transactions_owner" ON public.people_transactions FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- businesses
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses FORCE ROW LEVEL SECURITY;
CREATE POLICY "businesses_owner" ON public.businesses FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- business_transactions
ALTER TABLE public.business_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_transactions FORCE ROW LEVEL SECURITY;
CREATE POLICY "business_transactions_owner" ON public.business_transactions FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- recurring_transactions
ALTER TABLE public.recurring_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_transactions FORCE ROW LEVEL SECURITY;
CREATE POLICY "recurring_transactions_owner" ON public.recurring_transactions FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- budgets
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets FORCE ROW LEVEL SECURITY;
CREATE POLICY "budgets_owner" ON public.budgets FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- audit_logs: users can only read their own logs; no direct write
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;
CREATE POLICY "audit_logs_owner_read" ON public.audit_logs FOR SELECT
  USING ((SELECT auth.uid()) = user_id);
