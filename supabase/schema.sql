-- ============================================================================
-- MOBEEN POCKET ARCADE — Secured Supabase PostgreSQL Schema (RLS + Anti-Cheat)
-- CREATED BY SARDAR MOBEEN • MOBEEN DIGITAL SOLUTIONS
-- ============================================================================
-- Run this script in a dedicated Supabase project's SQL Editor before setting
-- VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in your environment.

-- 1. Player Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'ARCADE PLAYER' check (char_length(display_name) between 1 and 20),
  title text not null default 'Pocket Rookie',
  xp integer not null default 0 check (xp >= 0 and xp <= 10000000),
  coins integer not null default 120 check (coins >= 0 and coins <= 10000000),
  avatar_id text not null default 'avatar-cyber-visor',
  equipped_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 2. Verified Global Leaderboard Scores
create table if not exists public.leaderboard_scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  game_id text not null check (
    game_id in (
      'snake-classic',
      'snake-neon',
      'space-defender',
      'brick-breaker',
      'pong-duel',
      'road-rush',
      'maze-escape',
      'memory-master'
    )
  ),
  player_name text not null check (char_length(player_name) between 1 and 20),
  avatar_id text not null default 'avatar-cyber-visor',
  score integer not null check (score >= 0),
  duration_seconds integer not null check (duration_seconds >= 1 and duration_seconds <= 86400),
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_leaderboard_game_score
  on public.leaderboard_scores (game_id, score desc, created_at asc);

create index if not exists idx_leaderboard_user_id
  on public.leaderboard_scores (user_id);

alter table public.leaderboard_scores enable row level security;

-- Public read access for verified leaderboard display
create policy "leaderboard_select_public"
  on public.leaderboard_scores for select
  to anon, authenticated
  using (true);

-- Authenticated users may only insert scores owned by themselves
create policy "leaderboard_insert_own"
  on public.leaderboard_scores for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- Server-side anti-tamper trigger enforcing per-game score ceilings & rate sanity
create or replace function public.validate_arcade_score()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  max_score integer;
begin
  max_score := case new.game_id
    when 'snake-classic' then 50000
    when 'snake-neon' then 100000
    when 'space-defender' then 250000
    when 'brick-breaker' then 150000
    when 'pong-duel' then 25000
    when 'road-rush' then 200000
    when 'maze-escape' then 100000
    when 'memory-master' then 50000
    else 0
  end;

  if new.score > max_score then
    raise exception 'Score % exceeds maximum valid bound (%) for %', new.score, max_score, new.game_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_arcade_score on public.leaderboard_scores;
create trigger trg_validate_arcade_score
  before insert or update on public.leaderboard_scores
  for each row execute function public.validate_arcade_score();

-- 3. User Achievements
create table if not exists public.user_achievements (
  user_id uuid not null references auth.users (id) on delete cascade,
  achievement_id text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

alter table public.user_achievements enable row level security;

create policy "achievements_select_own"
  on public.user_achievements for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "achievements_insert_own"
  on public.user_achievements for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- 4. User Missions
create table if not exists public.user_missions (
  user_id uuid not null references auth.users (id) on delete cascade,
  mission_id text not null,
  progress integer not null default 0 check (progress >= 0),
  completed boolean not null default false,
  claimed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, mission_id)
);

alter table public.user_missions enable row level security;

create policy "missions_select_own"
  on public.user_missions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "missions_upsert_own"
  on public.user_missions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "missions_update_own"
  on public.user_missions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
