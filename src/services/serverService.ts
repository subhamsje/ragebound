import { supabase } from '../lib/supabase';

export interface ServerRecord {
  id: string;
  name: string;
  icon_color: string;
  owner_id: string;
}

export interface ChannelRecord {
  id: string;
  server_id: string;
  name: string;
  topic: string;
  position: number;
}

export interface ServerMemberRecord {
  server_id: string;
  user_id: string;
  username: string;
  role: 'owner' | 'admin' | 'member';
}

export async function createServer(
  name: string,
  ownerId: string,
  ownerUsername: string
): Promise<ServerRecord | null> {
  if (!supabase || !name.trim()) return null;
  const { data: srv, error } = await supabase
    .from('servers')
    .insert({ name: name.trim(), owner_id: ownerId })
    .select()
    .single();

  if (error || !srv) return null;

  await supabase.from('server_members').insert({
    server_id: srv.id,
    user_id: ownerId,
    username: ownerUsername,
    role: 'owner',
  });

  await supabase.from('channels').insert({
    server_id: srv.id,
    name: 'general',
    topic: `Welcome to ${name.trim()}!`,
    position: 0,
  });

  return srv as ServerRecord;
}

export async function fetchUserServers(userId: string): Promise<ServerRecord[]> {
  if (!supabase) return [];
  const { data: memberships } = await supabase
    .from('server_members')
    .select('server_id')
    .eq('user_id', userId);

  if (!memberships || memberships.length === 0) return [];
  const ids = memberships.map((m) => m.server_id);
  const { data: servers } = await supabase
    .from('servers')
    .select('*')
    .in('id', ids);

  return (servers as ServerRecord[]) ?? [];
}

export async function fetchServerChannels(serverId: string): Promise<ChannelRecord[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('channels')
    .select('*')
    .eq('server_id', serverId)
    .order('position', { ascending: true });

  return (data as ChannelRecord[]) ?? [];
}

export async function createChannel(
  serverId: string,
  name: string,
  topic = ''
): Promise<ChannelRecord | null> {
  if (!supabase || !name.trim()) return null;
  const cleanName = name.trim().toLowerCase().replace(/\s+/g, '-');
  const { data } = await supabase
    .from('channels')
    .insert({ server_id: serverId, name: cleanName, topic })
    .select()
    .single();

  return (data as ChannelRecord) ?? null;
}

export async function createInvite(serverId: string, userId: string): Promise<string | null> {
  if (!supabase) return null;
  const code = `DC-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  const { error } = await supabase.from('invitations').insert({
    code,
    server_id: serverId,
    created_by: userId,
  });
  return error ? null : code;
}

export async function joinServerByInvite(
  code: string,
  userId: string,
  username: string
): Promise<ServerRecord | null> {
  if (!supabase || !code.trim()) return null;
  const { data: invite } = await supabase
    .from('invitations')
    .select('*')
    .eq('code', code.trim().toUpperCase())
    .maybeSingle();

  if (!invite) return null;

  await supabase.from('server_members').upsert(
    {
      server_id: invite.server_id,
      user_id: userId,
      username,
      role: 'member',
    },
    { onConflict: 'server_id,user_id' }
  );

  await supabase
    .from('invitations')
    .update({ uses: (invite.uses ?? 0) + 1 })
    .eq('code', invite.code);

  const { data: srv } = await supabase
    .from('servers')
    .select('*')
    .eq('id', invite.server_id)
    .maybeSingle();

  return (srv as ServerRecord) ?? null;
}

export async function fetchServerMembers(serverId: string): Promise<ServerMemberRecord[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('server_members')
    .select('*')
    .eq('server_id', serverId);

  return (data as ServerMemberRecord[]) ?? [];
}
