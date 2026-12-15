-- Run this in your Supabase SQL Editor to enable cloud saves
create table if not exists public.player_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  unlocked_level int not null default 1,
  completed_levels int[] not null default '{}',
  total_deaths int not null default 0,
  best_deaths jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.player_progress enable row level security;

create policy "Users can read own progress"
  on public.player_progress for select
  using (auth.uid() = user_id);

create policy "Users can insert own progress"
  on public.player_progress for insert
  with check (auth.uid() = user_id);

create policy "Users can update own progress"
  on public.player_progress for update
  using (auth.uid() = user_id);
