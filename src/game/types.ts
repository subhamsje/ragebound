export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PlatformKind = 'solid' | 'moving' | 'falling' | 'disappearing' | 'fake';

export interface PlatformEntity extends Rect {
  id: string;
  kind: PlatformKind;
  visible: boolean;
  collidable: boolean;
  // For moving platforms
  startX: number;
  startY: number;
  endX?: number;
  endY?: number;
  speed?: number;
  progress?: number;
  direction?: 1 | -1;
  // For falling/disappearing
  triggered?: boolean;
  timer?: number;
  vy?: number;
  shakeOffset?: number;
  color?: string;
}

export type SpikeDirection = 'up' | 'down' | 'left' | 'right';

export interface HazardEntity extends Rect {
  id: string;
  kind: 'spike' | 'saw' | 'laser';
  direction: SpikeDirection;
  visible: boolean;
  active: boolean;
  baseY: number;
  baseX: number;
  emergeOffset?: number;
}

export interface DoorEntity extends Rect {
  baseX: number;
  baseY: number;
  targetX: number;
  targetY: number;
  open: boolean;
  movedCount: number;
}

export interface CheckpointEntity extends Rect {
  id: string;
  activated: boolean;
}

export type TrapTriggerType =
  | 'proximity'
  | 'step_on'
  | 'jump_under'
  | 'enter_zone'
  | 'timer';

export type TrapActionType =
  | 'emerge_spikes'
  | 'disappear_platform'
  | 'fall_platform'
  | 'move_door'
  | 'drop_ceiling'
  | 'slide_wall'
  | 'activate_moving'
  | 'reveal_hazard'
  | 'flip_gravity'
  | 'reverse_controls';

export interface TrapConfig {
  id: string;
  trigger: TrapTriggerType;
  triggerZone?: Rect;
  targetId: string;
  action: TrapActionType;
  delay?: number; // seconds before action fires
  oneShot?: boolean;
  // Action-specific params
  moveTo?: Vec2;
  speed?: number;
  warning?: boolean;
}

export interface TrapRuntime extends TrapConfig {
  state: 'idle' | 'warning' | 'active' | 'done';
  timer: number;
}

export type DifficultyTier = 'Tutorial' | 'Deception' | 'Precision' | 'Nightmare';

export interface LevelData {
  id: number;
  name: string;
  subtitle: string;
  tier: DifficultyTier;
  width: number;
  height: number;
  spawn: Vec2;
  door: Rect;
  checkpoints?: Rect[];
  platforms: Array<{
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    kind?: PlatformKind;
    endX?: number;
    endY?: number;
    speed?: number;
    color?: string;
  }>;
  hazards: Array<{
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    kind?: 'spike' | 'saw' | 'laser';
    direction?: SpikeDirection;
    initiallyHidden?: boolean;
  }>;
  traps: TrapConfig[];
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  facing: 1 | -1;
  dead: boolean;
  deathTimer: number;
  scaleX: number;
  scaleY: number;
  spawnX: number;
  spawnY: number;
  gravityFlipped?: boolean;
  controlsReversed?: boolean;
}

export interface GameCallbacks {
  onDeath: (deathsInLevel: number) => void;
  onLevelComplete: (levelId: number, deathsInLevel: number, timeSeconds: number) => void;
  onCheckpoint: () => void;
  onTrapTrigger: () => void;
  onPauseToggle: () => void;
}
