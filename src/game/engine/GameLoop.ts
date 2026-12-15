import {
  CheckpointEntity,
  DoorEntity,
  GameCallbacks,
  HazardEntity,
  LevelData,
  PlatformEntity,
  PlayerState,
} from '../types';
import { InputSystem } from '../systems/InputSystem';
import { ParticleSystem } from '../systems/ParticleSystem';
import { audioSystem } from '../systems/AudioSystem';
import { PHYSICS, rectsOverlap, updatePlayerPhysics } from './Physics';
import { Camera } from './Camera';
import { Renderer } from './Renderer';
import { TrapManager } from '../traps/TrapManager';

export class GameLoop {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private input: InputSystem;
  private particles = new ParticleSystem();
  private camera = new Camera();
  private renderer = new Renderer();
  private callbacks: GameCallbacks;

  private level!: LevelData;
  private platforms: PlatformEntity[] = [];
  private hazards: HazardEntity[] = [];
  private door!: DoorEntity;
  private checkpoints: CheckpointEntity[] = [];
  private player!: PlayerState;
  private trapManager!: TrapManager;

  private activeSpawn = { x: 0, y: 0 };
  private deathsInLevel = 0;
  private levelTime = 0;
  private totalTime = 0;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private paused = false;
  private completed = false;

  private onBlurBound: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    input: InputSystem,
    callbacks: GameCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.input = input;
    this.callbacks = callbacks;

    this.onBlurBound = () => {
      if (!this.paused && !this.completed) {
        this.setPaused(true);
        this.callbacks.onPauseToggle();
      }
    };
    window.addEventListener('blur', this.onBlurBound);
  }

  public loadLevel(level: LevelData, resetDeaths = true) {
    this.level = level;
    this.activeSpawn = { x: level.spawn.x, y: level.spawn.y };
    if (resetDeaths) {
      this.deathsInLevel = 0;
    }
    this.levelTime = 0;
    this.completed = false;
    this.paused = false;

    this.checkpoints = (level.checkpoints ?? []).map((cp, idx) => ({
      ...cp,
      id: `cp-${idx}`,
      activated: false,
    }));

    this.resetEntities();
    this.camera.reset(this.player.x, this.player.y, level.width, level.height);
  }

  private resetEntities() {
    this.platforms = this.level.platforms.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      w: p.w,
      h: p.h,
      kind: p.kind ?? 'solid',
      visible: true,
      collidable: true,
      startX: p.x,
      startY: p.y,
      endX: p.endX,
      endY: p.endY,
      speed: p.speed ?? 100,
      progress: 0,
      direction: 1,
      triggered: false,
      timer: 0,
      vy: 0,
      shakeOffset: 0,
      color: p.color,
    }));

    this.hazards = this.level.hazards.map((h) => ({
      id: h.id,
      x: h.x,
      y: h.y,
      w: h.w,
      h: h.h,
      kind: h.kind ?? 'spike',
      direction: h.direction ?? 'up',
      visible: !h.initiallyHidden,
      active: !h.initiallyHidden,
      baseX: h.x,
      baseY: h.y,
    }));

    this.door = {
      ...this.level.door,
      baseX: this.level.door.x,
      baseY: this.level.door.y,
      targetX: this.level.door.x,
      targetY: this.level.door.y,
      open: true,
      movedCount: 0,
    };

    this.player = {
      x: this.activeSpawn.x,
      y: this.activeSpawn.y,
      w: 24,
      h: 28,
      vx: 0,
      vy: 0,
      onGround: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      facing: 1,
      dead: false,
      deathTimer: 0,
      scaleX: 1,
      scaleY: 1,
      spawnX: this.activeSpawn.x,
      spawnY: this.activeSpawn.y,
    };

    this.trapManager = new TrapManager(this.level.traps);
    this.particles.clear();
  }

  public restartLevel() {
    this.completed = false;
    this.paused = false;
    this.resetEntities();
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (!paused) {
      this.lastTimestamp = performance.now();
    }
  }

  public start() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.05);

      const inputState = this.input.poll();
      if (inputState.pausePressed && !this.completed) {
        this.callbacks.onPauseToggle();
      }
      if (inputState.restartPressed && !this.paused && !this.completed) {
        this.restartLevel();
      }

      if (!this.paused && !this.completed) {
        this.accumulator += dt;
        while (this.accumulator >= PHYSICS.FIXED_DT) {
          this.fixedUpdate(PHYSICS.FIXED_DT, inputState);
          this.accumulator -= PHYSICS.FIXED_DT;
        }
      }

      this.renderer.render(
        this.ctx,
        this.camera,
        this.platforms,
        this.hazards,
        this.door,
        this.checkpoints,
        this.player,
        this.particles,
        this.totalTime
      );

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private fixedUpdate(dt: number, inputState: ReturnType<InputSystem['poll']>) {
    this.totalTime += dt;
    this.levelTime += dt;

    // Handle death respawn timer
    if (this.player.dead) {
      this.player.deathTimer -= dt;
      this.particles.update(dt);
      this.camera.update(
        this.player.x,
        this.player.y,
        this.level.width,
        this.level.height,
        dt
      );
      if (this.player.deathTimer <= 0) {
        this.resetEntities();
      }
      return;
    }

    // Update moving & falling platforms
    this.updatePlatforms(dt);

    // Update door movement (for move_door trap)
    this.door.x += (this.door.targetX - this.door.x) * Math.min(1, dt * 14);
    this.door.y += (this.door.targetY - this.door.y) * Math.min(1, dt * 14);

    // Update traps
    this.trapManager.update(
      dt,
      this.player,
      this.platforms,
      this.hazards,
      this.door,
      () => {
        audioSystem.playTrap();
        this.callbacks.onTrapTrigger();
      }
    );

    // Update player physics
    updatePlayerPhysics(
      this.player,
      inputState,
      this.platforms,
      dt,
      () => {
        audioSystem.playJump();
        this.particles.emit(
          this.player.x + this.player.w / 2,
          this.player.y + this.player.h,
          5,
          '#dfe4ea',
          90,
          300,
          3
        );
      },
      () => {
        this.particles.emit(
          this.player.x + this.player.w / 2,
          this.player.y + this.player.h,
          4,
          '#a4b0be',
          70,
          250,
          2.5
        );
      }
    );

    // Checkpoints
    for (const cp of this.checkpoints) {
      if (!cp.activated && rectsOverlap(this.player, cp)) {
        cp.activated = true;
        this.activeSpawn = { x: cp.x, y: cp.y + cp.h - this.player.h };
        audioSystem.playCheckpoint();
        this.particles.emit(cp.x + cp.w / 2, cp.y + 10, 12, '#ffd32a', 140, 200, 3.5);
        this.callbacks.onCheckpoint();
      }
    }

    // Hazard collisions (with slight forgiving hitbox)
    const playerHitbox = {
      x: this.player.x + 3,
      y: this.player.y + 3,
      w: this.player.w - 6,
      h: this.player.h - 4,
    };

    for (const h of this.hazards) {
      if (!h.active) continue;
      const hzBox = {
        x: h.x + 2,
        y: h.y + 2,
        w: Math.max(2, h.w - 4),
        h: Math.max(2, h.h - 4),
      };
      if (rectsOverlap(playerHitbox, hzBox)) {
        this.killPlayer();
        return;
      }
    }

    // Out of bounds
    if (this.player.y > this.level.height + 80) {
      this.killPlayer();
      return;
    }

    // Exit door
    if (rectsOverlap(this.player, this.door)) {
      this.completed = true;
      audioSystem.playLevelComplete();
      this.particles.emit(
        this.door.x + this.door.w / 2,
        this.door.y + this.door.h / 2,
        24,
        '#2ed573',
        200,
        220,
        4
      );
      this.callbacks.onLevelComplete(this.level.id, this.deathsInLevel, this.levelTime);
    }

    this.particles.update(dt);
    this.camera.update(
      this.player.x + this.player.w / 2,
      this.player.y + this.player.h / 2,
      this.level.width,
      this.level.height,
      dt
    );
  }

  private updatePlatforms(dt: number) {
    for (const p of this.platforms) {
      if (p.kind === 'moving' && p.endX !== undefined && p.endY !== undefined) {
        const dx = p.endX - p.startX;
        const dy = p.endY - p.startY;
        const dist = Math.hypot(dx, dy) || 1;
        const step = ((p.speed ?? 100) * dt) / dist;
        p.progress = (p.progress ?? 0) + step * (p.direction ?? 1);
        if (p.progress >= 1) {
          p.progress = 1;
          p.direction = -1;
        } else if (p.progress <= 0) {
          p.progress = 0;
          p.direction = 1;
        }
        const prevX = p.x;
        const prevY = p.y;
        p.x = p.startX + dx * p.progress;
        p.y = p.startY + dy * p.progress;

        // Carry player if standing on top
        if (
          this.player.onGround &&
          this.player.y + this.player.h <= prevY + 4 &&
          this.player.y + this.player.h >= prevY - 4 &&
          this.player.x + this.player.w > prevX &&
          this.player.x < prevX + p.w
        ) {
          this.player.x += p.x - prevX;
          this.player.y += p.y - prevY;
        }
      } else if (p.kind === 'falling' && p.triggered) {
        p.vy = (p.vy ?? 0) + 1100 * dt;
        p.y += p.vy * dt;
        p.shakeOffset = 0;
        if (p.y > this.level.height + 200) {
          p.collidable = false;
          p.visible = false;
        }
      } else if (p.triggered && p.endX !== undefined && p.endY !== undefined) {
        // One-way slide (drop_ceiling / slide_wall)
        const dx = p.endX - p.x;
        const dy = p.endY - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1) {
          const move = Math.min(dist, (p.speed ?? 380) * dt);
          p.x += (dx / dist) * move;
          p.y += (dy / dist) * move;
        } else {
          p.x = p.endX;
          p.y = p.endY;
        }
      }
    }
  }

  private killPlayer() {
    this.player.dead = true;
    this.player.deathTimer = 0.42;
    this.deathsInLevel++;
    this.camera.shake(9, 0.24);
    audioSystem.playDeath();
    this.particles.emit(
      this.player.x + this.player.w / 2,
      this.player.y + this.player.h / 2,
      22,
      '#ff4757',
      240,
      500,
      4.5
    );
    this.callbacks.onDeath(this.deathsInLevel);
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('blur', this.onBlurBound);
  }
}
