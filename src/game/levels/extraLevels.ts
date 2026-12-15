import type { DifficultyTier, LevelData, TrapConfig } from '../types';

const CRAZY_TITLES = [
  'Floor Is Lava', 'Spike Roulette', 'Door Dash', 'Gravity Grief', 'Saw Symphony',
  'Trust No One', 'Ceiling Party', 'Vanishing Act', 'Pixel Pain', 'Troll Bridge',
  'Jump Scare', 'Panic Room', 'False Hope', 'Razor Edge', 'Shifting Sands',
  'Trap Door', 'Blade Waltz', 'No Mercy', 'Sky Shatter', 'Rage Quit',
  'Sneaky Spikes', 'Moving Madness', 'Crunch Time', 'Dead End', 'Bait & Switch',
];

const CRAZY_SUBTITLES = [
  'Why did you trust that platform?',
  'The door has places to be.',
  'Look up. No, look down.',
  'Hesitation is fatal.',
  'It was safe a millisecond ago.',
  'Your muscle memory is a lie.',
  'Just one more try...',
  'Physics? More like psy-chics.',
];

// Deterministic PRNG so levels are consistent across reloads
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
    const rng = mulberry32(id * 9973 + 1337);
    const tier: DifficultyTier =
      id <= 45 ? 'Deception' : id <= 80 ? 'Precision' : 'Nightmare';

    const numSegments = 4 + Math.floor(rng() * 4); // 4 to 7 segments
    const platforms: LevelData['platforms'] = [];
    const hazards: LevelData['hazards'] = [];
    const traps: TrapConfig[] = [];
    const checkpoints: NonNullable<LevelData['checkpoints']> = [];

    let curX = 0;
    let curY = 412;

    // Starting safe platform
    platforms.push({ id: `p-start`, x: 0, y: curY, w: 200, h: 140 });
    curX = 200;

    for (let s = 0; s < numSegments; s++) {
      const gap = 55 + Math.floor(rng() * 55); // 55..110px (always jumpable)
      const dy = Math.floor((rng() - 0.5) * 80); // -40..+40px
      curY = Math.max(240, Math.min(430, curY + dy));
      curX += gap;

      const roll = rng();
      const segW = 95 + Math.floor(rng() * 75);

      if (roll < 0.25) {
        // Falling platform
        const pid = `f-${s}`;
        platforms.push({ id: pid, x: curX, y: curY, w: segW, h: 22, kind: 'falling' });
        traps.push({
          id: `tf-${s}`,
          trigger: 'step_on',
          targetId: pid,
          action: 'fall_platform',
          delay: 0.16 + rng() * 0.1,
        });
      } else if (roll < 0.45) {
        // Disappearing platform
        const pid = `d-${s}`;
        platforms.push({ id: pid, x: curX, y: curY, w: segW, h: 22, kind: 'disappearing' });
        traps.push({
          id: `td-${s}`,
          trigger: 'step_on',
          targetId: pid,
          action: 'disappear_platform',
          delay: 0.08 + rng() * 0.08,
        });
      } else if (roll < 0.65) {
        // Moving platform
        const moveDist = 90 + Math.floor(rng() * 80);
        const pid = `m-${s}`;
        platforms.push({
          id: pid,
          x: curX,
          y: curY,
          w: 100,
          h: 22,
          kind: 'moving',
          endX: curX + moveDist,
          endY: curY,
          speed: 130 + Math.floor(rng() * 60),
        });
        curX += moveDist;
      } else {
        // Solid platform with emerging spikes or ceiling drop or saw
        const pid = `p-${s}`;
        platforms.push({ id: pid, x: curX, y: curY, w: segW + 40, h: 140 });

        if (rng() < 0.55) {
          const hid = `h-${s}`;
          const hx = curX + 35 + Math.floor(rng() * Math.max(10, segW - 50));
          hazards.push({
            id: hid,
            x: hx,
            y: curY - 18,
            w: 42,
            h: 18,
            direction: 'up',
            initiallyHidden: true,
          });
          traps.push({
            id: `th-${s}`,
            trigger: 'enter_zone',
            triggerZone: { x: hx - 20, y: curY - 100, w: 82, h: 110 },
            targetId: hid,
            action: 'emerge_spikes',
          });
        } else {
          // Ceiling drop
          const cid = `c-${s}`;
          const cx = curX + 20;
          platforms.push({ id: cid, x: cx, y: 40, w: 80, h: 70 });
          traps.push({
            id: `tc-${s}`,
            trigger: 'enter_zone',
            triggerZone: { x: cx - 15, y: 120, w: 110, h: curY - 110 },
            targetId: cid,
            action: 'drop_ceiling',
            moveTo: { x: cx, y: curY - 70 },
            speed: 520,
          });
        }
      }

      // Add checkpoint halfway through longer levels
      if (s === Math.floor(numSegments / 2) && roll >= 0.65) {
        checkpoints.push({ x: curX + 12, y: curY - 40, w: 24, h: 40 });
      }

      curX += segW;
    }

    // Final landing platform with door
    curX += 70;
    const endW = 240;
    platforms.push({ id: 'p-end', x: curX, y: curY, w: endW, h: 140 });

    const doorX = curX + endW - 70;
    const doorY = curY - 48;

    // 40% chance of shy door on crazy levels
    if (rng() < 0.4) {
      traps.push({
        id: 't-door',
        trigger: 'proximity',
        triggerZone: { x: doorX - 50, y: doorY - 40, w: 110, h: 100 },
        targetId: 'door',
        action: 'move_door',
        moveTo: { x: curX + 20, y: doorY },
      });
    }

    const totalWidth = Math.max(960, curX + endW);

    levels.push({
      id,
      name: `${CRAZY_TITLES[(id - 21) % CRAZY_TITLES.length]} ${Math.floor((id - 21) / CRAZY_TITLES.length) + 1}`,
      subtitle: CRAZY_SUBTITLES[(id - 21) % CRAZY_SUBTITLES.length],
      tier,
      width: totalWidth,
      height: 540,
      spawn: { x: 50, y: 380 },
      door: { x: doorX, y: doorY, w: 34, h: 48 },
      checkpoints: checkpoints.length > 0 ? checkpoints : undefined,
      platforms,
      hazards,
      traps,
    });
  }

  return levels;
}
