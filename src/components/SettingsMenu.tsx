import React from 'react';
import { ArrowLeft, Music, Trash2, Volume2, VolumeX } from 'lucide-react';
import { useGameStore } from '../store/gameStore';

export const SettingsMenu: React.FC = () => {
  const muted = useGameStore((s) => s.muted);
  const musicEnabled = useGameStore((s) => s.musicEnabled);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const toggleMusic = useGameStore((s) => s.toggleMusic);
  const resetProgress = useGameStore((s) => s.resetProgress);
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <div className="menu-screen">
      <div className="menu-card">
        <div className="screen-header">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setScreen('menu')}
            aria-label="Back to Menu"
          >
            <ArrowLeft size={20} />
          </button>
          <h2>Settings</h2>
          <div style={{ width: 36 }} />
        </div>

        <div className="settings-list">
          <div className="setting-row">
            <div>
              <strong>Sound Effects</strong>
              <p>Jump, death, and trap audio cues</p>
            </div>
            <button type="button" className="btn-secondary" onClick={toggleMute}>
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              <span>{muted ? 'Off' : 'On'}</span>
            </button>
          </div>

          <div className="setting-row">
            <div>
              <strong>Background Synth</strong>
              <p>Minimalist tension bassline</p>
            </div>
            <button type="button" className="btn-secondary" onClick={toggleMusic}>
              <Music size={18} />
              <span>{musicEnabled ? 'On' : 'Off'}</span>
            </button>
          </div>

          <div className="setting-row">
            <div>
              <strong>Reset Progress</strong>
              <p>Clear unlocked levels and death stats</p>
            </div>
            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                resetProgress();
              }}
            >
              <Trash2 size={18} />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
