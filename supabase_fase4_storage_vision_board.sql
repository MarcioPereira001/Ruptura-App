-- ============================================================================
-- RUPTURA-APP — FASE 4: BUCKET PRIVADO SUPABASE STORAGE PARA VISION BOARD
-- 100% Idempotente · Isolamento Estrito por Usuário via RLS (auth.uid())
-- ============================================================================

-- 1. Cria bucket privado 'vision-board' (5 MB max, apenas JPEG/PNG/WebP)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'vision-board',
  'vision-board',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Políticas RLS estritas em storage.objects (pasta raiz = auth.uid())
DROP POLICY IF EXISTS "vision_board_select_own" ON storage.objects;
CREATE POLICY "vision_board_select_own"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'vision-board'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

DROP POLICY IF EXISTS "vision_board_insert_own" ON storage.objects;
CREATE POLICY "vision_board_insert_own"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'vision-board'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

DROP POLICY IF EXISTS "vision_board_delete_own" ON storage.objects;
CREATE POLICY "vision_board_delete_own"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'vision-board'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

DROP POLICY IF EXISTS "vision_board_update_own" ON storage.objects;
CREATE POLICY "vision_board_update_own"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'vision-board'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'vision-board'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );
