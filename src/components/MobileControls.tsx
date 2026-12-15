import React from 'react';
import { ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { InputSystem } from '../game/systems/InputSystem';

interface MobileControlsProps {
  inputRef: React.MutableRefObject<InputSystem | null>;
}

export const MobileControls: React.FC<MobileControlsProps> = ({ inputRef }) => {
  const bindHold = (setter: (active: boolean) => void) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setter(true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      setter(false);
    },
    onPointerCancel: () => setter(false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return (
    <div className="mobile-controls" aria-label="Touch controls">
      <div className="mobile-dpad">
        <button
          type="button"
          className="touch-btn"
          aria-label="Move Left"
          {...bindHold((v) => inputRef.current?.setTouchLeft(v))}
        >
          <ArrowLeft size={26} />
        </button>
        <button
          type="button"
          className="touch-btn"
          aria-label="Move Right"
          {...bindHold((v) => inputRef.current?.setTouchRight(v))}
        >
          <ArrowRight size={26} />
        </button>
      </div>
      <div className="mobile-actions">
        <button
          type="button"
          className="touch-btn touch-btn-jump"
          aria-label="Jump"
          {...bindHold((v) => inputRef.current?.setTouchJump(v))}
        >
          <ArrowUp size={28} />
        </button>
      </div>
    </div>
  );
};
