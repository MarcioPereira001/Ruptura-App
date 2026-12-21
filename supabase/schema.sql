-- ============================================================================
-- RUPTURA — SCHEMA COMPLETO IDEMPOTENTE SUPABASE
-- PostgreSQL + Auth Trigger + RLS (InitPlan Optimized) + Segurança de E-mail + RPC + Realtime
-- Ritual Matinal · Protocolo de Ativação (Mente e Corpo) · Hábitos & Performance
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Perfis de Usuários (sincronizado com auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  email text unique not null,
  full_name text not null,
  bio text not null default '',
  xp integer not null default 0,
  gold integer not null default 0,
  streak integer not null default 0,
  best_streak integer not null default 0,
  total_completed_days integer not null default 0,
  total_pages_read integer not null default 0,
  total_journal_entries integer not null default 0,
  avatar_config jsonb not null default '{}'::jsonb,
  preferences jsonb not null default '{}'::jsonb,
  share_achievements boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Metas de Ápice (por área da vida)
create table if not exists public.goals_level10 (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  life_area text not null check (life_area in ('SAUDE','FINANCAS','CARREIRA','RELACIONAMENTOS','MENTALIDADE','ESPIRITUALIDADE')),
  current_score integer not null default 5 check (current_score between 1 and 10),
  target_score integer not null default 10 check (target_score between 1 and 10),
  deep_why text not null default '',
  identity_commitment text not null default '',
  committed_action text not null default '',
  frequency_label text not null default 'Diário',
  target_date date,
  progress_pct integer not null default 0 check (progress_pct between 0 and 100),
  status text not null default 'active' check (status in ('active','achieved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Tarefas Matinais (Protocolo de Ativação + Tarefas Personalizadas)
create table if not exists public.morning_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  goal_id uuid references public.goals_level10(id) on delete set null,
  title text not null,
  description text not null default '',
  saver_type text not null check (saver_type in ('SILENCE','AFFIRMATIONS','VISUALIZATION','EXERCISE','READING','SCRIBING','CUSTOM')),
  fiee text not null check (fiee in ('FISICA','INTELECTUAL','EMOCIONAL','ESPIRITUAL')),
  life_area text not null,
  duration_minutes integer not null default 10,
  six_min_duration_seconds integer not null default 60,
  scheduled_time text not null default '05:30',
  priority text not null default 'essencial' check (priority in ('essencial','alta','media')),
  target_metric_label text not null default 'minutos',
  target_metric_value integer not null default 10,
  days_of_week jsonb not null default '[0,1,2,3,4,5,6]'::jsonb,
  subtasks jsonb not null default '[]'::jsonb,
  sort_order integer not null default 1,
  is_default_book_task boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Afirmações Estruturadas (Construtor de 5 Passos)
create table if not exists public.affirmations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  life_area text not null,
  what_i_want text not null,
  why_i_want_it text not null,
  who_i_commit_to_be text not null,
  what_i_commit_to_do text not null,
  inspiring_quote text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Registro Diário de Progresso & IDA (100% Individual)
create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  log_date date not null,
  completed_task_ids jsonb not null default '[]'::jsonb,
  wake_steps_completed jsonb not null default '[]'::jsonb,
  nma_score integer not null default 1 check (nma_score between 1 and 6),
  minutes_focused integer not null default 0,
  pages_read_today integer not null default 0,
  routine_completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique(user_id, log_date)
);

-- 6. Diário Matinal Estruturado + Diário Pessoal Íntimo (100% Privado do Usuário)
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  entry_date date not null,
  gratitude text not null default '',
  accomplishments text not null default '',
  improvements text not null default '',
  commitments text not null default '',
  daily_synopsis text not null default '',
  dominant_feeling text not null default '',
  what_i_did text not null default '',
  liked_most text not null default '',
  disliked_most text not null default '',
  feelings_notes text not null default '',
  private_diary_text text not null default '',
  mood_score integer not null default 8 check (mood_score between 1 and 10),
  energy_score integer not null default 8 check (energy_score between 1 and 10),
  pages_read integer not null default 0,
  book_title text not null default '',
  shared_to_feed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique(user_id, entry_date)
);

-- 5.1. Inscrições Web Push (VAPID · Lembretes mesmo com app fechado)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  timezone_offset_minutes integer not null default 180,
  last_sent_date text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.journal_entries add column if not exists dominant_feeling text not null default '';
alter table public.journal_entries add column if not exists what_i_did text not null default '';
alter table public.journal_entries add column if not exists liked_most text not null default '';
alter table public.journal_entries add column if not exists disliked_most text not null default '';
alter table public.journal_entries add column if not exists feelings_notes text not null default '';
alter table public.journal_entries add column if not exists private_diary_text text not null default '';
alter table public.journal_entries add column if not exists reading_insights text not null default '';
alter table public.journal_entries add column if not exists morning_checkin jsonb not null default '{}'::jsonb;

-- 7. Medalhas & Conquistas Desbloqueadas
create table if not exists public.user_medals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  medal_code text not null,
  unlocked_at timestamptz not null default now(),
  unique(user_id, medal_code)
);

-- 8. Hub da Comunidade (Opt-in Social Feed estilo Duolingo)
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_type text not null,
  title text not null,
  message text not null,
  badge_label text not null default 'Conquista',
  likes_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.post_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- 9. Grupos de Responsabilização (Accountability Partners)
create table if not exists public.accountability_groups (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid references public.profiles(id) on delete set null,
  name text not null,
  focus_area text not null,
  description text not null,
  wake_up_window text not null default '05:00 - 06:30',
  visibility text not null default 'open' check (visibility in ('open', 'private')),
  invite_code text,
  created_at timestamptz not null default now()
);

alter table public.accountability_groups
  add column if not exists creator_id uuid references public.profiles(id) on delete set null;

alter table public.accountability_groups
  add column if not exists visibility text not null default 'open';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'accountability_groups_visibility_check'
  ) then
    alter table public.accountability_groups
      add constraint accountability_groups_visibility_check check (visibility in ('open', 'private'));
  end if;
end $$;

alter table public.accountability_groups
  add column if not exists invite_code text;

create unique index if not exists idx_accountability_groups_invite_code
  on public.accountability_groups (upper(invite_code))
  where invite_code is not null;

create table if not exists public.group_members (
  group_id uuid not null references public.accountability_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- 10. Conexões Sociais (Seguir Praticantes & Ofensivas Juntos)
create table if not exists public.user_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint user_follows_no_self_follow check (follower_id <> following_id)
);

-- 11. Desafios Comunitários & Metas Coletivas de Ápice
create table if not exists public.community_challenges (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid references public.profiles(id) on delete set null,
  group_id uuid references public.accountability_groups(id) on delete cascade,
  title text not null,
  description text not null default '',
  challenge_type text not null default 'shared_goal' check (challenge_type in ('streak_squad', 'shared_goal', 'reading_sprint', 'savers_30d', 'morning_pact_1v1')),
  life_area text not null default 'MENTALIDADE' check (life_area in ('SAUDE','FINANCAS','CARREIRA','RELACIONAMENTOS','MENTALIDADE','ESPIRITUALIDADE')),
  target_value integer not null default 30 check (target_value >= 1),
  metric_label text not null default 'dias',
  target_date date,
  created_at timestamptz not null default now()
);

alter table public.community_challenges
  add column if not exists group_id uuid references public.accountability_groups(id) on delete cascade;

-- Migração idempotente para bancos já provisionados: garante 'morning_pact_1v1' no CHECK de challenge_type
do $$
declare
  c_name text;
begin
  for c_name in
    select conname
    from pg_constraint
    where conrelid = 'public.community_challenges'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%challenge_type%'
  loop
    execute format('alter table public.community_challenges drop constraint if exists %I', c_name);
  end loop;
  alter table public.community_challenges
    add constraint community_challenges_challenge_type_check
    check (challenge_type in ('streak_squad', 'shared_goal', 'reading_sprint', 'savers_30d', 'morning_pact_1v1'));
end $$;

create index if not exists idx_community_challenges_group_id
  on public.community_challenges(group_id)
  where group_id is not null;

create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.accountability_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  message_type text not null default 'checkin' check (message_type in ('checkin', 'encouragement', 'goal_update', 'milestone')),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_group_messages_group_created
  on public.group_messages(group_id, created_at desc);

create index if not exists idx_group_messages_user
  on public.group_messages(user_id);

create table if not exists public.challenge_participants (
  challenge_id uuid not null references public.community_challenges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  contribution_value integer not null default 0 check (contribution_value >= 0),
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

-- ============================================================================
-- ÍNDICES DE PERFORMANCE
-- ============================================================================
create index if not exists idx_profiles_xp_desc on public.profiles (xp desc);
create index if not exists idx_goals_user on public.goals_level10 (user_id);
create index if not exists idx_tasks_user_sort on public.morning_tasks (user_id, sort_order);
create index if not exists idx_morning_tasks_goal_id on public.morning_tasks (goal_id);
create index if not exists idx_affirmations_user on public.affirmations (user_id);
create index if not exists idx_daily_logs_user_date on public.daily_logs (user_id, log_date desc);
create index if not exists idx_journal_user_date on public.journal_entries (user_id, entry_date desc);
create index if not exists idx_user_medals_user on public.user_medals (user_id);
create index if not exists idx_community_posts_created on public.community_posts (created_at desc);
create index if not exists idx_community_posts_user on public.community_posts (user_id, created_at desc);
create index if not exists idx_group_members_user on public.group_members (user_id);
create index if not exists idx_push_subs_user on public.push_subscriptions (user_id);
create index if not exists idx_user_follows_follower on public.user_follows (follower_id);
create index if not exists idx_user_follows_following on public.user_follows (following_id);
create index if not exists idx_accountability_groups_creator on public.accountability_groups (creator_id);
create index if not exists idx_community_challenges_creator on public.community_challenges (creator_id);
create index if not exists idx_challenge_participants_user on public.challenge_participants (user_id);

-- ============================================================================
-- TRIGGERS: updated_at + likes_count + Auto-Criação de Profile em auth.users
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_goals_updated_at on public.goals_level10;
create trigger trg_goals_updated_at
  before update on public.goals_level10
  for each row execute function public.set_updated_at();

drop trigger if exists trg_tasks_updated_at on public.morning_tasks;
create trigger trg_tasks_updated_at
  before update on public.morning_tasks
  for each row execute function public.set_updated_at();

drop trigger if exists trg_affirmations_updated_at on public.affirmations;
create trigger trg_affirmations_updated_at
  before update on public.affirmations
  for each row execute function public.set_updated_at();

drop trigger if exists trg_daily_logs_updated_at on public.daily_logs;
create trigger trg_daily_logs_updated_at
  before update on public.daily_logs
  for each row execute function public.set_updated_at();

drop trigger if exists trg_journal_entries_updated_at on public.journal_entries;
create trigger trg_journal_entries_updated_at
  before update on public.journal_entries
  for each row execute function public.set_updated_at();

drop trigger if exists trg_push_subs_updated_at on public.push_subscriptions;
create trigger trg_push_subs_updated_at
  before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

create or replace function public.sync_post_likes_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT') then
    update public.community_posts
      set likes_count = (select count(*) from public.post_likes where post_id = new.post_id)
      where id = new.post_id;
    return new;
  elsif (tg_op = 'DELETE') then
    update public.community_posts
      set likes_count = (select count(*) from public.post_likes where post_id = old.post_id)
      where id = old.post_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_post_likes_sync on public.post_likes;
create trigger trg_post_likes_sync
  after insert or delete on public.post_likes
  for each row execute function public.sync_post_likes_count();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
  v_full_name text;
begin
  v_username := coalesce(
    nullif(trim(new.raw_user_meta_data->>'username'), ''),
    split_part(coalesce(new.email, new.id::text), '@', 1) || '_' || substr(new.id::text, 1, 6)
  );
  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    v_username
  );

  insert into public.profiles (id, username, email, full_name)
  values (new.id, lower(v_username), lower(coalesce(new.email, new.id::text || '@local.app')), v_full_name)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- ============================================================================
-- VIEW PÚBLICA SEGURA & PROTEÇÃO DA COLUNA EMAIL
-- ============================================================================
create or replace view public.public_profiles
with (security_invoker = true) as
select
  id,
  username,
  full_name,
  bio,
  xp,
  streak,
  best_streak,
  total_completed_days,
  total_pages_read,
  total_journal_entries,
  avatar_config,
  share_achievements,
  created_at,
  updated_at,
  gold
from public.profiles;

alter view public.public_profiles set (security_invoker = true);
revoke all on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;

revoke all on public.profiles from anon;
revoke select, insert, update, delete, references, trigger, truncate on public.profiles from authenticated;
grant select (
  id, username, full_name, bio, xp, gold, streak, best_streak,
  total_completed_days, total_pages_read, total_journal_entries,
  avatar_config, share_achievements, created_at, updated_at
) on public.profiles to authenticated;
grant insert (
  id, username, email, full_name, bio, avatar_config, preferences, share_achievements
) on public.profiles to authenticated;
grant update (
  full_name, bio, avatar_config, preferences, share_achievements
) on public.profiles to authenticated;

-- Helper SECURITY DEFINER em schema privado (fora da API PostgREST) para checar filiação em grupo sem recursão infinita em RLS
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_group_member(p_group_id uuid, p_user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select
    p_user_id is not null
    and p_user_id = (select auth.uid())
    and exists (
      select 1 from public.group_members gm
      where gm.group_id = p_group_id and gm.user_id = p_user_id
    );
$$;

revoke all on function private.is_group_member(uuid, uuid) from public, anon;
grant execute on function private.is_group_member(uuid, uuid) to authenticated, service_role;

-- ============================================================================
-- RPC ATÔMICA DE CURTIDA ("Incentivar")
-- ============================================================================
create or replace function public.toggle_post_like(p_post_id uuid)
returns table (post_id uuid, likes_count integer, liked_by_me boolean)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_exists boolean;
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado';
  end if;

  select exists (
    select 1 from public.post_likes pl
    where pl.post_id = p_post_id and pl.user_id = v_uid
  ) into v_exists;

  if v_exists then
    delete from public.post_likes pl
    where pl.post_id = p_post_id and pl.user_id = v_uid;
  else
    insert into public.post_likes (post_id, user_id)
    values (p_post_id, v_uid)
    on conflict do nothing;
  end if;

  return query
  select
    cp.id,
    cp.likes_count,
    not v_exists
  from public.community_posts cp
  where cp.id = p_post_id;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.sync_post_likes_count() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.toggle_post_like(uuid) from public, anon;
grant execute on function public.toggle_post_like(uuid) to authenticated, service_role;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — IDEMPOTENTE E OTIMIZADA COM INITPLAN (select auth.uid())
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.goals_level10 enable row level security;
alter table public.morning_tasks enable row level security;
alter table public.affirmations enable row level security;
alter table public.daily_logs enable row level security;
alter table public.journal_entries enable row level security;
alter table public.user_medals enable row level security;
alter table public.community_posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.accountability_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists "Tasks: owner only" on public.morning_tasks;
create policy "Tasks: owner only" on public.morning_tasks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Goals: owner only" on public.goals_level10;
create policy "Goals: owner only" on public.goals_level10
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Affirmations: owner only" on public.affirmations;
create policy "Affirmations: owner only" on public.affirmations
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Daily logs: owner only" on public.daily_logs;
create policy "Daily logs: owner only" on public.daily_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Journal: owner only" on public.journal_entries;
create policy "Journal: owner only" on public.journal_entries
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Push subscriptions: owner only" on public.push_subscriptions;
create policy "Push subscriptions: owner only" on public.push_subscriptions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Profiles: readable by authenticated" on public.profiles;
create policy "Profiles: readable by authenticated" on public.profiles
  for select to authenticated
  using (true);

drop policy if exists "Profiles: self insert" on public.profiles;
create policy "Profiles: self insert" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Profiles: self update" on public.profiles;
create policy "Profiles: self update" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Medals: readable" on public.user_medals;
create policy "Medals: readable" on public.user_medals
  for select to authenticated
  using (true);

-- Segurança: medalhas são concedidas exclusivamente pelo backend (service_role)
drop policy if exists "Medals: self insert" on public.user_medals;

drop policy if exists "Feed: readable" on public.community_posts;
create policy "Feed: readable" on public.community_posts
  for select to authenticated
  using (true);

drop policy if exists "Feed: insert own when opt-in" on public.community_posts;
create policy "Feed: insert own when opt-in" on public.community_posts
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.share_achievements = true
    )
  );

drop policy if exists "Feed: delete own" on public.community_posts;
create policy "Feed: delete own" on public.community_posts
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Likes: readable" on public.post_likes;
create policy "Likes: readable" on public.post_likes
  for select to authenticated
  using (true);

drop policy if exists "Likes: insert own" on public.post_likes;
create policy "Likes: insert own" on public.post_likes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Likes: delete own" on public.post_likes;
create policy "Likes: delete own" on public.post_likes
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Groups: readable" on public.accountability_groups;
create policy "Groups: readable" on public.accountability_groups
  for select to authenticated
  using (
    visibility = 'open'
    or creator_id = (select auth.uid())
    or private.is_group_member(id, (select auth.uid()))
  );

drop policy if exists "Groups: authenticated insert" on public.accountability_groups;
create policy "Groups: authenticated insert" on public.accountability_groups
  for insert to authenticated
  with check ((select auth.uid()) = creator_id or creator_id is null);

drop policy if exists "Group members: readable" on public.group_members;
create policy "Group members: readable" on public.group_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.accountability_groups g
      where g.id = group_id
        and (
          g.visibility = 'open'
          or g.creator_id = (select auth.uid())
          or private.is_group_member(g.id, (select auth.uid()))
        )
    )
  );

drop policy if exists "Group members: insert own" on public.group_members;
create policy "Group members: insert own" on public.group_members
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.accountability_groups g
      where g.id = group_id
        and (
          g.visibility = 'open'
          or g.creator_id = (select auth.uid())
        )
    )
  );

drop policy if exists "Group members: delete own" on public.group_members;
create policy "Group members: delete own" on public.group_members
  for delete to authenticated
  using ((select auth.uid()) = user_id);

alter table public.user_follows enable row level security;
alter table public.community_challenges enable row level security;
alter table public.challenge_participants enable row level security;

drop policy if exists "Follows: readable" on public.user_follows;
create policy "Follows: readable" on public.user_follows
  for select to authenticated
  using (true);

drop policy if exists "Follows: insert own" on public.user_follows;
create policy "Follows: insert own" on public.user_follows
  for insert to authenticated
  with check ((select auth.uid()) = follower_id);

drop policy if exists "Follows: delete own" on public.user_follows;
create policy "Follows: delete own" on public.user_follows
  for delete to authenticated
  using ((select auth.uid()) = follower_id);

drop policy if exists "Challenges: readable" on public.community_challenges;
create policy "Challenges: readable" on public.community_challenges
  for select to authenticated
  using (
    group_id is null
    or exists (
      select 1 from public.accountability_groups g
      where g.id = group_id
        and (
          g.visibility = 'open'
          or g.creator_id = (select auth.uid())
          or private.is_group_member(g.id, (select auth.uid()))
        )
    )
  );

drop policy if exists "Challenges: authenticated insert" on public.community_challenges;
create policy "Challenges: authenticated insert" on public.community_challenges
  for insert to authenticated
  with check ((select auth.uid()) = creator_id or creator_id is null);

drop policy if exists "Challenge participants: readable" on public.challenge_participants;
create policy "Challenge participants: readable" on public.challenge_participants
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.community_challenges cc
      where cc.id = challenge_id
        and (
          cc.group_id is null
          or exists (
            select 1 from public.accountability_groups g
            where g.id = cc.group_id
              and (
                g.visibility = 'open'
                or g.creator_id = (select auth.uid())
                or private.is_group_member(g.id, (select auth.uid()))
              )
          )
        )
    )
  );

drop policy if exists "Challenge participants: insert own" on public.challenge_participants;
create policy "Challenge participants: insert own" on public.challenge_participants
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.community_challenges cc
      where cc.id = challenge_id
        and (
          cc.group_id is null
          or exists (
            select 1 from public.accountability_groups g
            where g.id = cc.group_id
              and (
                g.visibility = 'open'
                or g.creator_id = (select auth.uid())
                or private.is_group_member(g.id, (select auth.uid()))
              )
          )
        )
    )
  );

-- Segurança: contribuição em desafios é validada e atualizada exclusivamente pelo backend (service_role)
drop policy if exists "Challenge participants: update own" on public.challenge_participants;

drop policy if exists "Challenge participants: delete own" on public.challenge_participants;
create policy "Challenge participants: delete own" on public.challenge_participants
  for delete to authenticated
  using ((select auth.uid()) = user_id);

alter table public.group_messages enable row level security;

drop policy if exists "Group messages: readable by group visibility or member" on public.group_messages;
create policy "Group messages: readable by group visibility or member" on public.group_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.accountability_groups g
      where g.id = group_id
        and (
          g.visibility = 'open'
          or g.creator_id = (select auth.uid())
          or private.is_group_member(g.id, (select auth.uid()))
        )
    )
  );

drop policy if exists "Group messages: member insert" on public.group_messages;
create policy "Group messages: member insert" on public.group_messages
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.accountability_groups g
      where g.id = group_id
        and (
          g.creator_id = (select auth.uid())
          or private.is_group_member(g.id, (select auth.uid()))
        )
    )
  );

drop policy if exists "Group messages: owner delete" on public.group_messages;
create policy "Group messages: owner delete" on public.group_messages
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- REALTIME PUBLICATION + REPLICA IDENTITY FULL (Comunidade + Multi-Dispositivo)
-- ============================================================================
alter table public.community_posts replica identity full;
alter table public.post_likes replica identity full;
alter table public.profiles replica identity full;
alter table public.accountability_groups replica identity full;
alter table public.group_members replica identity full;
alter table public.group_messages replica identity full;
alter table public.user_follows replica identity full;
alter table public.community_challenges replica identity full;
alter table public.challenge_participants replica identity full;
alter table public.user_medals replica identity full;
alter table public.daily_logs replica identity full;
alter table public.journal_entries replica identity full;
alter table public.morning_tasks replica identity full;
alter table public.goals_level10 replica identity full;
alter table public.affirmations replica identity full;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'community_posts',
    'post_likes',
    'profiles',
    'accountability_groups',
    'group_members',
    'group_messages',
    'user_follows',
    'community_challenges',
    'challenge_participants',
    'user_medals',
    'daily_logs',
    'journal_entries',
    'morning_tasks',
    'goals_level10',
    'affirmations'
  ] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end;
$$;

-- ============================================================================
-- GRUPOS & DESAFIOS INICIAIS (Idempotente)
-- ============================================================================
insert into public.accountability_groups (id, name, focus_area, description, wake_up_window)
values
  ('00000000-0000-4000-a000-000000000001', 'Clube das 5h · Foco & Carreira', 'CARREIRA', 'Parceiros de evolução comprometidos com o Protocolo de Ativação (Mente e Corpo) entre 05:00 e 06:30 antes de abrir e-mails.', '05:00 - 06:30'),
  ('00000000-0000-4000-a000-000000000002', 'Jornada 30 Dias · Alta Performance', 'SAUDE', 'Apoio mútuo para atravessar as 3 fases (Ruptura de Inércia, Tração Neural e Identidade Consolidada) sem falhar dois dias seguidos.', '05:30 - 07:30'),
  ('00000000-0000-4000-a000-000000000003', 'Leitores & Ritual Express (6 Min)', 'MENTALIDADE', 'Para profissionais com rotinas intensas que mantêm consistência inabalável de leitura e diário estruturado.', '06:00 - 08:00')
on conflict (id) do nothing;

insert into public.community_challenges (id, creator_id, title, description, challenge_type, life_area, target_value, metric_label, target_date)
values
  ('00000000-0000-4000-b000-000000000001', null, 'Esquadrão 30 Dias de Ruptura', 'Somar 30 dias de ofensiva coletiva concluindo o Protocolo de Ativação antes das 07h.', 'streak_squad', 'SAUDE', 30, 'dias de ofensiva', (current_date + interval '30 days')::date),
  ('00000000-0000-4000-b000-000000000002', null, 'Meta Coletiva de Ápice · 500 Páginas', 'Ler 10+ páginas por manhã em equipe para acelerar nossa evolução intelectual.', 'reading_sprint', 'MENTALIDADE', 500, 'páginas lidas', (current_date + interval '30 days')::date),
  ('00000000-0000-4000-b000-000000000003', null, 'Pacto Ignição Máxima · IDA 6 em Dupla/Grupo', 'Acumular 50 despertares com protocolo completo entre os parceiros da meta.', 'shared_goal', 'CARREIRA', 50, 'manhãs com ignição total', (current_date + interval '30 days')::date)
on conflict (id) do nothing;

-- ============================================================================
-- 16. FEEDBACKS DOS USUÁRIOS (user_feedbacks)
-- ============================================================================
create table if not exists public.user_feedbacks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null default 'sugestao'
    check (category in ('sugestao', 'elogio', 'bug', 'duvida', 'outro')),
  rating integer not null default 5 check (rating between 1 and 5),
  message text not null,
  status text not null default 'novo'
    check (status in ('novo', 'lido', 'resolvido')),
  admin_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_feedbacks_user_id on public.user_feedbacks(user_id);
create index if not exists idx_user_feedbacks_created_at on public.user_feedbacks(created_at desc);

-- ============================================================================
-- 17. RELEASES & DEPLOYS VALIDADOS PELO ADMIN (app_releases)
-- ============================================================================
create table if not exists public.app_releases (
  id uuid primary key default gen_random_uuid(),
  version_tag text not null unique,
  notes text not null default '',
  validated_by text not null default 'admin@ruptura.app',
  is_active boolean not null default true,
  validated_at timestamptz not null default now()
);

create index if not exists idx_app_releases_active on public.app_releases(is_active, validated_at desc);

-- ============================================================================
-- 18. LOGS E TELEMETRIA DO SISTEMA (system_logs)
-- ============================================================================
create table if not exists public.system_logs (
  id uuid primary key default gen_random_uuid(),
  level text not null default 'INFO'
    check (level in ('INFO', 'WARN', 'ERROR', 'AUTH', 'SYNC', 'ADMIN', 'DEPLOY')),
  method text not null default '',
  path text not null default '',
  status_code integer not null default 200,
  latency_ms integer not null default 0,
  user_id uuid references public.profiles(id) on delete set null,
  message text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_system_logs_created_at on public.system_logs(created_at desc);
create index if not exists idx_system_logs_level on public.system_logs(level);

alter table public.user_feedbacks enable row level security;
alter table public.app_releases enable row level security;
alter table public.system_logs enable row level security;

drop policy if exists "Feedbacks: owner select" on public.user_feedbacks;
create policy "Feedbacks: owner select" on public.user_feedbacks
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Feedbacks: owner insert" on public.user_feedbacks;
create policy "Feedbacks: owner insert" on public.user_feedbacks
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Releases: readable by all" on public.app_releases;
drop policy if exists "Releases: readable by authenticated" on public.app_releases;
create policy "Releases: readable by authenticated" on public.app_releases
  for select to authenticated
  using (true);

drop policy if exists "System logs: service role only" on public.system_logs;
create policy "System logs: service role only" on public.system_logs
  for all to service_role
  using (true)
  with check (true);

-- ============================================================================
-- 19. HISTÓRICO DE DEDUPLICAÇÃO DE ALARMES E CUIDADO IA (ai_care_log)
-- ============================================================================
create table if not exists public.ai_care_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  trigger_type text not null,
  event_key text not null,
  title text not null default '',
  body text not null default '',
  source text not null default 'fallback',
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_care_log_user_event
  on public.ai_care_log(user_id, event_key, created_at desc);
create index if not exists idx_ai_care_log_created_at
  on public.ai_care_log(created_at desc);

alter table public.ai_care_log enable row level security;

drop policy if exists "AI care log: service role only" on public.ai_care_log;
create policy "AI care log: service role only" on public.ai_care_log
  for all to service_role
  using (true)
  with check (true);

-- Triggers updated_at para tabelas adicionais
drop trigger if exists trg_challenge_participants_updated_at on public.challenge_participants;
create trigger trg_challenge_participants_updated_at
  before update on public.challenge_participants
  for each row execute function public.set_updated_at();

drop trigger if exists trg_user_feedbacks_updated_at on public.user_feedbacks;
create trigger trg_user_feedbacks_updated_at
  before update on public.user_feedbacks
  for each row execute function public.set_updated_at();

alter table public.user_feedbacks replica identity full;
alter table public.app_releases replica identity full;

do $$
declare
  tbl text;
begin
  foreach tbl in array array['user_feedbacks', 'app_releases'] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end;
$$;

-- ============================================================================
-- 20. HARDENING ADICIONAL: ÍNDICES DE FK, CONSTRAINTS, FILA DE IA & MANUTENÇÃO
-- ============================================================================
create index if not exists idx_system_logs_user_id
  on public.system_logs (user_id)
  where user_id is not null;

create index if not exists idx_post_likes_user_id
  on public.post_likes (user_id);

update public.morning_tasks set duration_minutes = 1 where duration_minutes < 1;
update public.morning_tasks set six_min_duration_seconds = 15 where six_min_duration_seconds < 15;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'morning_tasks_duration_positive'
  ) then
    alter table public.morning_tasks
      add constraint morning_tasks_duration_positive check (duration_minutes between 1 and 180);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'morning_tasks_six_min_positive'
  ) then
    alter table public.morning_tasks
      add constraint morning_tasks_six_min_positive check (six_min_duration_seconds between 15 and 300);
  end if;
end $$;

drop policy if exists "Groups: creator update" on public.accountability_groups;
create policy "Groups: creator update" on public.accountability_groups
  for update to authenticated
  using ((select auth.uid()) = creator_id)
  with check ((select auth.uid()) = creator_id);

drop policy if exists "Groups: creator delete" on public.accountability_groups;
create policy "Groups: creator delete" on public.accountability_groups
  for delete to authenticated
  using ((select auth.uid()) = creator_id);

drop policy if exists "Challenges: creator update" on public.community_challenges;
create policy "Challenges: creator update" on public.community_challenges
  for update to authenticated
  using ((select auth.uid()) = creator_id)
  with check ((select auth.uid()) = creator_id);

drop policy if exists "Challenges: creator delete" on public.community_challenges;
create policy "Challenges: creator delete" on public.community_challenges
  for delete to authenticated
  using ((select auth.uid()) = creator_id);

create table if not exists public.ai_pregenerated_queue (
  cache_key text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  trigger_type text not null,
  title text not null,
  body text not null,
  angry_phrase text,
  source text not null default 'gemini',
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_pregen_user_created
  on public.ai_pregenerated_queue (user_id, created_at desc);

alter table public.ai_pregenerated_queue enable row level security;

drop policy if exists "AI pregen queue: service role only" on public.ai_pregenerated_queue;
create policy "AI pregen queue: service role only" on public.ai_pregenerated_queue
  for all to service_role
  using (true)
  with check (true);

create or replace function public.prune_old_operational_logs(p_days integer default 30)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_days integer := greatest(7, least(365, coalesce(p_days, 30)));
begin
  delete from public.system_logs
    where created_at < now() - make_interval(days => v_days);
  delete from public.ai_care_log
    where created_at < now() - make_interval(days => v_days);
  delete from public.ai_pregenerated_queue
    where created_at < now() - interval '3 days';
end;
$$;

revoke all on function public.prune_old_operational_logs(integer) from public, anon, authenticated;
grant execute on function public.prune_old_operational_logs(integer) to service_role;

-- ============================================================================
-- MIGRAÇÃO GOLD (PEPITAS DE OURO) & LOJA DO AVATAR — 100% IDEMPOTENTE
-- ============================================================================
alter table public.profiles
  add column if not exists gold integer not null default 0;

-- Inicializa retroativamente a carteira goldWallet e a coluna gold para perfis existentes
update public.profiles
set
  gold = greatest(0, coalesce(total_completed_days, 0) * 80 + floor(coalesce(xp, 0) / 5.0)::integer),
  preferences = jsonb_set(
    coalesce(preferences, '{}'::jsonb),
    '{goldWallet}',
    jsonb_build_object(
      'initialized', true,
      'balance', greatest(0, coalesce(total_completed_days, 0) * 80 + floor(coalesce(xp, 0) / 5.0)::integer),
      'lifetimeEarned', greatest(0, coalesce(total_completed_days, 0) * 80 + floor(coalesce(xp, 0) / 5.0)::integer),
      'ownedItemIds', '[]'::jsonb,
      'rewardedKeys', '[]'::jsonb,
      'equippedCelebration', 'classic'
    ),
    true
  )
where coalesce((preferences->'goldWallet'->>'initialized')::boolean, false) = false;

-- Trigger automático para manter a coluna public.profiles.gold sempre sincronizada com preferences->goldWallet->balance
-- Hardening: impede que clientes 'authenticated' via PostgREST direto alterem goldWallet, gold ou _sessionVersion
create or replace function public.sync_profile_gold_from_preferences()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
begin
  if current_user = 'authenticated' then
    if tg_op = 'UPDATE' then
      new.gold := old.gold;
      if old.preferences is not null and old.preferences ? 'goldWallet' then
        new.preferences := jsonb_set(coalesce(new.preferences, '{}'::jsonb), '{goldWallet}', old.preferences->'goldWallet', true);
      elsif new.preferences is not null then
        new.preferences := new.preferences - 'goldWallet';
      end if;
      if old.preferences is not null and old.preferences ? '_sessionVersion' then
        new.preferences := jsonb_set(coalesce(new.preferences, '{}'::jsonb), '{_sessionVersion}', old.preferences->'_sessionVersion', true);
      elsif new.preferences is not null then
        new.preferences := new.preferences - '_sessionVersion';
      end if;
    else
      new.gold := 0;
      if new.preferences is not null then
        new.preferences := (new.preferences - 'goldWallet') - '_sessionVersion';
      end if;
    end if;
    return new;
  end if;

  if new.preferences is not null and jsonb_typeof(new.preferences->'goldWallet'->'balance') = 'number' then
    v_balance := greatest(0, floor((new.preferences->'goldWallet'->>'balance')::numeric)::integer);
    new.gold := v_balance;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_profile_gold on public.profiles;
create trigger trg_sync_profile_gold
  before insert or update of preferences on public.profiles
  for each row
  execute function public.sync_profile_gold_from_preferences();

revoke all on function public.sync_profile_gold_from_preferences() from public, anon, authenticated;

-- ============================================================================
-- MIGRAÇÃO V2: PREFERÊNCIAS DE MENSAGENS DO DIA (IA PERSONALIZADA) & RE-ONBOARDING
-- ============================================================================
-- Garante que todos os perfis existentes tenham careProfile.messagePreferences
-- populado e careSetupVersion = 0 (quando ainda não atualizaram para V2),
-- para que a nova tela de configuração inicial apareça uma única vez e depois
-- fique salva com careSetupVersion = 2 sem reabrir automaticamente.
update public.profiles
set
  preferences = jsonb_set(
    jsonb_set(
      coalesce(preferences, '{}'::jsonb),
      '{careProfile}',
      coalesce(preferences->'careProfile', '{}'::jsonb),
      true
    ),
    '{careProfile,careSetupVersion}',
    coalesce(preferences->'careProfile'->'careSetupVersion', '0'::jsonb),
    true
  ),
  updated_at = now()
where
  preferences->'careProfile' is null
  or preferences->'careProfile'->'careSetupVersion' is null;

-- Índice GIN em preferences para consultas administrativas e auditorias futuras
create index if not exists idx_profiles_preferences_gin
  on public.profiles using gin (preferences);

-- Índice composto em ai_care_log para checagem rápida de deduplicação (pre_alarm_morning, alarmes, etc.)
create index if not exists idx_ai_care_log_user_trigger_created
  on public.ai_care_log (user_id, trigger_type, created_at desc);

-- Índices compostos de escala (centenas/milhares de usuários no scheduler e workspace)
create index if not exists idx_daily_logs_user_completed_date
  on public.daily_logs (user_id, routine_completed, log_date desc);

create index if not exists idx_tasks_user_active_sort
  on public.morning_tasks (user_id, active, sort_order);

-- ============================================================================
-- FASE 2: LIGAS SEMANAIS (8 DIVISÕES) & OFENSIVA EM DUPLA (MORNING PACTS 1v1)
-- ============================================================================
create table if not exists public.weekly_league_members (
  id uuid primary key default gen_random_uuid(),
  week_key text not null,
  tier text not null default 'bronze'
    check (tier in ('bronze', 'silver', 'gold', 'sapphire', 'ruby', 'emerald', 'obsidian', 'apex')),
  bucket_index integer not null default 0 check (bucket_index >= 0),
  user_id uuid not null references public.profiles(id) on delete cascade,
  weekly_xp integer not null default 0 check (weekly_xp >= 0),
  promoted boolean not null default false,
  relegated boolean not null default false,
  reward_claimed boolean not null default false,
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_weekly_league_user_week unique (week_key, user_id)
);

create index if not exists idx_weekly_league_bucket_xp
  on public.weekly_league_members (week_key, tier, bucket_index, weekly_xp desc);

create index if not exists idx_weekly_league_user_week
  on public.weekly_league_members (user_id, week_key desc);

alter table public.weekly_league_members enable row level security;
alter table public.weekly_league_members replica identity full;

create or replace function private.is_in_my_league_bucket(
  p_week_key text,
  p_tier text,
  p_bucket_index integer
)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.weekly_league_members me
    where me.user_id = (select auth.uid())
      and me.week_key = p_week_key
      and me.tier = p_tier
      and me.bucket_index = p_bucket_index
  );
$$;

revoke all on function private.is_in_my_league_bucket(text, text, integer) from public, anon;
grant execute on function private.is_in_my_league_bucket(text, text, integer) to authenticated, service_role;

drop policy if exists "weekly_league_select_authenticated" on public.weekly_league_members;
create policy "weekly_league_select_authenticated"
  on public.weekly_league_members
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_in_my_league_bucket(week_key, tier, bucket_index)
  );

revoke insert, update, delete on public.weekly_league_members from anon, authenticated;
grant select on public.weekly_league_members to authenticated;
grant all on public.weekly_league_members to service_role;

drop trigger if exists trg_weekly_league_updated_at on public.weekly_league_members;
create trigger trg_weekly_league_updated_at
  before update on public.weekly_league_members
  for each row execute function public.set_updated_at();

create table if not exists public.morning_pacts (
  id uuid primary key default gen_random_uuid(),
  invite_code text not null unique,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  partner_id uuid references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'active', 'ended')),
  duo_streak integer not null default 0 check (duo_streak >= 0),
  best_duo_streak integer not null default 0 check (best_duo_streak >= 0),
  last_both_completed_date text,
  last_nudge_by uuid references public.profiles(id) on delete set null,
  last_nudge_date text,
  milestone_7_claimed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_morning_pacts_creator_status
  on public.morning_pacts (creator_id, status);

create index if not exists idx_morning_pacts_partner_status
  on public.morning_pacts (partner_id, status);

create index if not exists idx_morning_pacts_last_nudge_by
  on public.morning_pacts (last_nudge_by)
  where last_nudge_by is not null;

alter table public.morning_pacts enable row level security;
alter table public.morning_pacts replica identity full;

drop policy if exists "morning_pacts_select_participants" on public.morning_pacts;
create policy "morning_pacts_select_participants"
  on public.morning_pacts
  for select
  to authenticated
  using (
    creator_id = (select auth.uid())
    or partner_id = (select auth.uid())
  );

revoke insert, update, delete on public.morning_pacts from anon, authenticated;
grant select on public.morning_pacts to authenticated;
grant all on public.morning_pacts to service_role;

drop trigger if exists trg_morning_pacts_updated_at on public.morning_pacts;
create trigger trg_morning_pacts_updated_at
  before update on public.morning_pacts
  for each row execute function public.set_updated_at();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'weekly_league_members'
    ) then
      alter publication supabase_realtime add table public.weekly_league_members;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'morning_pacts'
    ) then
      alter publication supabase_realtime add table public.morning_pacts;
    end if;
  end if;
end $$;

-- ============================================================================
-- FASE 4: BUCKET PRIVADO SUPABASE STORAGE PARA VISION BOARD
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vision-board',
  'vision-board',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "vision_board_select_own" on storage.objects;
create policy "vision_board_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'vision-board'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "vision_board_insert_own" on storage.objects;
create policy "vision_board_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'vision-board'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "vision_board_update_own" on storage.objects;
create policy "vision_board_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'vision-board'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'vision-board'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "vision_board_delete_own" on storage.objects;
create policy "vision_board_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'vision-board'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ============================================================================
-- FASE 5: ROTINA MATINAL VS DIÁRIA, ADIÇÃO EM MASSA, YOUTUBE & LEMBRETES
-- ============================================================================
alter table public.morning_tasks
  add column if not exists routine_scope text not null default 'morning';

alter table public.morning_tasks
  add column if not exists task_format text not null default 'standard';

alter table public.morning_tasks
  add column if not exists youtube_url text not null default '';

alter table public.morning_tasks
  add column if not exists youtube_video_id text not null default '';

alter table public.morning_tasks
  add column if not exists reminder_enabled boolean not null default false;

alter table public.morning_tasks
  add column if not exists reminder_time text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_morning_tasks_routine_scope'
      and conrelid = 'public.morning_tasks'::regclass
  ) then
    alter table public.morning_tasks
      add constraint chk_morning_tasks_routine_scope
      check (routine_scope in ('morning', 'daily'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_morning_tasks_task_format'
      and conrelid = 'public.morning_tasks'::regclass
  ) then
    alter table public.morning_tasks
      add constraint chk_morning_tasks_task_format
      check (task_format in (
        'standard',
        'timer_exercise',
        'video_youtube',
        'reading',
        'writing',
        'affirmation',
        'checklist'
      ));
  end if;
end $$;

create index if not exists idx_tasks_user_scope_sort
  on public.morning_tasks (user_id, routine_scope, active, sort_order);





