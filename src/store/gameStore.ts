import { create } from 'zustand';
import { audioSystem } from '../game/systems/AudioSystem';
import { saveCloudProgress, type CloudProgress } from '../services/cloudSave';

export type ScreenType = 'menu' | 'playing' | 'levels' | 'settings';

interface PersistedData {
  unlockedLevel: number;
  completedLevels: number[];
  totalDeaths: number;
  bestDeaths: Record<number, number>;
  muted: boolean;
  musicEnabled: boolean;
}

const STORAGE_KEY = 'level_devil_save_v1';

function loadSave(): PersistedData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as PersistedData;
    }
  } catch {
    // ignore
  }
  return {
    unlockedLevel: 1,
    completedLevels: [],
    totalDeaths: 0,
    bestDeaths: {},
    muted: false,
    musicEnabled: false,
  };
}

function writeSave(data: PersistedData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

interface GameStore extends PersistedData {
  screen: ScreenType;
  currentLevelId: number;
  levelDeaths: number;
  isPaused: boolean;
  isLevelComplete: boolean;
  lastClearTime: number;
  cloudUser: { id: string; username: string } | null;

  setCloudUser: (user: { id: string; username: string } | null, cloudData?: CloudProgress | null) => void;

  setScreen: (screen: ScreenType) => void;
  startLevel: (levelId: number) => void;
  setPaused: (paused: boolean) => void;
  togglePause: () => void;
  recordDeath: (deathsInLevel: number) => void;
  completeLevel: (levelId: number, deathsInLevel: number, timeSeconds: number) => void;
  resetLevelState: () => void;
  toggleMute: () => void;
  toggleMusic: () => void;
  resetProgress: () => void;
}

const initial = loadSave();
audioSystem.setMuted(initial.muted);
audioSystem.setMusicEnabled(initial.musicEnabled);

export const useGameStore = create<GameStore>((set, get) => ({
  ...initial,
  screen: 'menu',
  currentLevelId: initial.unlockedLevel || 1,
  levelDeaths: 0,
  isPaused: false,
  isLevelComplete: false,
  lastClearTime: 0,
  cloudUser: null,

  setCloudUser: (user, cloudData) => {
    if (cloudData) {
      const state = get();
      const merged: PersistedData = {
        unlockedLevel: Math.max(state.unlockedLevel, cloudData.unlockedLevel),
        completedLevels: Array.from(new Set([...state.completedLevels, ...cloudData.completedLevels])),
        totalDeaths: Math.max(state.totalDeaths, cloudData.totalDeaths),
        bestDeaths: { ...cloudData.bestDeaths, ...state.bestDeaths },
        muted: state.muted,
        musicEnabled: state.musicEnabled,
      };
      writeSave(merged);
      set({ ...merged, cloudUser: user, currentLevelId: merged.unlockedLevel });
    } else {
      set({ cloudUser: user });
    }
  },

  setScreen: (screen) => set({ screen, isPaused: false, isLevelComplete: false }),

  startLevel: (levelId) =>
    set({
      screen: 'playing',
      currentLevelId: levelId,
      levelDeaths: 0,
      isPaused: false,
      isLevelComplete: false,
    }),

  setPaused: (paused) => set({ isPaused: paused }),

  togglePause: () =>
    set((state) => ({
      isPaused: state.isLevelComplete ? false : !state.isPaused,
    })),

  recordDeath: (deathsInLevel) => {
    const state = get();
    const totalDeaths = state.totalDeaths + 1;
    writeSave({
      unlockedLevel: state.unlockedLevel,
      completedLevels: state.completedLevels,
      totalDeaths,
      bestDeaths: state.bestDeaths,
      muted: state.muted,
      musicEnabled: state.musicEnabled,
    });
    set({ levelDeaths: deathsInLevel, totalDeaths });
  },

  completeLevel: (levelId, deathsInLevel, timeSeconds) => {
    const state = get();
    const completedLevels = state.completedLevels.includes(levelId)
      ? state.completedLevels
      : [...state.completedLevels, levelId];
    const unlockedLevel = Math.max(state.unlockedLevel, Math.min(120, levelId + 1));
    const prevBest = state.bestDeaths[levelId];
    const bestDeaths = {
      ...state.bestDeaths,
      [levelId]: prevBest === undefined ? deathsInLevel : Math.min(prevBest, deathsInLevel),
    };

    writeSave({
      unlockedLevel,
      completedLevels,
      totalDeaths: state.totalDeaths,
      bestDeaths,
      muted: state.muted,
      musicEnabled: state.musicEnabled,
    });

    if (state.cloudUser) {
      saveCloudProgress(state.cloudUser.id, state.cloudUser.username, {
        unlockedLevel,
        completedLevels,
        totalDeaths: state.totalDeaths,
        bestDeaths,
      }).catch(() => {});
    }

    set({
      unlockedLevel,
      completedLevels,
      bestDeaths,
      isLevelComplete: true,
      lastClearTime: timeSeconds,
    });
  },

  resetLevelState: () => set({ isPaused: false, isLevelComplete: false }),

  toggleMute: () => {
    const nextMuted = !get().muted;
    audioSystem.setMuted(nextMuted);
    const state = get();
    writeSave({
      unlockedLevel: state.unlockedLevel,
      completedLevels: state.completedLevels,
      totalDeaths: state.totalDeaths,
      bestDeaths: state.bestDeaths,
      muted: nextMuted,
      musicEnabled: state.musicEnabled,
    });
    set({ muted: nextMuted });
  },

  toggleMusic: () => {
    const nextMusic = !get().musicEnabled;
    audioSystem.setMusicEnabled(nextMusic);
    const state = get();
    writeSave({
      unlockedLevel: state.unlockedLevel,
      completedLevels: state.completedLevels,
      totalDeaths: state.totalDeaths,
      bestDeaths: state.bestDeaths,
      muted: state.muted,
      musicEnabled: nextMusic,
    });
    set({ musicEnabled: nextMusic });
  },

  resetProgress: () => {
    const fresh: PersistedData = {
      unlockedLevel: 1,
      completedLevels: [],
      totalDeaths: 0,
      bestDeaths: {},
      muted: get().muted,
      musicEnabled: get().musicEnabled,
    };
    writeSave(fresh);
    set({
      ...fresh,
      currentLevelId: 1,
      levelDeaths: 0,
    });
  },
}));
