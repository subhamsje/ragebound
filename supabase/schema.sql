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

-- Real-time Discord-style chat messages
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id text not null,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_username text not null,
  content text not null,
  created_at timestamptz not null default now()
);

alter table public.chat_messages enable row level security;

create policy "Anyone can read chat messages"
  on public.chat_messages for select
  using (true);

create policy "Authenticated users can send chat messages"
  on public.chat_messages for insert
  with check (auth.uid() = sender_id);

create policy "Users can delete own messages"
  on public.chat_messages for delete
  using (auth.uid() = sender_id);

alter publication supabase_realtime add table public.chat_messages;

-- Friend requests (pending / accepted / declined)
create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_username text not null,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  receiver_username text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

alter table public.friend_requests enable row level security;

create policy "Users can view their own friend requests"
  on public.friend_requests for select
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

create policy "Users can send friend requests"
  on public.friend_requests for insert
  with check (auth.uid() = sender_id);

create policy "Receivers can update friend requests"
  on public.friend_requests for update
  using (auth.uid() = receiver_id);
