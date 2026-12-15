import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowRight, Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { useGameStore } from './store/gameStore';
import { supabase } from './lib/supabase';
import { fetchCloudProgress } from './services/cloudSave';
import { MainMenu } from './components/MainMenu';
import { LevelSelector } from './components/LevelSelector';
import { SettingsMenu } from './components/SettingsMenu';
import { GameHUD } from './components/GameHUD';
import { MobileLandscapePrompt } from './components/MobileLandscapePrompt';
import { DiscordShell } from './components/DiscordShell';

const GameCanvas = lazy(() =>
  import('./components/GameCanvas').then((m) => ({ default: m.GameCanvas }))
);

export function App() {
  const screen = useGameStore((s) => s.screen);
  const currentLevelId = useGameStore((s) => s.currentLevelId);
  const levelDeaths = useGameStore((s) => s.levelDeaths);
  const isPaused = useGameStore((s) => s.isPaused);
  const isLevelComplete = useGameStore((s) => s.isLevelComplete);
  const lastClearTime = useGameStore((s) => s.lastClearTime);

  const setScreen = useGameStore((s) => s.setScreen);
  const setPaused = useGameStore((s) => s.setPaused);
  const startLevel = useGameStore((s) => s.startLevel);

  const [restartSignal, setRestartSignal] = useState(0);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const uname =
          (session.user.user_metadata?.username as string) ||
          session.user.email?.split('@')[0] ||
          'Player';
        const progress = await fetchCloudProgress(session.user.id);
        useGameStore.getState().setCloudUser({ id: session.user.id, username: uname }, progress);
      }
    });
  }, []);

  const handleRestart = () => {
    setPaused(false);
    setRestartSignal((n) => n + 1);
  };

  if (screen === 'menu') {
    return (
      <DiscordShell>
        <MainMenu />
      </DiscordShell>
    );
  }

  if (screen === 'levels') {
    return (
      <DiscordShell>
        <LevelSelector />
      </DiscordShell>
    );
  }

  if (screen === 'settings') {
    return (
      <DiscordShell>
        <SettingsMenu />
      </DiscordShell>
    );
  }

  return (
    <DiscordShell>
      <div className="game-shell">
      <MobileLandscapePrompt />
      <GameHUD onRestart={handleRestart} />
      <main className="game-stage">
        <Suspense fallback={<div className="chat-empty">Loading RAGEBOUND...</div>}>
          <GameCanvas restartSignal={restartSignal} />
        </Suspense>

        {isPaused && !isLevelComplete && (
          <div className="overlay-backdrop">
            <div className="overlay-card">
              <h2>Paused</h2>
              <div className="overlay-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setPaused(false)}
                >
                  <Play size={18} />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleRestart}
                >
                  <RotateCcw size={18} />
                  <span>Restart Level</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setScreen('menu')}
                >
                  <Home size={18} />
                  <span>Main Menu</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {isLevelComplete && (
          <div className="overlay-backdrop">
            <div className="overlay-card">
              <div className="complete-icon">
                <Trophy size={32} />
              </div>
              <h2>Level {currentLevelId} Cleared!</h2>
              <div className="complete-stats">
                <div>
                  <span>Deaths</span>
                  <strong>{levelDeaths}</strong>
                </div>
                <div>
                  <span>Time</span>
                  <strong>{lastClearTime.toFixed(1)}s</strong>
                </div>
              </div>
              <div className="overlay-actions">
                {currentLevelId < 120 ? (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => startLevel(currentLevelId + 1)}
                  >
                    <span>Next Level</span>
                    <ArrowRight size={18} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setScreen('menu')}
                  >
                    <span>You Beat All 120 Levels!</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => startLevel(currentLevelId)}
                >
                  <RotateCcw size={18} />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setScreen('menu')}
                >
                  <Home size={18} />
                  <span>Main Menu</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
    </DiscordShell>
  );
}

export default App;
