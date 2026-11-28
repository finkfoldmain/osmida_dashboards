-- =============================================================================
-- OSMIDA AI: PROPERTY MEDIA & 360 VIDEO UPGRADE
-- Run once in Supabase SQL Editor
-- =============================================================================

-- 1. Add 360° virtual tour / video link column to re_properties
ALTER TABLE public.re_properties
  ADD COLUMN IF NOT EXISTS video_360_url text;

-- 2. Create Public Storage Bucket for Venture Photos & PDF Brochures
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'property-media',
  'property-media',
  true,
  15728640, -- 15 MB max bucket limit (UI enforces 5 MB for photos, 15 MB for PDFs)
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 15728640;

-- 3. Storage RLS Policies so authenticated dashboard users can upload & Meta WhatsApp can read publicly
DROP POLICY IF EXISTS "Public read property-media" ON storage.objects;
CREATE POLICY "Public read property-media"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'property-media');

DROP POLICY IF EXISTS "Authenticated upload property-media" ON storage.objects;
CREATE POLICY "Authenticated upload property-media"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'property-media');

DROP POLICY IF EXISTS "Authenticated update property-media" ON storage.objects;
CREATE POLICY "Authenticated update property-media"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'property-media');

DROP POLICY IF EXISTS "Authenticated delete property-media" ON storage.objects;
CREATE POLICY "Authenticated delete property-media"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'property-media');
