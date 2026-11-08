-- =============================================================================
-- MIGRATION: 006_realtime_replica_identity.sql
-- Phase 3.0 — Reconstructed local record of live migration
--             20260313172550_realtime_replica_identity
-- Agent: backend-developer
-- =============================================================================
-- This file exists so the local migration history matches the live database.
-- It is fully idempotent: applying it to the live project is a no-op, and it is
-- safe to run against a fresh database created from 001–005.
--
-- 001_init_schema.sql set REPLICA IDENTITY FULL on the five tables that
-- postgres_changes subscribers need row-level detail for:
--   transactions, people, people_transactions, businesses, business_transactions
--
-- This migration closes the gap for the remaining seven tables, so every
-- user-owned table in the public schema is FULL. With the default replica
-- identity (`d`, primary key only) an UPDATE or DELETE that does not change
-- the primary key replicates with an empty `old_record`, so a realtime
-- subscriber cannot tell which row changed. FULL sends the complete old row.
--
-- Verified live: all 12 public tables report relreplident = 'f'.
-- -----------------------------------------------------------------------------

ALTER TABLE public.accounts              REPLICA IDENTITY FULL;
ALTER TABLE public.attachments           REPLICA IDENTITY FULL;
ALTER TABLE public.audit_logs            REPLICA IDENTITY FULL;
ALTER TABLE public.budgets               REPLICA IDENTITY FULL;
ALTER TABLE public.categories            REPLICA IDENTITY FULL;
ALTER TABLE public.profiles              REPLICA IDENTITY FULL;
ALTER TABLE public.recurring_transactions REPLICA IDENTITY FULL;
