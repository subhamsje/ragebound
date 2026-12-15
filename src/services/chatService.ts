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
    .limit(500);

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

export async function deleteMessage(messageId: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase
    .from('chat_messages')
    .delete()
    .eq('id', messageId);
  return !error;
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

export interface FriendRequest {
  id: string;
  sender_id: string;
  sender_username: string;
  receiver_id: string;
  receiver_username: string;
  status: 'pending' | 'accepted' | 'declined';
}

export async function sendFriendRequest(
  senderId: string,
  senderUsername: string,
  receiverId: string,
  receiverUsername: string
): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from('friend_requests').insert({
    sender_id: senderId,
    sender_username: senderUsername,
    receiver_id: receiverId,
    receiver_username: receiverUsername,
    status: 'pending',
  });
  return !error;
}

export async function fetchFriendRequests(userId: string): Promise<{
  incoming: FriendRequest[];
  friends: FriendEntry[];
}> {
  if (!supabase) return { incoming: [], friends: [] };
  const { data, error } = await supabase
    .from('friend_requests')
    .select('*')
    .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`);

  if (error || !data) return { incoming: [], friends: [] };
  const rows = data as FriendRequest[];

  const incoming = rows.filter(
    (r) => r.receiver_id === userId && r.status === 'pending'
  );

  const friendsMap = new Map<string, FriendEntry>();
  for (const r of rows) {
    if (r.status !== 'accepted') continue;
    if (r.sender_id === userId) {
      friendsMap.set(r.receiver_id, {
        friend_id: r.receiver_id,
        friend_username: r.receiver_username,
      });
    } else {
      friendsMap.set(r.sender_id, {
        friend_id: r.sender_id,
        friend_username: r.sender_username,
      });
    }
  }

  return { incoming, friends: Array.from(friendsMap.values()) };
}

export async function respondToFriendRequest(
  requestId: string,
  status: 'accepted' | 'declined'
): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase
    .from('friend_requests')
    .update({ status })
    .eq('id', requestId);
  return !error;
}

export async function fetchReactionsForMessages(
  messageIds: string[]
): Promise<Record<string, Record<string, number>>> {
  if (!supabase || messageIds.length === 0) return {};
  const { data } = await supabase
    .from('message_reactions')
    .select('message_id, emoji')
    .in('message_id', messageIds);

  const map: Record<string, Record<string, number>> = {};
  for (const row of data ?? []) {
    if (!map[row.message_id]) map[row.message_id] = {};
    map[row.message_id][row.emoji] = (map[row.message_id][row.emoji] ?? 0) + 1;
  }
  return map;
}

export async function toggleMessageReaction(
  messageId: string,
  userId: string,
  emoji: string
): Promise<void> {
  if (!supabase) return;
  const { data: existing } = await supabase
    .from('message_reactions')
    .select('id')
    .eq('message_id', messageId)
    .eq('user_id', userId)
    .eq('emoji', emoji)
    .maybeSingle();

  if (existing) {
    await supabase.from('message_reactions').delete().eq('id', existing.id);
  } else {
    await supabase
      .from('message_reactions')
      .insert({ message_id: messageId, user_id: userId, emoji });
  }
}

export interface NotificationRecord {
  id: string;
  recipient_id: string;
  type: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export async function fetchNotifications(userId: string): Promise<NotificationRecord[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('notifications')
    .select('*')
    .eq('recipient_id', userId)
    .order('created_at', { ascending: false })
    .limit(30);
  return (data as NotificationRecord[]) ?? [];
}

export async function createNotification(
  recipientId: string,
  type: string,
  title: string,
  body = ''
): Promise<void> {
  if (!supabase) return;
  await supabase.from('notifications').insert({
    recipient_id: recipientId,
    type,
    title,
    body,
  });
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('recipient_id', userId)
    .eq('is_read', false);
}

export async function fetchBlockedUserIds(blockerId: string): Promise<string[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('blocked_users')
    .select('blocked_id')
    .eq('blocker_id', blockerId);
  return (data ?? []).map((r) => r.blocked_id as string);
}

export async function blockUser(blockerId: string, blockedId: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase
    .from('blocked_users')
    .upsert({ blocker_id: blockerId, blocked_id: blockedId }, { onConflict: 'blocker_id,blocked_id' });
  return !error;
}

export async function unblockUser(blockerId: string, blockedId: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase
    .from('blocked_users')
    .delete()
    .eq('blocker_id', blockerId)
    .eq('blocked_id', blockedId);
  return !error;
}
