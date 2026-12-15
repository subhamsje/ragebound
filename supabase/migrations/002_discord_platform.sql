-- Phase 2: Complete Discord-style relational schema

create table if not exists public.servers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  icon_color text not null default '#6366f1',
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.server_members (
  server_id uuid not null references public.servers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  username text not null,
  role text not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (server_id, user_id)
);

create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers(id) on delete cascade,
  name text not null,
  topic text not null default '',
  is_private boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.invitations (
  code text primary key,
  server_id uuid not null references public.servers(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  max_uses int,
  uses int not null default 0,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (message_id, user_id, emoji)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.blocked_users (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

-- Indexes for fast queries
create index if not exists idx_chat_messages_channel_time on public.chat_messages(channel_id, created_at);
create index if not exists idx_server_members_user on public.server_members(user_id);
create index if not exists idx_notifications_recipient_read on public.notifications(recipient_id, is_read);

-- RLS
alter table public.servers enable row level security;
alter table public.server_members enable row level security;
alter table public.channels enable row level security;
alter table public.invitations enable row level security;
alter table public.message_reactions enable row level security;
alter table public.notifications enable row level security;
alter table public.blocked_users enable row level security;

create policy "Anyone can view servers" on public.servers for select using (true);
create policy "Auth users can create servers" on public.servers for insert with check (auth.uid() = owner_id);
create policy "Owners can update servers" on public.servers for update using (auth.uid() = owner_id);
create policy "Owners can delete servers" on public.servers for delete using (auth.uid() = owner_id);

create policy "Anyone can view server members" on public.server_members for select using (true);
create policy "Auth users can join servers" on public.server_members for insert with check (auth.uid() = user_id);
create policy "Members can leave or owners kick" on public.server_members for delete using (auth.uid() = user_id);

create policy "Anyone can view channels" on public.channels for select using (true);
create policy "Auth users can manage channels" on public.channels for all using (auth.role() = 'authenticated');

create policy "Anyone can view invitations" on public.invitations for select using (true);
create policy "Auth users can create invitations" on public.invitations for insert with check (auth.uid() = created_by);
create policy "Auth users can update invitation uses" on public.invitations for update using (auth.role() = 'authenticated');

create policy "Anyone can view reactions" on public.message_reactions for select using (true);
create policy "Auth users can react" on public.message_reactions for insert with check (auth.uid() = user_id);
create policy "Users can remove own reactions" on public.message_reactions for delete using (auth.uid() = user_id);

create policy "Users view own notifications" on public.notifications for select using (auth.uid() = recipient_id);
create policy "Auth users can create notifications" on public.notifications for insert with check (auth.role() = 'authenticated');
create policy "Users update own notifications" on public.notifications for update using (auth.uid() = recipient_id);

create policy "Users manage own blocks" on public.blocked_users for all using (auth.uid() = blocker_id);

-- Grants
grant select, insert, update, delete on public.servers to anon, authenticated;
grant select, insert, update, delete on public.server_members to anon, authenticated;
grant select, insert, update, delete on public.channels to anon, authenticated;
grant select, insert, update, delete on public.invitations to anon, authenticated;
grant select, insert, update, delete on public.message_reactions to anon, authenticated;
grant select, insert, update, delete on public.notifications to anon, authenticated;
grant select, insert, update, delete on public.blocked_users to anon, authenticated;
