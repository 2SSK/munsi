-- =============================================================================
-- MIGRATION: 003_storage_policies.sql
-- Phase 2 — Storage buckets and RLS policies for Munsi finance app
-- Agent: backend-dev + security-engineer
-- =============================================================================
-- Buckets created:
--   avatars — public read, owner write, 5MB, images only
--   attachments — private owner-only, 20MB, images + PDF
--   exports — private owner-only, 50MB, CSV + JSON
-- Path convention: {bucket}/{user_id}/...
-- =============================================================================

-- -----------------------------------------------------------------------------
-- STORAGE BUCKETS
-- -----------------------------------------------------------------------------
-- Create avatars bucket (public read for profile pictures)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO NOTHING;

-- Create attachments bucket (private - owner only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('attachments', 'attachments', false, 20971520, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/pdf', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- Create exports bucket (private - owner only, for CSV/JSON exports)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('exports', 'exports', false, 52428800, ARRAY['text/csv', 'application/json', 'application/octet-stream'])
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- STORAGE RLS POLICIES
-- -----------------------------------------------------------------------------
-- Enable RLS on storage.objects
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- AVATARS BUCKET POLICIES
-- -----------------------------------------------------------------------------

-- Public read for avatars bucket (anyone can view profile pictures)
CREATE POLICY "avatars_public_read" ON storage.objects
  FOR SELECT
  USING (bucket_id = 'avatars');

-- Owner can insert avatars
CREATE POLICY "avatars_owner_insert" ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- Owner can update their avatars
CREATE POLICY "avatars_owner_update" ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- Owner can delete their avatars
CREATE POLICY "avatars_owner_delete" ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- -----------------------------------------------------------------------------
-- ATTACHMENTS BUCKET POLICIES (Private - owner only)
-- -----------------------------------------------------------------------------

-- Owner can select their attachments
CREATE POLICY "attachments_owner_select" ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'attachments'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- Owner can insert attachments
CREATE POLICY "attachments_owner_insert" ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'attachments'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- Owner can update their attachments
CREATE POLICY "attachments_owner_update" ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'attachments'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- Owner can delete their attachments
CREATE POLICY "attachments_owner_delete" ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'attachments'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- -----------------------------------------------------------------------------
-- EXPORTS BUCKET POLICIES (Private - owner only)
-- -----------------------------------------------------------------------------

-- Owner can select their exports
CREATE POLICY "exports_owner_select" ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'exports'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- Owner can insert exports
CREATE POLICY "exports_owner_insert" ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'exports'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- Owner can delete their exports
CREATE POLICY "exports_owner_delete" ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'exports'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );
