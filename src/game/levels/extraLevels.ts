import type { DifficultyTier, LevelData, TrapConfig } from '../types';

const BRAIN_TWIST_TITLES = [
  'Paradox', 'Reverse Psychology', 'The Illusion', 'Backtrack', 'Double Bluff',
  'Mind Game', 'Deja Vu', 'Bait & Betrayal', 'Schrödinger’s Floor', 'Plot Twist',
  'False Victory', 'Mirror Trap', 'Second Thought', 'Leap of Regret', 'Deadly Detour',
  'Trust Exercise', 'Ceiling Paradox', 'Doorception', 'The Long Con', 'Brain Melt',
];

const BRAIN_TWIST_SUBTITLES = [
  'Going forward isn’t always the way.',
  'The obvious path is a lie.',
  'Wait... didn’t I just pass that?',
  'Think two jumps ahead.',
  'You’re going the wrong way. Or are you?',
  'Every shortcut has a price.',
  'The exit is playing hard to get.',
  'Outsmart the level, not just the spikes.',
];

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateExtraLevels(): LevelData[] {
  const levels: LevelData[] = [];

  for (let id = 21; id <= 120; id++) {
    const rng = mulberry32(id * 104729 + 4242);
    const tier: DifficultyTier =
      id <= 45 ? 'Deception' : id <= 80 ? 'Precision' : 'Nightmare';

    const platforms: LevelData['platforms'] = [];
    const hazards: LevelData['hazards'] = [];
    const traps: TrapConfig[] = [];
    const checkpoints: NonNullable<LevelData['checkpoints']> = [];

    const archetype = id % 4;

    if (archetype === 0) {
      // ARCHETYPE 0: Backtrack / False Victory Door
      // Door appears at the right, then teleports back to an upper-left perch!
      platforms.push({ id: 'p-start', x: 0, y: 412, w: 220, h: 128 });
      platforms.push({ id: 'p-perch', x: 60, y: 260, w: 120, h: 22 }); // Secret backtrack perch
      platforms.push({ id: 'p-step', x: 230, y: 335, w: 90, h: 22 });

      let curX = 280;
      let curY = 412;
      const segs = 3 + Math.floor(rng() * 3);
      for (let s = 0; s < segs; s++) {
        const pid = `b-${s}`;
        const kind = rng() < 0.5 ? 'falling' : 'solid';
        platforms.push({ id: pid, x: curX, y: curY, w: 110, h: kind === 'falling' ? 22 : 128, kind });
        if (kind === 'falling') {
          traps.push({ id: `tb-${s}`, trigger: 'step_on', targetId: pid, action: 'fall_platform', delay: 0.28 });
        } else {
          const hid = `hb-${s}`;
          hazards.push({ id: hid, x: curX + 35, y: curY - 18, w: 40, h: 18, direction: 'up', initiallyHidden: true });
          traps.push({
            id: `thb-${s}`,
            trigger: 'enter_zone',
            triggerZone: { x: curX + 20, y: curY - 90, w: 70, h: 100 },
            targetId: hid,
            action: 'emerge_spikes',
          });
        }
        curX += 165;
      }

      platforms.push({ id: 'p-end', x: curX, y: 412, w: 200, h: 128 });
      const doorX = curX + 120;
      const doorY = 364;

      traps.push({
        id: 't-backtrack-door',
        trigger: 'proximity',
        triggerZone: { x: doorX - 50, y: doorY - 30, w: 100, h: 90 },
        targetId: 'door',
        action: 'move_door',
        moveTo: { x: 100, y: 212 }, // Moves to upper-left perch!
      });
      // Second troll: once you reach the perch, it slides to the right edge of the perch
      traps.push({
        id: 't-backtrack-door-2',
        trigger: 'proximity',
        triggerZone: { x: 85, y: 190, w: 60, h: 80 },
        targetId: 'door',
        action: 'move_door',
        moveTo: { x: 145, y: 212 },
      });

      levels.push({
        id,
        name: `${BRAIN_TWIST_TITLES[(id - 21) % BRAIN_TWIST_TITLES.length]} ${Math.floor((id - 21) / BRAIN_TWIST_TITLES.length) + 1}`,
        subtitle: BRAIN_TWIST_SUBTITLES[(id - 21) % BRAIN_TWIST_SUBTITLES.length],
        tier,
        width: Math.max(960, curX + 200),
        height: 540,
        spawn: { x: 40, y: 380 },
        door: { x: doorX, y: doorY, w: 34, h: 48 },
        platforms,
        hazards,
        traps,
      });
    } else if (archetype === 1) {
      // ARCHETYPE 1: Split-Path Dilemma (Tempting low road is a trap, high road has moving/falling)
      platforms.push({ id: 'p-start', x: 0, y: 412, w: 200, h: 128 });
      // Low road (looks easy, full of emerging spikes + sliding wall)
      platforms.push({ id: 'low-floor', x: 200, y: 412, w: 540, h: 128 });
      hazards.push({ id: 'low-spikes', x: 300, y: 394, w: 280, h: 18, direction: 'up', initiallyHidden: true });
      traps.push({
        id: 't-low',
        trigger: 'enter_zone',
        triggerZone: { x: 260, y: 360, w: 340, h: 60 },
        targetId: 'low-spikes',
        action: 'emerge_spikes',
      });

      // High road (requires jumping up and timing falling + moving platforms)
      platforms.push({ id: 'hi-1', x: 220, y: 345, w: 90, h: 22 });
      platforms.push({ id: 'hi-2', x: 370, y: 285, w: 90, h: 22, kind: 'falling' });
      traps.push({ id: 't-hi2', trigger: 'step_on', targetId: 'hi-2', action: 'fall_platform', delay: 0.22 });
      platforms.push({
        id: 'hi-3',
        x: 520,
        y: 285,
        w: 95,
        h: 22,
        kind: 'moving',
        endX: 650,
        endY: 285,
        speed: 140 + Math.floor(rng() * 50),
      });

      platforms.push({ id: 'p-end', x: 740, y: 412, w: 260, h: 128 });
      // Wall that drops if you try to rush the door
      platforms.push({ id: 'wall-end', x: 840, y: 100, w: 30, h: 150 });
      traps.push({
        id: 't-wall-end',
        trigger: 'enter_zone',
        triggerZone: { x: 770, y: 250, w: 120, h: 170 },
        targetId: 'wall-end',
        action: 'slide_wall',
        moveTo: { x: 840, y: 262 },
        speed: 500,
      });

      levels.push({
        id,
        name: `${BRAIN_TWIST_TITLES[(id - 21) % BRAIN_TWIST_TITLES.length]} ${Math.floor((id - 21) / BRAIN_TWIST_TITLES.length) + 1}`,
        subtitle: BRAIN_TWIST_SUBTITLES[(id - 21) % BRAIN_TWIST_SUBTITLES.length],
        tier,
        width: 1000,
        height: 540,
        spawn: { x: 40, y: 380 },
        door: { x: 930, y: 364, w: 34, h: 48 },
        platforms,
        hazards,
        traps,
      });
    } else if (archetype === 2) {
      // ARCHETYPE 2: Chain-Reaction Gauntlet (Stepping on X triggers Y ahead)
      platforms.push({ id: 'p-start', x: 0, y: 412, w: 180, h: 128 });
      let curX = 240;
      let curY = 390;

      for (let s = 0; s < 5; s++) {
        const pid = `c-plat-${s}`;
        const isDisappear = s % 2 === 1;
        platforms.push({
          id: pid,
          x: curX,
          y: curY,
          w: 105,
          h: 22,
          kind: isDisappear ? 'disappearing' : 'solid',
        });

        if (isDisappear) {
          traps.push({ id: `tc-${s}`, trigger: 'step_on', targetId: pid, action: 'disappear_platform', delay: 0.14 });
        } else {
          // Ceiling drop above solid platform
          const cid = `c-ceil-${s}`;
          platforms.push({ id: cid, x: curX + 15, y: 40, w: 75, h: 70 });
          traps.push({
            id: `tcc-${s}`,
            trigger: 'enter_zone',
            triggerZone: { x: curX, y: 120, w: 105, h: curY - 110 },
            targetId: cid,
            action: 'drop_ceiling',
            moveTo: { x: curX + 15, y: curY - 70 },
            speed: 540,
          });
        }

        if (s === 2) {
          checkpoints.push({ x: curX + 40, y: curY - 40, w: 24, h: 40 });
        }

        curX += 165;
        curY = Math.max(270, Math.min(420, curY + Math.floor((rng() - 0.5) * 60)));
      }

      platforms.push({ id: 'p-end', x: curX, y: curY, w: 220, h: 140 });
      // Nightmare tier: reverse controls mid-level!
      if (id > 80 && rng() < 0.6) {
        traps.push({
          id: 't-rev-ctrl',
          trigger: 'enter_zone',
          triggerZone: { x: 420, y: 120, w: 90, h: 320 },
          targetId: 'player',
          action: 'reverse_controls',
        });
      }
      levels.push({
        id,
        name: `${BRAIN_TWIST_TITLES[(id - 21) % BRAIN_TWIST_TITLES.length]} ${Math.floor((id - 21) / BRAIN_TWIST_TITLES.length) + 1}`,
        subtitle: BRAIN_TWIST_SUBTITLES[(id - 21) % BRAIN_TWIST_SUBTITLES.length],
        tier,
        width: curX + 220,
        height: 540,
        spawn: { x: 40, y: 380 },
        door: { x: curX + 150, y: curY - 48, w: 34, h: 48 },
        checkpoints,
        platforms,
        hazards,
        traps,
      });
    } else {
      // ARCHETYPE 3: Saw & Moving Lift Puzzle
      platforms.push({ id: 'p-start', x: 0, y: 412, w: 200, h: 128 });
      platforms.push({
        id: 'm1',
        x: 260,
        y: 380,
        w: 100,
        h: 22,
        kind: 'moving',
        endX: 460,
        endY: 380,
        speed: 145 + Math.floor(rng() * 55),
      });
      hazards.push({ id: 'saw1', x: 360, y: 320, w: 42, h: 42, kind: 'saw' });

      platforms.push({ id: 'p-mid', x: 580, y: 360, w: 160, h: 180 });
      checkpoints.push({ x: 640, y: 320, w: 24, h: 40 });
      hazards.push({ id: 'h-mid', x: 600, y: 342, w: 36, h: 18, direction: 'up', initiallyHidden: true });
      traps.push({
        id: 't-mid',
        trigger: 'enter_zone',
        triggerZone: { x: 585, y: 270, w: 60, h: 100 },
        targetId: 'h-mid',
        action: 'emerge_spikes',
      });

      platforms.push({ id: 'f-end', x: 800, y: 360, w: 90, h: 22, kind: 'falling' });
      traps.push({ id: 't-fend', trigger: 'step_on', targetId: 'f-end', action: 'fall_platform', delay: 0.18 });

      platforms.push({ id: 'p-end', x: 950, y: 380, w: 220, h: 160 });
      // Surprise ceiling drop right before the door
      platforms.push({ id: 'ceil-end', x: 1020, y: 40, w: 65, h: 80 });
      traps.push({
        id: 't-ceil-end',
        trigger: 'enter_zone',
        triggerZone: { x: 1010, y: 120, w: 85, h: 260 },
        targetId: 'ceil-end',
        action: 'drop_ceiling',
        moveTo: { x: 1020, y: 300 },
        speed: 560,
      });
      levels.push({
        id,
        name: `${BRAIN_TWIST_TITLES[(id - 21) % BRAIN_TWIST_TITLES.length]} ${Math.floor((id - 21) / BRAIN_TWIST_TITLES.length) + 1}`,
        subtitle: BRAIN_TWIST_SUBTITLES[(id - 21) % BRAIN_TWIST_SUBTITLES.length],
        tier,
        width: 1170,
        height: 540,
        spawn: { x: 40, y: 380 },
        door: { x: 1090, y: 332, w: 34, h: 48 },
        checkpoints,
        platforms,
        hazards,
        traps,
      });
    }
  }

  return levels;
}
