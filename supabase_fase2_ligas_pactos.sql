-- ============================================================================
-- RUPTURA-APP — FASE 2: LIGAS SEMANAIS (8 DIVISÕES) & OFENSIVA EM DUPLA (1v1)
-- 100% Idempotente · Compatível com RLS Estrito & Security/Performance Advisors
-- ============================================================================

-- 1. TABELA: weekly_league_members (Ligas Semanais em Chaves de 25 Jogadores)
CREATE TABLE IF NOT EXISTS public.weekly_league_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week_key text NOT NULL,
  tier text NOT NULL DEFAULT 'bronze'
    CHECK (tier IN ('bronze', 'silver', 'gold', 'sapphire', 'ruby', 'emerald', 'obsidian', 'apex')),
  bucket_index integer NOT NULL DEFAULT 0 CHECK (bucket_index >= 0),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  weekly_xp integer NOT NULL DEFAULT 0 CHECK (weekly_xp >= 0),
  promoted boolean NOT NULL DEFAULT false,
  relegated boolean NOT NULL DEFAULT false,
  reward_claimed boolean NOT NULL DEFAULT false,
  joined_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_weekly_league_user_week UNIQUE (week_key, user_id)
);

-- Índices de escala (ranking O(log n) mesmo com 100k+ usuários)
CREATE INDEX IF NOT EXISTS idx_weekly_league_bucket_xp
  ON public.weekly_league_members (week_key, tier, bucket_index, weekly_xp DESC);

CREATE INDEX IF NOT EXISTS idx_weekly_league_user_week
  ON public.weekly_league_members (user_id, week_key DESC);

ALTER TABLE public.weekly_league_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_league_members REPLICA IDENTITY FULL;

-- Helper SECURITY DEFINER em schema privado (fora da API PostgREST) para evitar recursão infinita em RLS
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM public, anon, authenticated;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.is_in_my_league_bucket(
  p_week_key text,
  p_tier text,
  p_bucket_index integer
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.weekly_league_members me
    WHERE me.user_id = (select auth.uid())
      AND me.week_key = p_week_key
      AND me.tier = p_tier
      AND me.bucket_index = p_bucket_index
  );
$$;

REVOKE ALL ON FUNCTION private.is_in_my_league_bucket(text, text, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION private.is_in_my_league_bucket(text, text, integer) TO authenticated, service_role;

DROP POLICY IF EXISTS "weekly_league_select_authenticated" ON public.weekly_league_members;
CREATE POLICY "weekly_league_select_authenticated"
  ON public.weekly_league_members
  FOR SELECT
  TO authenticated
  USING (
    user_id = (select auth.uid())
    OR private.is_in_my_league_bucket(week_key, tier, bucket_index)
  );

-- Mutações de XP semanal / promoção / prêmio são exclusivamente autoritativas via backend (service_role)
REVOKE INSERT, UPDATE, DELETE ON public.weekly_league_members FROM anon, authenticated;
GRANT SELECT ON public.weekly_league_members TO authenticated;
GRANT ALL ON public.weekly_league_members TO service_role;

-- 2. TABELA: morning_pacts (Ofensiva em Dupla 1v1 + Botão "Mandar Energia")
CREATE TABLE IF NOT EXISTS public.morning_pacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_code text NOT NULL UNIQUE,
  creator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  partner_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'ended')),
  duo_streak integer NOT NULL DEFAULT 0 CHECK (duo_streak >= 0),
  best_duo_streak integer NOT NULL DEFAULT 0 CHECK (best_duo_streak >= 0),
  last_both_completed_date text,
  last_nudge_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  last_nudge_date text,
  milestone_7_claimed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Índices em todas as Foreign Keys e buscas frequentes
CREATE INDEX IF NOT EXISTS idx_morning_pacts_creator_status
  ON public.morning_pacts (creator_id, status);

CREATE INDEX IF NOT EXISTS idx_morning_pacts_partner_status
  ON public.morning_pacts (partner_id, status);

CREATE INDEX IF NOT EXISTS idx_morning_pacts_last_nudge_by
  ON public.morning_pacts (last_nudge_by)
  WHERE last_nudge_by IS NOT NULL;

ALTER TABLE public.morning_pacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.morning_pacts REPLICA IDENTITY FULL;

DROP POLICY IF EXISTS "morning_pacts_select_participants" ON public.morning_pacts;
CREATE POLICY "morning_pacts_select_participants"
  ON public.morning_pacts
  FOR SELECT
  TO authenticated
  USING (
    creator_id = (select auth.uid())
    OR partner_id = (select auth.uid())
  );

-- Mutações (criar, aceitar convite, cutucar, avançar streak, resgatar +100 Gold) passam pelo backend (service_role)
REVOKE INSERT, UPDATE, DELETE ON public.morning_pacts FROM anon, authenticated;
GRANT SELECT ON public.morning_pacts TO authenticated;
GRANT ALL ON public.morning_pacts TO service_role;

-- Triggers automáticos de updated_at (idempotentes)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'set_updated_at') THEN
    DROP TRIGGER IF EXISTS trg_weekly_league_updated_at ON public.weekly_league_members;
    CREATE TRIGGER trg_weekly_league_updated_at
      BEFORE UPDATE ON public.weekly_league_members
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

    DROP TRIGGER IF EXISTS trg_morning_pacts_updated_at ON public.morning_pacts;
    CREATE TRIGGER trg_morning_pacts_updated_at
      BEFORE UPDATE ON public.morning_pacts
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- 3. PUBLICAÇÃO REALTIME (Idempotente)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'weekly_league_members'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.weekly_league_members;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'morning_pacts'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.morning_pacts;
    END IF;
  END IF;
END $$;
