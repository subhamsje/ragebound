import React from 'react';
import { ArrowLeft, Check, Lock } from 'lucide-react';
import { LEVELS } from '../game/levels/levelData';
import { useGameStore } from '../store/gameStore';

export const LevelSelector: React.FC = () => {
  const unlockedLevel = useGameStore((s) => s.unlockedLevel);
  const completedLevels = useGameStore((s) => s.completedLevels);
  const bestDeaths = useGameStore((s) => s.bestDeaths);
  const startLevel = useGameStore((s) => s.startLevel);
  const setScreen = useGameStore((s) => s.setScreen);

  const tiers = ['Tutorial', 'Deception', 'Precision', 'Nightmare'] as const;

  return (
    <div className="menu-screen">
      <div className="menu-card menu-card-wide">
        <div className="screen-header">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setScreen('menu')}
            aria-label="Back to Menu"
          >
            <ArrowLeft size={20} />
          </button>
          <h2>Select Level</h2>
          <div style={{ width: 36 }} />
        </div>

        <div className="tiers-container">
          {tiers.map((tier) => {
            const tierLevels = LEVELS.filter((l) => l.tier === tier);
            return (
              <div key={tier} className="tier-group">
                <h3 className="tier-title">{tier}</h3>
                <div className="level-grid">
                  {tierLevels.map((lvl) => {
                    const unlocked = lvl.id <= unlockedLevel;
                    const completed = completedLevels.includes(lvl.id);
                    const best = bestDeaths[lvl.id];

                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        disabled={!unlocked}
                        className={`level-tile ${completed ? 'completed' : ''} ${
                          !unlocked ? 'locked' : ''
                        }`}
                        onClick={() => startLevel(lvl.id)}
                      >
                        <div className="level-tile-top">
                          <span className="level-num">{lvl.id}</span>
                          {completed ? (
                            <Check size={14} className="tile-check" />
                          ) : !unlocked ? (
                            <Lock size={14} className="tile-lock" />
                          ) : null}
                        </div>
                        <span className="level-tile-name">{lvl.name}</span>
                        {best !== undefined && (
                          <span className="level-tile-best">Best: {best}💀</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
