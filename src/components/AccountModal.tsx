import React, { useState } from 'react';
import { LogOut, User, X } from 'lucide-react';
import { isCloudConfigured } from '../lib/supabase';
import {
  fetchCloudProgress,
  saveCloudProgress,
  signInWithUsername,
  signOutCloud,
  signUpWithUsername,
} from '../services/cloudSave';
import { useGameStore } from '../store/gameStore';

interface AccountModalProps {
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({ onClose }) => {
  const cloudUser = useGameStore((s) => s.cloudUser);
  const unlockedLevel = useGameStore((s) => s.unlockedLevel);
  const completedLevels = useGameStore((s) => s.completedLevels);
  const totalDeaths = useGameStore((s) => s.totalDeaths);
  const bestDeaths = useGameStore((s) => s.bestDeaths);
  const setCloudUser = useGameStore((s) => s.setCloudUser);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user =
        mode === 'register'
          ? await signUpWithUsername(username, password)
          : await signInWithUsername(username, password);

      if (!user) throw new Error('Authentication failed.');
      const uname = (user.user_metadata?.username as string) || username.trim();

      if (mode === 'register') {
        await saveCloudProgress(user.id, uname, {
          unlockedLevel,
          completedLevels,
          totalDeaths,
          bestDeaths,
        });
        setCloudUser({ id: user.id, username: uname });
      } else {
        const progress = await fetchCloudProgress(user.id);
        setCloudUser({ id: user.id, username: uname }, progress);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutCloud();
    setCloudUser(null);
    onClose();
  };

  return (
    <div className="overlay-backdrop" role="dialog" aria-modal="true">
      <div className="overlay-card" style={{ textAlign: 'left' }}>
        <div className="screen-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <User size={20} />
            <span>Cloud Save</span>
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {!isCloudConfigured ? (
          <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>
            Cloud Save is ready! Add <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> to your <code>.env</code> and run{' '}
            <code>supabase/schema.sql</code> in Supabase to enable username &amp; password
            sync.
          </p>
        ) : cloudUser ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ fontSize: 14, color: 'var(--muted)' }}>
              Signed in as <strong style={{ color: 'var(--text)' }}>{cloudUser.username}</strong>.
              Your progress syncs automatically after each level.
            </p>
            <button type="button" className="btn-danger" onClick={handleSignOut}>
              <LogOut size={18} />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input
              type="text"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              minLength={3}
              className="auth-input"
            />
            <input
              type="password"
              placeholder="Password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="auth-input"
            />
            {error && (
              <p style={{ fontSize: 12, color: 'var(--danger)' }}>{error}</p>
            )}
            <button type="submit" className="btn-primary" disabled={loading}>
              <span>{loading ? 'Please wait...' : mode === 'login' ? 'Sign In & Restore' : 'Create Account'}</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
            >
              <span>
                {mode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign In'}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
