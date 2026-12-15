import React, { useState } from 'react';
import { Grid, Play, Settings, Skull, User, Volume2, VolumeX } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { AccountModal } from './AccountModal';

export const MainMenu: React.FC = () => {
  const unlockedLevel = useGameStore((s) => s.unlockedLevel);
  const totalDeaths = useGameStore((s) => s.totalDeaths);
  const completedLevels = useGameStore((s) => s.completedLevels);
  const muted = useGameStore((s) => s.muted);
  const startLevel = useGameStore((s) => s.startLevel);
  const setScreen = useGameStore((s) => s.setScreen);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const cloudUser = useGameStore((s) => s.cloudUser);
  const [showAccount, setShowAccount] = useState(() => {
    if (cloudUser) return false;
    return sessionStorage.getItem('ragebound_auth_prompted') !== '1';
  });

  const handleCloseAccount = () => {
    sessionStorage.setItem('ragebound_auth_prompted', '1');
    setShowAccount(false);
  };

  return (
    <div className="menu-screen">
      <div className="menu-card">
        <h1 className="game-logo">
          RAGE<span>BOUND</span>
        </h1>
        <p className="menu-tagline">
          Nothing is fair. Everything is a trap. Trust no platform.
        </p>

        <div className="menu-stats">
          <div className="stat-pill">
            <span>Cleared</span>
            <strong>{completedLevels.length} / 120</strong>
          </div>
          <div className="stat-pill">
            <Skull size={14} />
            <span>Total Deaths</span>
            <strong>{totalDeaths}</strong>
          </div>
        </div>

        <div className="menu-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={() => startLevel(unlockedLevel)}
          >
            <Play size={18} />
            <span>{unlockedLevel > 1 ? `Continue (Level ${unlockedLevel})` : 'Play Now'}</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => setScreen('levels')}
          >
            <Grid size={18} />
            <span>Select Level</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => setShowAccount(true)}
          >
            <User size={18} />
            <span>{cloudUser ? `Account: ${cloudUser.username}` : 'Cloud Save (Sign In)'}</span>
          </button>

          <div className="menu-row">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setScreen('settings')}
            >
              <Settings size={18} />
              <span>Settings</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={toggleMute}
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              <span>{muted ? 'Sound Off' : 'Sound On'}</span>
            </button>
          </div>
        </div>

        <div className="controls-hint">
          <span>Desktop: A/D or Arrows to Move • Space/W/Up to Jump • R Restart • ESC Pause</span>
        </div>
      </div>
      {showAccount && <AccountModal onClose={handleCloseAccount} />}
    </div>
  );
};
