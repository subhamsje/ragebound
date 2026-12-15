import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Gamepad2,
  Hash,
  ImagePlus,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Send,
  Settings,
  Smile,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import {
  blockUser,
  createNotification,
  fetchBlockedUserIds,
  fetchFriendRequests,
  fetchMessages,
  fetchNotifications,
  fetchReactionsForMessages,
  findUserByUsername,
  getDmChannelId,
  markAllNotificationsRead,
  respondToFriendRequest,
  sendFriendRequest,
  sendMessage,
  subscribeToChannel,
  toggleMessageReaction,
  type ChatMessage,
  type FriendEntry,
  type FriendRequest,
  type NotificationRecord,
} from '../services/chatService';
import { supabase } from '../lib/supabase';
import { AccountModal } from './AccountModal';
import { MobileLandscapePrompt } from './MobileLandscapePrompt';
import { loadUserProfile, ProfileModal, type UserProfile } from './ProfileModal';
import {
  createChannel,
  createInvite,
  createServer,
  fetchServerChannels,
  fetchServerMembers,
  fetchUserServers,
  joinServerByInvite,
  type ChannelRecord,
  type ServerMemberRecord,
  type ServerRecord,
} from '../services/serverService';

interface DiscordShellProps {
  children: React.ReactNode;
}

const PUBLIC_CHANNELS = [
  { id: 'general', name: 'general', desc: 'Hangout & chat with everyone' },
  { id: 'level-tips', name: 'level-tips', desc: 'Share strategies for tough levels' },
  { id: 'rage-quit', name: 'rage-quit', desc: 'Vent about your worst deaths' },
];

export const DiscordShell: React.FC<DiscordShellProps> = ({ children }) => {
  const cloudUser = useGameStore((s) => s.cloudUser);
  const unlockedLevel = useGameStore((s) => s.unlockedLevel);

  const [activeView, setActiveView] = useState<'dms' | 'server' | 'game'>('dms');
  const [activeChannel, setActiveChannel] = useState<string>('general');
  const [activeDm, setActiveDm] = useState<FriendEntry | null>(null);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequest[]>([]);
  const [friendInput, setFriendInput] = useState('');
  const [friendError, setFriendError] = useState<string | null>(null);
  const [friendInfo, setFriendInfo] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [showAuth, setShowAuth] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showServerModal, setShowServerModal] = useState(false);
  const [customServers, setCustomServers] = useState<ServerRecord[]>([]);
  const [activeCustomServer, setActiveCustomServer] = useState<ServerRecord | null>(null);
  const [customChannels, setCustomChannels] = useState<ChannelRecord[]>([]);
  const [serverMembers, setServerMembers] = useState<ServerMemberRecord[]>([]);
  const [serverNameInput, setServerNameInput] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [generatedInvite, setGeneratedInvite] = useState<string | null>(null);
  const [newChannelName, setNewChannelName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [reactions, setReactions] = useState<Record<string, Record<string, number>>>({});
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [blockedIds, setBlockedIds] = useState<string[]>([]);
  const [profile, setProfile] = useState<UserProfile>(() =>
    loadUserProfile(cloudUser?.username ?? 'Guest')
  );
  const [showStickers, setShowStickers] = useState(false);
  const [showGifs, setShowGifs] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [hiddenDmIds, setHiddenDmIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('ragebound_deleted_for_me');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const STICKERS = ['☕', '⚡', '🔥', '💀', '😈', '🚀', '💯', '🎉'];
  const GIFS = [
    'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif',
    'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif',
    'https://media.giphy.com/media/ICOgUNjpvO0PC/giphy.gif',
    'https://media.giphy.com/media/26ufdipQqU2lhNA4g/giphy.gif',
  ];

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const currentChannelId =
    activeView === 'dms' && activeDm && cloudUser
      ? getDmChannelId(cloudUser.id, activeDm.friend_id)
      : activeChannel;

  useEffect(() => {
    if (activeView === 'game') return;
    if (activeView === 'dms' && !activeDm) {
      setMessages([]);
      return;
    }
    let active = true;
    const cacheKey = `ragebound_chat_${currentChannelId}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) setMessages(JSON.parse(cached) as ChatMessage[]);
    } catch {
      // ignore
    }

    fetchMessages(currentChannelId).then((msgs) => {
      if (active && msgs.length > 0) {
        setMessages(msgs);
        localStorage.setItem(cacheKey, JSON.stringify(msgs));
        fetchReactionsForMessages(msgs.map((m) => m.id)).then((r) => {
          if (active) setReactions(r);
        });
      }
    });
    const unsub = subscribeToChannel(currentChannelId, (newMsg) => {
      setMessages((prev) => {
        const next = prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg];
        localStorage.setItem(cacheKey, JSON.stringify(next));
        return next;
      });
    });

    const typingCh = supabase
      ?.channel(`typing:${currentChannelId}`)
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (payload?.username && payload.username !== cloudUser?.username) {
          setTypingUser(payload.username as string);
          setTimeout(() => setTypingUser(null), 2200);
        }
      })
      .subscribe();

    return () => {
      active = false;
      unsub();
      if (typingCh) supabase?.removeChannel(typingCh);
    };
  }, [currentChannelId, activeView, activeDm, cloudUser?.username]);

  useEffect(() => {
    if (!cloudUser) {
      setFriends([]);
      setIncomingRequests([]);
      return;
    }
    const loadFriends = () =>
      fetchFriendRequests(cloudUser.id).then(({ incoming, friends: list }) => {
        setIncomingRequests(incoming);
        setFriends(list);
      });

    loadFriends();
    fetchUserServers(cloudUser.id).then(setCustomServers);
    fetchNotifications(cloudUser.id).then(setNotifications);
    fetchBlockedUserIds(cloudUser.id).then(setBlockedIds);

    if (!supabase) return;
    const ch = supabase
      .channel(`friends:${cloudUser.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friend_requests' },
        () => {
          loadFriends();
        }
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(ch);
    };
  }, [cloudUser]);

  useEffect(() => {
    if (!activeCustomServer) {
      setCustomChannels([]);
      setServerMembers([]);
      return;
    }
    fetchServerChannels(activeCustomServer.id).then((chs) => {
      setCustomChannels(chs);
      if (chs.length > 0) {
        setActiveChannel(chs[0].id);
      }
    });
    fetchServerMembers(activeCustomServer.id).then(setServerMembers);
  }, [activeCustomServer]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendQuickContent = async (content: string) => {
    if (!cloudUser) {
      setShowAuth(true);
      return;
    }
    const tempId = `temp-${Date.now()}`;
    const optimistic: ChatMessage = {
      id: tempId,
      channel_id: currentChannelId,
      sender_id: cloudUser.id,
      sender_username: cloudUser.username,
      content,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => {
      const next = [...prev, optimistic];
      localStorage.setItem(`ragebound_chat_${currentChannelId}`, JSON.stringify(next));
      return next;
    });
    const sent = await sendMessage(currentChannelId, cloudUser.id, cloudUser.username, content);
    if (sent) {
      setMessages((prev) => {
        const next = prev.map((m) => (m.id === tempId ? sent : m));
        localStorage.setItem(`ragebound_chat_${currentChannelId}`, JSON.stringify(next));
        return next;
      });
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 540;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        sendQuickContent(dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const isImageContent = (text: string) =>
    text.startsWith('data:image/') ||
    /^https?:\/\/\S+\.(gif|png|jpe?g|webp)(\?\S*)?$/i.test(text.trim());

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    if (!cloudUser) {
      setShowAuth(true);
      return;
    }
    const rawText = draft.trim();
    const text = replyTo ? `> @${replyTo.sender_username}: ${replyTo.content.slice(0, 60)}\n${rawText}` : rawText;
    setDraft('');
    setReplyTo(null);
    const tempId = `temp-${Date.now()}`;
    const optimistic: ChatMessage = {
      id: tempId,
      channel_id: currentChannelId,
      sender_id: cloudUser.id,
      sender_username: cloudUser.username,
      content: text,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => {
      const next = [...prev, optimistic];
      localStorage.setItem(`ragebound_chat_${currentChannelId}`, JSON.stringify(next));
      return next;
    });

    const sent = await sendMessage(currentChannelId, cloudUser.id, cloudUser.username, text);
    if (sent) {
      setMessages((prev) => {
        const next = prev.map((m) => (m.id === tempId ? sent : m));
        localStorage.setItem(`ragebound_chat_${currentChannelId}`, JSON.stringify(next));
        return next;
      });
    }
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    setFriendError(null);
    setFriendInfo(null);
    if (!friendInput.trim()) return;
    if (!cloudUser) {
      setShowAuth(true);
      return;
    }
    const found = await findUserByUsername(friendInput);
    if (!found) {
      setFriendError('User not found.');
      return;
    }
    if (found.friend_id === cloudUser.id) {
      setFriendError("That's you!");
      return;
    }
    const ok = await sendFriendRequest(
      cloudUser.id,
      cloudUser.username,
      found.friend_id,
      found.friend_username
    );
    if (ok) {
      setFriendInfo(`Friend request sent to ${found.friend_username}!`);
      setFriendInput('');
      createNotification(
        found.friend_id,
        'friend_request',
        `Friend request from ${cloudUser.username}`
      );
    } else {
      setFriendError('Could not send request.');
    }
  };

  const handleRespondRequest = async (req: FriendRequest, accept: boolean) => {
    await respondToFriendRequest(req.id, accept ? 'accepted' : 'declined');
    setIncomingRequests((prev) => prev.filter((r) => r.id !== req.id));
    if (accept) {
      setFriends((prev) =>
        prev.some((f) => f.friend_id === req.sender_id)
          ? prev
          : [...prev, { friend_id: req.sender_id, friend_username: req.sender_username }]
      );
      if (cloudUser) {
        createNotification(
          req.sender_id,
          'friend_accept',
          `${cloudUser.username} accepted your friend request!`
        );
      }
    }
  };

  return (
    <div className="discord-layout">
      {/* Left Server Rail */}
      <nav className="server-rail" aria-label="Servers">
        <button
          type="button"
          className={`rail-btn ${activeView === 'dms' ? 'active' : ''}`}
          onClick={() => setActiveView('dms')}
          title="Direct Messages (Friends Only)"
        >
          <Users size={22} />
        </button>

        <div className="rail-divider" />

        <button
          type="button"
          className={`rail-btn ${activeView === 'server' && !activeCustomServer ? 'active' : ''}`}
          onClick={() => {
            setActiveDm(null);
            setActiveCustomServer(null);
            setActiveChannel('general');
            setActiveView('server');
          }}
          title="DC Public Server"
        >
          <MessageSquare size={22} />
        </button>

        {customServers.map((srv) => (
          <button
            key={srv.id}
            type="button"
            className={`rail-btn ${
              activeView === 'server' && activeCustomServer?.id === srv.id ? 'active' : ''
            }`}
            onClick={() => {
              setActiveDm(null);
              setActiveCustomServer(srv);
              setActiveView('server');
            }}
            title={srv.name}
            style={{ fontWeight: 800, fontSize: 15 }}
          >
            {srv.name[0]?.toUpperCase() ?? 'S'}
          </button>
        ))}

        <button
          type="button"
          className="rail-btn"
          onClick={() => {
            if (!cloudUser) {
              setShowAuth(true);
              return;
            }
            setGeneratedInvite(null);
            setShowServerModal(true);
          }}
          title="Create or Join Server"
        >
          <Plus size={22} />
        </button>

        <button
          type="button"
          className={`rail-btn rail-game ${activeView === 'game' ? 'active' : ''}`}
          onClick={() => setActiveView('game')}
          title="Play RAGEBOUND"
        >
          <Gamepad2 size={24} />
        </button>
      </nav>

      {/* Channels & Friends Sidebar */}
      <aside className={`channel-sidebar ${mobileSidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <span>DIGITAL CAFFEINE · DC</span>
          <button
            type="button"
            className="icon-btn mobile-only-btn"
            onClick={() => setMobileSidebarOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <div className="sidebar-scroll">
          {activeView === 'dms' ? (
            <>
              <button
                type="button"
                className={`channel-item ${!activeDm ? 'active' : ''}`}
                onClick={() => {
                  setActiveDm(null);
                  setMobileSidebarOpen(false);
                }}
              >
                <Users size={16} />
                <span>Friends</span>
              </button>

              <div className="sidebar-section-label" style={{ marginTop: 14 }}>
                DIRECT MESSAGES
              </div>
              {friends.length === 0 ? (
                <div className="empty-friends">No friends added yet.</div>
              ) : (
                friends.map((f) => (
                  <button
                    key={f.friend_id}
                    type="button"
                    className={`channel-item ${
                      activeDm?.friend_id === f.friend_id ? 'active' : ''
                    }`}
                    onClick={() => {
                      setActiveDm(f);
                      setMobileSidebarOpen(false);
                    }}
                  >
                    <Users size={15} />
                    <span>{f.friend_username}</span>
                  </button>
                ))
              )}
            </>
          ) : activeCustomServer ? (
            <>
              <div className="sidebar-section-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{activeCustomServer.name.toUpperCase()}</span>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 22, height: 22 }}
                  title="Create Invite"
                  onClick={async () => {
                    if (!cloudUser) return;
                    const code = await createInvite(activeCustomServer.id, cloudUser.id);
                    if (code) setGeneratedInvite(code);
                  }}
                >
                  <UserPlus size={12} />
                </button>
              </div>
              {generatedInvite && (
                <div style={{ fontSize: 11, color: 'var(--success)', padding: '2px 8px' }}>
                  Invite: <strong>{generatedInvite}</strong>
                </div>
              )}
              {customChannels.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  className={`channel-item ${activeChannel === ch.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveChannel(ch.id);
                    setMobileSidebarOpen(false);
                  }}
                >
                  <Hash size={16} />
                  <span>{ch.name}</span>
                </button>
              ))}
              {cloudUser?.id === activeCustomServer.owner_id && (
                <form
                  className="add-friend-form"
                  style={{ marginTop: 8 }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newChannelName.trim()) return;
                    const ch = await createChannel(activeCustomServer.id, newChannelName);
                    if (ch) {
                      setCustomChannels((prev) => [...prev, ch]);
                      setActiveChannel(ch.id);
                      setNewChannelName('');
                    }
                  }}
                >
                  <input
                    type="text"
                    placeholder="+ New channel..."
                    value={newChannelName}
                    onChange={(e) => setNewChannelName(e.target.value)}
                    className="friend-input"
                  />
                </form>
              )}
            </>
          ) : (
            <>
              <div className="sidebar-section-label">PUBLIC SERVER CHANNELS</div>
              {PUBLIC_CHANNELS.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  className={`channel-item ${
                    activeView === 'server' && activeChannel === ch.id ? 'active' : ''
                  }`}
                  onClick={() => {
                    setActiveDm(null);
                    setActiveChannel(ch.id);
                    setActiveView('server');
                    setMobileSidebarOpen(false);
                  }}
                >
                  <Hash size={16} />
                  <span>{ch.name}</span>
                </button>
              ))}
            </>
          )}
        </div>

        {/* Play Game CTA + User Bar */}
        <div className="sidebar-footer">
          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%', padding: '10px 12px', fontSize: 13 }}
            onClick={() => {
              setActiveView('game');
              setMobileSidebarOpen(false);
            }}
          >
            <Gamepad2 size={16} />
            <span>Play RAGEBOUND</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="user-bar"
              onClick={() => {
                setMobileSidebarOpen(false);
                setShowAuth(true);
              }}
            >
              <div
                className="user-avatar"
                style={{ background: profile.avatarColor }}
              >
                {(profile.displayName?.[0] ?? cloudUser?.username?.[0] ?? '?').toUpperCase()}
              </div>
              <div className="user-meta">
                <strong>
                  {cloudUser
                    ? profile.displayName && profile.displayName !== 'Guest'
                      ? profile.displayName
                      : cloudUser.username
                    : 'Guest (Sign In)'}
                </strong>
                <span>{profile.status || `Level ${unlockedLevel}/120`}</span>
              </div>
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setMobileSidebarOpen(false);
                setShowProfile(true);
              }}
              title="Customize Profile"
              aria-label="Customize Profile"
            >
              <Settings size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="discord-main">
        {activeView === 'game' ? (
          <div className="embedded-game-wrap">
            <MobileLandscapePrompt />
            {children}
          </div>
        ) : activeView === 'dms' && !activeDm ? (
          <div className="chat-container">
            <header className="chat-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  className="icon-btn mobile-only-btn"
                  onClick={() => setMobileSidebarOpen(true)}
                >
                  <Menu size={18} />
                </button>
                <Users size={18} />
                <strong>Friends</strong>
              </div>
              <button
                type="button"
                className="btn-primary"
                style={{ padding: '7px 12px', fontSize: 13 }}
                onClick={() => setActiveView('game')}
              >
                <Gamepad2 size={15} />
                <span>Play Game</span>
              </button>
            </header>

            <div className="chat-messages">
              <div style={{ maxWidth: 520, width: '100%', margin: '12px auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
                <h3 style={{ fontSize: 15, color: 'var(--text)' }}>Add Friend</h3>
                <form onSubmit={handleAddFriend} style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    placeholder="Enter a username to add..."
                    value={friendInput}
                    onChange={(e) => setFriendInput(e.target.value)}
                    className="chat-input"
                  />
                  <button type="submit" className="btn-primary" style={{ padding: '0 16px' }}>
                    <UserPlus size={16} />
                    <span>Add</span>
                  </button>
                </form>
                {friendError && <div className="friend-error">{friendError}</div>}
                {friendInfo && (
                  <div style={{ fontSize: 12, color: 'var(--success)' }}>{friendInfo}</div>
                )}

                {incomingRequests.length > 0 && (
                  <>
                    <h3 style={{ fontSize: 13, color: 'var(--accent)', marginTop: 8 }}>
                      PENDING REQUESTS — {incomingRequests.length}
                    </h3>
                    {incomingRequests.map((req) => (
                      <div
                        key={req.id}
                        className="channel-item"
                        style={{
                          background: '#131826',
                          padding: '10px 14px',
                          justifyContent: 'space-between',
                        }}
                      >
                        <strong style={{ color: 'var(--text)' }}>{req.sender_username}</strong>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn-primary"
                            style={{ padding: '5px 10px', fontSize: 12 }}
                            onClick={() => handleRespondRequest(req, true)}
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '5px 10px', fontSize: 12 }}
                            onClick={() => handleRespondRequest(req, false)}
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </>
                )}

                <h3 style={{ fontSize: 13, color: 'var(--muted)', marginTop: 8 }}>
                  ALL FRIENDS — {friends.length}
                </h3>
                {friends.length === 0 ? (
                  <div className="chat-empty" style={{ margin: '24px 0' }}>
                    No friends added yet. Enter a username above to start a private DM!
                  </div>
                ) : (
                  friends.map((f) => (
                    <button
                      key={f.friend_id}
                      type="button"
                      className="channel-item"
                      style={{
                        background: '#131826',
                        padding: '12px 14px',
                        justifyContent: 'space-between',
                      }}
                      onClick={() => setActiveDm(f)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div className="msg-avatar" style={{ width: 32, height: 32, fontSize: 13 }}>
                          {f.friend_username[0]?.toUpperCase() ?? '?'}
                        </div>
                        <strong style={{ color: 'var(--text)' }}>{f.friend_username}</strong>
                      </div>
                      <MessageSquare size={16} />
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="chat-container">
            <header className="chat-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  className="icon-btn mobile-only-btn"
                  onClick={() => setMobileSidebarOpen(true)}
                >
                  <Menu size={18} />
                </button>
                {activeDm ? <Users size={18} /> : <Hash size={18} />}
                <strong>{activeDm ? activeDm.friend_username : activeChannel}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <Search size={14} style={{ position: 'absolute', left: 8, color: 'var(--muted)' }} />
                  <input
                    type="text"
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="friend-input"
                    style={{ paddingLeft: 26, width: 130 }}
                  />
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ position: 'relative' }}
                  title="Notifications"
                  onClick={() => setShowNotifs((v) => !v)}
                >
                  <Bell size={16} />
                  {notifications.some((n) => !n.is_read) && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 4,
                        right: 4,
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: 'var(--danger)',
                      }}
                    />
                  )}
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ padding: '7px 12px', fontSize: 13 }}
                  onClick={() => setActiveView('game')}
                >
                  <Gamepad2 size={15} />
                  <span>Play Game</span>
                </button>
              </div>
            </header>

            <div className="chat-messages">
              {messages.length === 0 ? (
                <div className="chat-empty">
                  Welcome to{' '}
                  <strong>{activeDm ? `@${activeDm.friend_username}` : `#${activeChannel}`}</strong>!
                  Say hello or challenge someone to beat Level {unlockedLevel}.
                </div>
              ) : (
                messages
                  .filter((m) => !blockedIds.includes(m.sender_id))
                  .filter((m) => !(activeView === 'dms' && hiddenDmIds.includes(m.id)))
                  .filter((m) =>
                    !searchQuery.trim()
                      ? true
                      : m.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        m.sender_username.toLowerCase().includes(searchQuery.toLowerCase())
                  )
                  .map((m) => (
                  <div key={m.id} className="chat-msg">
                    <div className="msg-avatar">
                      {m.sender_username[0]?.toUpperCase() ?? '?'}
                    </div>
                    <div className="msg-body">
                      <div className="msg-meta">
                        <strong>{m.sender_username}</strong>
                        <span>
                          {new Date(m.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {activeView === 'dms' && (
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 22, height: 22, marginLeft: 6 }}
                            title="Delete for me"
                            onClick={() => {
                              const next = [...hiddenDmIds, m.id];
                              setHiddenDmIds(next);
                              localStorage.setItem(
                                'ragebound_deleted_for_me',
                                JSON.stringify(next)
                              );
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 22, height: 22, marginLeft: 4, fontSize: 11 }}
                          title="Reply"
                          onClick={() => setReplyTo(m)}
                        >
                          ↩
                        </button>
                      </div>
                      {isImageContent(m.content) ? (
                        <img
                          src={m.content}
                          alt="Shared media"
                          className="chat-media-img"
                        />
                      ) : (
                        <p>{m.content}</p>
                      )}
                      <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                        {['👍', '🔥', '💀'].map((emoji) => {
                          const count = reactions[m.id]?.[emoji] ?? 0;
                          return (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => {
                                setReactions((prev) => ({
                                  ...prev,
                                  [m.id]: {
                                    ...(prev[m.id] ?? {}),
                                    [emoji]: count + 1,
                                  },
                                }));
                                if (cloudUser && !m.id.startsWith('temp-')) {
                                  toggleMessageReaction(m.id, cloudUser.id, emoji);
                                }
                              }}
                              style={{
                                fontSize: 11,
                                padding: '2px 6px',
                                borderRadius: 6,
                                background: count > 0 ? 'rgba(99,102,241,0.22)' : 'rgba(255,255,255,0.04)',
                                border: '1px solid rgba(255,255,255,0.06)',
                              }}
                            >
                              {emoji} {count > 0 ? count : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {typingUser && (
              <div style={{ fontSize: 12, color: 'var(--muted)', padding: '0 16px 4px' }}>
                <strong>{typingUser}</strong> is typing...
              </div>
            )}
            {replyTo && (
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--muted)',
                  padding: '6px 16px',
                  background: '#0b0f19',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>
                  Replying to <strong>@{replyTo.sender_username}</strong>
                </span>
                <button type="button" className="icon-btn" style={{ width: 20, height: 20 }} onClick={() => setReplyTo(null)}>
                  <X size={12} />
                </button>
              </div>
            )}
            <form onSubmit={handleSend} className="chat-input-bar" style={{ position: 'relative' }}>
              {showStickers && (
                <div className="sticker-picker">
                  {STICKERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="sticker-btn"
                      onClick={async () => {
                        setShowStickers(false);
                        if (!cloudUser) {
                          setShowAuth(true);
                          return;
                        }
                        const sent = await sendMessage(
                          currentChannelId,
                          cloudUser.id,
                          cloudUser.username,
                          s
                        );
                        if (sent) {
                          setMessages((prev) =>
                            prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]
                          );
                        }
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              {showGifs && (
                <div className="sticker-picker" style={{ flexWrap: 'wrap', maxWidth: 260 }}>
                  {GIFS.map((url) => (
                    <button
                      key={url}
                      type="button"
                      className="gif-btn"
                      onClick={() => {
                        setShowGifs(false);
                        sendQuickContent(url);
                      }}
                    >
                      <img src={url} alt="GIF" />
                    </button>
                  ))}
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleImageUpload}
              />
              <button
                type="button"
                className="chat-send-btn"
                style={{ background: '#171e2e' }}
                onClick={() => {
                  if (!cloudUser) {
                    setShowAuth(true);
                    return;
                  }
                  fileInputRef.current?.click();
                }}
                aria-label="Upload Image"
                title="Send Picture"
              >
                <ImagePlus size={18} />
              </button>
              <button
                type="button"
                className="chat-send-btn"
                style={{ background: '#171e2e', fontSize: 11, fontWeight: 800 }}
                onClick={() => {
                  setShowStickers(false);
                  setShowGifs((v) => !v);
                }}
                aria-label="GIFs"
                title="Send GIF"
              >
                GIF
              </button>
              <button
                type="button"
                className="chat-send-btn"
                style={{ background: '#171e2e' }}
                onClick={() => {
                  setShowGifs(false);
                  setShowStickers((v) => !v);
                }}
                aria-label="Stickers"
                title="Stickers"
              >
                <Smile size={18} />
              </button>
              <input
                type="text"
                placeholder={
                  cloudUser
                    ? `Message ${activeDm ? `@${activeDm.friend_username}` : `#${activeChannel}`}`
                    : 'Sign in to chat...'
                }
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (cloudUser && supabase) {
                    supabase.channel(`typing:${currentChannelId}`).send({
                      type: 'broadcast',
                      event: 'typing',
                      payload: { username: cloudUser.username },
                    });
                  }
                }}
                className="chat-input"
              />
              <button type="submit" className="chat-send-btn" aria-label="Send">
                <Send size={18} />
              </button>
            </form>
          </div>
        )}
        {activeView === 'dms' && activeDm && (
          <aside className="dm-profile-panel">
            <div style={{ height: 64, background: '#312e81' }} />
            <div style={{ padding: '0 16px 16px' }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: '50%',
                  background: '#6366f1',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: 22,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '4px solid #060911',
                  marginTop: -28,
                }}
              >
                {activeDm.friend_username[0]?.toUpperCase() ?? '?'}
              </div>
              <h3 style={{ marginTop: 8, fontSize: 17 }}>{activeDm.friend_username}</h3>
              <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                Direct Message • Digital Caffeine
              </p>
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%', marginTop: 14, padding: '8px 12px', fontSize: 13 }}
                onClick={() => setActiveView('game')}
              >
                <Gamepad2 size={15} />
                <span>Challenge in RAGEBOUND</span>
              </button>
              {cloudUser && (
                <button
                  type="button"
                  className="btn-danger"
                  style={{ width: '100%', marginTop: 8, padding: '8px 12px', fontSize: 13 }}
                  onClick={async () => {
                    await blockUser(cloudUser.id, activeDm.friend_id);
                    setBlockedIds((prev) => [...prev, activeDm.friend_id]);
                    setActiveDm(null);
                  }}
                >
                  <span>Block User</span>
                </button>
              )}
            </div>
          </aside>
        )}
        {activeView === 'server' && activeCustomServer && (
          <aside className="dm-profile-panel" style={{ padding: 14 }}>
            <div className="sidebar-section-label">
              MEMBERS — {serverMembers.length}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
              {serverMembers.map((m) => (
                <div key={m.user_id} className="channel-item" style={{ padding: '6px 8px' }}>
                  <div className="msg-avatar" style={{ width: 28, height: 28, fontSize: 12 }}>
                    {m.username[0]?.toUpperCase() ?? '?'}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                    <strong style={{ fontSize: 13, color: 'var(--text)' }}>{m.username}</strong>
                    <span style={{ fontSize: 10, color: 'var(--accent)' }}>{m.role.toUpperCase()}</span>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>

      {showAuth && <AccountModal onClose={() => setShowAuth(false)} />}
      {showProfile && (
        <ProfileModal
          username={cloudUser?.username ?? 'Guest'}
          onClose={() => setShowProfile(false)}
          onSave={(p) => setProfile(p)}
        />
      )}
      {showNotifs && (
        <div className="overlay-backdrop" role="dialog" aria-modal="true">
          <div className="overlay-card" style={{ textAlign: 'left' }}>
            <div className="screen-header">
              <h2>Notifications</h2>
              <button type="button" className="icon-btn" onClick={() => setShowNotifs(false)}>
                <X size={18} />
              </button>
            </div>
            {notifications.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>No notifications yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: n.is_read ? '#0b101d' : 'rgba(99,102,241,0.14)',
                      fontSize: 13,
                    }}
                  >
                    <strong>{n.title}</strong>
                  </div>
                ))}
              </div>
            )}
            {cloudUser && notifications.some((n) => !n.is_read) && (
              <button
                type="button"
                className="btn-secondary"
                onClick={async () => {
                  await markAllNotificationsRead(cloudUser.id);
                  setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
                }}
              >
                Mark All Read
              </button>
            )}
          </div>
        </div>
      )}
      {showServerModal && cloudUser && (
        <div className="overlay-backdrop" role="dialog" aria-modal="true">
          <div className="overlay-card" style={{ textAlign: 'left' }}>
            <div className="screen-header">
              <h2>Create or Join Server</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowServerModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
              onSubmit={async (e) => {
                e.preventDefault();
                const srv = await createServer(
                  serverNameInput,
                  cloudUser.id,
                  cloudUser.username
                );
                if (srv) {
                  setCustomServers((prev) => [...prev, srv]);
                  setActiveCustomServer(srv);
                  setActiveView('server');
                  setServerNameInput('');
                  setShowServerModal(false);
                }
              }}
            >
              <input
                type="text"
                placeholder="New server name..."
                value={serverNameInput}
                onChange={(e) => setServerNameInput(e.target.value)}
                className="auth-input"
              />
              <button type="submit" className="btn-primary">
                Create Server
              </button>
            </form>
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
              <form
                style={{ display: 'flex', gap: 8 }}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const srv = await joinServerByInvite(
                    inviteCodeInput,
                    cloudUser.id,
                    cloudUser.username
                  );
                  if (srv) {
                    setCustomServers((prev) =>
                      prev.some((s) => s.id === srv.id) ? prev : [...prev, srv]
                    );
                    setActiveCustomServer(srv);
                    setActiveView('server');
                    setInviteCodeInput('');
                    setShowServerModal(false);
                  }
                }}
              >
                <input
                  type="text"
                  placeholder="Invite code (e.g. DC-XXXXXX)"
                  value={inviteCodeInput}
                  onChange={(e) => setInviteCodeInput(e.target.value)}
                  className="auth-input"
                />
                <button type="submit" className="btn-secondary">
                  Join
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
