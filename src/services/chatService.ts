import { supabase } from '../lib/supabase';

export interface ChatMessage {
  id: string;
  channel_id: string;
  sender_id: string;
  sender_username: string;
  content: string;
  created_at: string;
}

export interface FriendEntry {
  friend_id: string;
  friend_username: string;
}

export function getDmChannelId(userA: string, userB: string): string {
  return [userA, userB].sort().join('__');
}

export async function fetchMessages(channelId: string): Promise<ChatMessage[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('channel_id', channelId)
    .order('created_at', { ascending: true })
    .limit(60);

  if (error || !data) return [];
  return data as ChatMessage[];
}

export async function sendMessage(
  channelId: string,
  senderId: string,
  senderUsername: string,
  content: string
): Promise<ChatMessage | null> {
  if (!supabase || !content.trim()) return null;
  const { data, error } = await supabase
    .from('chat_messages')
    .insert({
      channel_id: channelId,
      sender_id: senderId,
      sender_username: senderUsername,
      content: content.trim(),
    })
    .select()
    .single();

  if (error || !data) return null;
  return data as ChatMessage;
}

export function subscribeToChannel(
  channelId: string,
  onMessage: (msg: ChatMessage) => void
) {
  if (!supabase) return () => {};
  const channel = supabase
    .channel(`chat:${channelId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `channel_id=eq.${channelId}`,
      },
      (payload) => {
        onMessage(payload.new as ChatMessage);
      }
    )
    .subscribe();

  return () => {
    supabase?.removeChannel(channel);
  };
}

export async function findUserByUsername(
  username: string
): Promise<FriendEntry | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('player_progress')
    .select('user_id, username')
    .ilike('username', username.trim())
    .maybeSingle();

  if (error || !data) return null;
  return { friend_id: data.user_id, friend_username: data.username };
}
