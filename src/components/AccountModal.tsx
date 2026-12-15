import React, { useState } from 'react';
import { LogOut, Mail, User, X } from 'lucide-react';
import { isCloudConfigured } from '../lib/supabase';
import {
  fetchCloudProgress,
  saveCloudProgress,
  sendPasswordOtp,
  signInWithUsername,
  signOutCloud,
  signUpWithUsername,
  verifyOtpAndResetPassword,
} from '../services/cloudSave';
import { useGameStore } from '../store/gameStore';

interface AccountModalProps {
  onClose: () => void;
}

type AuthMode = 'login' | 'register' | 'forgot' | 'verify_otp';

export const AccountModal: React.FC<AccountModalProps> = ({ onClose }) => {
  const cloudUser = useGameStore((s) => s.cloudUser);
  const unlockedLevel = useGameStore((s) => s.unlockedLevel);
  const completedLevels = useGameStore((s) => s.completedLevels);
  const totalDeaths = useGameStore((s) => s.totalDeaths);
  const bestDeaths = useGameStore((s) => s.bestDeaths);
  const setCloudUser = useGameStore((s) => s.setCloudUser);

  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      if (mode === 'forgot') {
        await sendPasswordOtp(email);
        setInfo('OTP sent to your Gmail! Check your inbox.');
        setMode('verify_otp');
        setLoading(false);
        return;
      }

      if (mode === 'verify_otp') {
        const user = await verifyOtpAndResetPassword(email, otp, password);
        if (!user) throw new Error('OTP verification failed.');
        const uname = (user.user_metadata?.username as string) || email.split('@')[0];
        const progress = await fetchCloudProgress(user.id);
        setCloudUser({ id: user.id, username: uname }, progress);
        onClose();
        return;
      }

      const user =
        mode === 'register'
          ? await signUpWithUsername(username, password, email)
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
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {(mode === 'login' || mode === 'register') && (
              <input
                type="text"
                placeholder={mode === 'login' ? 'Username or Gmail' : 'Username'}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                className="auth-input"
              />
            )}

            {(mode === 'register' || mode === 'forgot' || mode === 'verify_otp') && (
              <input
                type="email"
                placeholder={
                  mode === 'register'
                    ? 'Link Gmail ID (for OTP recovery)'
                    : 'Your linked Gmail ID'
                }
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="auth-input"
              />
            )}

            {mode === 'verify_otp' && (
              <input
                type="text"
                placeholder="6-digit OTP from Gmail"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                required
                className="auth-input"
              />
            )}

            {(mode === 'login' || mode === 'register' || mode === 'verify_otp') && (
              <input
                type="password"
                placeholder={mode === 'verify_otp' ? 'New Password (min 6 chars)' : 'Password (min 6 chars)'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="auth-input"
              />
            )}

            {info && <p style={{ fontSize: 12, color: 'var(--success)' }}>{info}</p>}
            {error && <p style={{ fontSize: 12, color: 'var(--danger)' }}>{error}</p>}

            <button type="submit" className="btn-primary" disabled={loading}>
              {mode === 'forgot' && <Mail size={16} />}
              <span>
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In & Restore'
                    : mode === 'register'
                      ? 'Create Account'
                      : mode === 'forgot'
                        ? 'Send OTP to Gmail'
                        : 'Verify OTP & Reset Password'}
              </span>
            </button>

            {mode === 'login' && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setError(null);
                  setInfo(null);
                  setMode('forgot');
                }}
              >
                <span>Forgot Password? (Get OTP)</span>
              </button>
            )}

            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setError(null);
                setInfo(null);
                setMode(mode === 'register' ? 'login' : 'register');
              }}
            >
              <span>
                {mode === 'register'
                  ? 'Already have an account? Sign In'
                  : 'Need an account? Register'}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
