-- ============================================================================
-- RUPTURA-APP — FASE 5: ROTINA MATINAL VS DIÁRIA, ADIÇÃO EM MASSA,
-- FORMATOS DE TAREFA (YOUTUBE GUIADO BLOQUEADO) & LEMBRETES POR TAREFA
-- 100% Idempotente · Seguro para rodar sobre banco em produção sem perda de dados
-- ============================================================================

ALTER TABLE public.morning_tasks
  ADD COLUMN IF NOT EXISTS routine_scope text NOT NULL DEFAULT 'morning';

ALTER TABLE public.morning_tasks
  ADD COLUMN IF NOT EXISTS task_format text NOT NULL DEFAULT 'standard';

ALTER TABLE public.morning_tasks
  ADD COLUMN IF NOT EXISTS youtube_url text NOT NULL DEFAULT '';

ALTER TABLE public.morning_tasks
  ADD COLUMN IF NOT EXISTS youtube_video_id text NOT NULL DEFAULT '';

ALTER TABLE public.morning_tasks
  ADD COLUMN IF NOT EXISTS reminder_enabled boolean NOT NULL DEFAULT false;

ALTER TABLE public.morning_tasks
  ADD COLUMN IF NOT EXISTS reminder_time text NOT NULL DEFAULT '';

-- Constraints de integridade (idempotentes via bloco DO)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_morning_tasks_routine_scope'
      AND conrelid = 'public.morning_tasks'::regclass
  ) THEN
    ALTER TABLE public.morning_tasks
      ADD CONSTRAINT chk_morning_tasks_routine_scope
      CHECK (routine_scope IN ('morning', 'daily'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_morning_tasks_task_format'
      AND conrelid = 'public.morning_tasks'::regclass
  ) THEN
    ALTER TABLE public.morning_tasks
      ADD CONSTRAINT chk_morning_tasks_task_format
      CHECK (task_format IN (
        'standard',
        'timer_exercise',
        'video_youtube',
        'reading',
        'writing',
        'affirmation',
        'checklist'
      ));
  END IF;
END $$;

-- Índice composto para ordenação e filtragem rápida por escopo (Matinal vs Diária)
CREATE INDEX IF NOT EXISTS idx_tasks_user_scope_sort
  ON public.morning_tasks (user_id, routine_scope, active, sort_order);

-- Garante que todas as tarefas padrão do Protocolo Matinal fiquem sempre no escopo 'morning'
UPDATE public.morning_tasks
SET routine_scope = 'morning'
WHERE is_default_book_task = true
  AND routine_scope IS DISTINCT FROM 'morning';
