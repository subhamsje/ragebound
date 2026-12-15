import React, { useState } from 'react';
import { Palette, X } from 'lucide-react';

export interface UserProfile {
  displayName: string;
  status: string;
  bio: string;
  bannerColor: string;
  avatarColor: string;
}

const PROFILE_KEY = 'ragebound_profile_v1';

export function loadUserProfile(fallbackName: string): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) return JSON.parse(raw) as UserProfile;
  } catch {
    // ignore
  }
  return {
    displayName: fallbackName,
    status: 'Playing RAGEBOUND',
    bio: 'Trust no platform.',
    bannerColor: '#312e81',
    avatarColor: '#ffa502',
  };
}

interface ProfileModalProps {
  username: string;
  onClose: () => void;
  onSave: (profile: UserProfile) => void;
}

const BANNER_PRESETS = ['#312e81', '#7f1d1d', '#064e3b', '#78350f', '#4c1d95', '#0f172a'];
const AVATAR_PRESETS = ['#ffa502', '#6366f1', '#ec4899', '#10b981', '#ef4444', '#38bdf8'];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  username,
  onClose,
  onSave,
}) => {
  const [profile, setProfile] = useState<UserProfile>(() => loadUserProfile(username));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    onSave(profile);
    onClose();
  };

  return (
    <div className="overlay-backdrop" role="dialog" aria-modal="true">
      <div className="overlay-card" style={{ maxWidth: 440, textAlign: 'left' }}>
        <div className="screen-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Palette size={20} />
            <span>Customize Profile</span>
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {/* Live Discord-style Preview */}
        <div
          style={{
            borderRadius: 12,
            overflow: 'hidden',
            border: '1px solid var(--border)',
            background: '#07090f',
          }}
        >
          <div style={{ height: 56, background: profile.bannerColor }} />
          <div style={{ padding: '0 14px 14px', position: 'relative' }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                background: profile.avatarColor,
                color: '#111218',
                fontWeight: 900,
                fontSize: 22,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '4px solid #07090f',
                marginTop: -26,
              }}
            >
              {(profile.displayName[0] || username[0] || '?').toUpperCase()}
            </div>
            <div style={{ marginTop: 6 }}>
              <strong style={{ fontSize: 16 }}>{profile.displayName || username}</strong>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>{profile.status}</div>
              <p style={{ fontSize: 12, color: '#cbd5e1', marginTop: 6 }}>{profile.bio}</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input
            type="text"
            placeholder="Display Name"
            value={profile.displayName}
            onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
            className="auth-input"
          />
          <input
            type="text"
            placeholder="Status (e.g. Grinding Level 42)"
            value={profile.status}
            onChange={(e) => setProfile({ ...profile, status: e.target.value })}
            className="auth-input"
          />
          <textarea
            placeholder="Bio"
            rows={2}
            value={profile.bio}
            onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
            className="auth-input"
            style={{ resize: 'none' }}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Banner</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {BANNER_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setProfile({ ...profile, bannerColor: c })}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    background: c,
                    border: profile.bannerColor === c ? '2px solid #fff' : 'none',
                  }}
                />
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Avatar</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {AVATAR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setProfile({ ...profile, avatarColor: c })}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    background: c,
                    border: profile.avatarColor === c ? '2px solid #fff' : 'none',
                  }}
                />
              ))}
            </div>
          </div>

          <button type="submit" className="btn-primary" style={{ marginTop: 4 }}>
            <span>Save Profile</span>
          </button>
        </form>
      </div>
    </div>
  );
};
