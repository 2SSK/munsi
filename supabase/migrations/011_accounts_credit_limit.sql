-- Phase 3.5c: promote the mock-only accounts.credit_limit to a real column.
-- currency + is_active already exist (001_init_schema.sql), so this migration
-- only adds the missing credit_limit. RLS is unaffected (column addition).
alter table public.accounts
  add column credit_limit numeric(12, 2);

comment on column public.accounts.credit_limit is
  'Optional credit limit for credit-account types (mock-only field promoted in Phase 3.5c).';