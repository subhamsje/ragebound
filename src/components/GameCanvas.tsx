import React, { useEffect, useRef } from 'react';
import { GameLoop } from '../game/engine/GameLoop';
import { VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from '../game/engine/Camera';
import { InputSystem } from '../game/systems/InputSystem';
import { LEVELS } from '../game/levels/levelData';
import { useGameStore } from '../store/gameStore';
import { MobileControls } from './MobileControls';

interface GameCanvasProps {
  restartSignal: number;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({ restartSignal }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loopRef = useRef<GameLoop | null>(null);
  const inputRef = useRef<InputSystem | null>(null);

  const currentLevelId = useGameStore((s) => s.currentLevelId);
  const isPaused = useGameStore((s) => s.isPaused);
  const isLevelComplete = useGameStore((s) => s.isLevelComplete);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const input = new InputSystem();
    inputRef.current = input;

    const loop = new GameLoop(canvas, input, {
      onDeath: (deaths) => {
        useGameStore.getState().recordDeath(deaths);
      },
      onLevelComplete: (levelId, deaths, timeSeconds) => {
        useGameStore.getState().completeLevel(levelId, deaths, timeSeconds);
      },
      onCheckpoint: () => {},
      onTrapTrigger: () => {},
      onPauseToggle: () => {
        useGameStore.getState().togglePause();
      },
    });

    loopRef.current = loop;
    const level = LEVELS.find((l) => l.id === useGameStore.getState().currentLevelId) ?? LEVELS[0];
    loop.loadLevel(level, true);
    loop.start();

    return () => {
      loop.destroy();
      input.destroy();
      loopRef.current = null;
      inputRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!loopRef.current) return;
    const level = LEVELS.find((l) => l.id === currentLevelId) ?? LEVELS[0];
    loopRef.current.loadLevel(level, true);
  }, [currentLevelId]);

  useEffect(() => {
    if (!loopRef.current) return;
    loopRef.current.setPaused(isPaused || isLevelComplete);
  }, [isPaused, isLevelComplete]);

  useEffect(() => {
    if (restartSignal > 0 && loopRef.current) {
      loopRef.current.restartLevel();
    }
  }, [restartSignal]);

  return (
    <div className="game-viewport">
      <canvas
        ref={canvasRef}
        width={VIRTUAL_WIDTH}
        height={VIRTUAL_HEIGHT}
        className="game-canvas"
      />
      <MobileControls inputRef={inputRef} />
    </div>
  );
};
