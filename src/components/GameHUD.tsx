import React from 'react';
import { Pause, RotateCcw, Skull, Volume2, VolumeX } from 'lucide-react';
import { LEVELS } from '../game/levels/levelData';
import { useGameStore } from '../store/gameStore';

interface GameHUDProps {
  onRestart: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({ onRestart }) => {
  const currentLevelId = useGameStore((s) => s.currentLevelId);
  const levelDeaths = useGameStore((s) => s.levelDeaths);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const togglePause = useGameStore((s) => s.togglePause);

  const level = LEVELS.find((l) => l.id === currentLevelId) ?? LEVELS[0];

  return (
    <header className="game-hud">
      <div className="hud-left">
        <span className="hud-badge">LVL {level.id}/120</span>
        <div className="hud-title-group">
          <span className="hud-level-name">{level.name}</span>
          <span className="hud-level-sub">{level.subtitle}</span>
        </div>
      </div>

      <div className="hud-right">
        <div className="hud-deaths" title="Deaths in this level">
          <Skull size={16} />
          <span>{levelDeaths}</span>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={onRestart}
          title="Restart Level (R)"
          aria-label="Restart Level"
        >
          <RotateCcw size={18} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={toggleMute}
          title={muted ? 'Unmute' : 'Mute'}
          aria-label={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={togglePause}
          title="Pause (ESC)"
          aria-label="Pause"
        >
          <Pause size={18} />
        </button>
      </div>
    </header>
  );
};
