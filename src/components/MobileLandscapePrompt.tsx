import React, { useEffect, useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';

export const MobileLandscapePrompt: React.FC = () => {
  const [showPrompt, setShowPrompt] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      const isTouchDevice =
        window.matchMedia('(hover: none) and (pointer: coarse)').matches ||
        ('ontouchstart' in window && window.innerWidth < 900);
      const isPortrait = window.innerHeight > window.innerWidth;
      setShowPrompt(isTouchDevice && isPortrait && !dismissed);
    };

    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, [dismissed]);

  if (!showPrompt) return null;

  const handleFullscreenLandscape = async () => {
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (orientation?.lock) {
        await orientation.lock('landscape').catch(() => {});
      }
    } catch {
      // Ignore on browsers (e.g. iOS Safari) that restrict fullscreen/orientation lock
    }
    setDismissed(true);
  };

  return (
    <div className="rotate-overlay" role="dialog" aria-modal="true">
      <div className="rotate-card">
        <div className="rotate-icon">
          <Smartphone size={44} />
        </div>
        <h2>Best Played in Landscape</h2>
        <p>
          Rotate your phone sideways and enter fullscreen for the best RAGEBOUND
          experience.
        </p>
        <button
          type="button"
          className="btn-primary"
          onClick={handleFullscreenLandscape}
        >
          <Maximize2 size={18} />
          <span>Go Fullscreen &amp; Play</span>
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setDismissed(true)}
        >
          Continue in Portrait
        </button>
      </div>
    </div>
  );
};
