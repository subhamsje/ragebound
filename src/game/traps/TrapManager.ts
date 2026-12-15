import type {
  DoorEntity,
  HazardEntity,
  PlatformEntity,
  PlayerState,
  TrapConfig,
  TrapRuntime,
} from '../types';
import { rectsOverlap } from '../engine/Physics';

export class TrapManager {
  private traps: TrapRuntime[] = [];

  constructor(configs: TrapConfig[]) {
    this.traps = configs.map((c) => ({
      ...c,
      state: 'idle',
      timer: 0,
    }));
  }

  public update(
    dt: number,
    player: PlayerState,
    platforms: PlatformEntity[],
    hazards: HazardEntity[],
    door: DoorEntity,
    onTrapTrigger: () => void
  ) {
    if (player.dead) return;

    for (const trap of this.traps) {
      if (trap.state === 'done') continue;

      if (trap.state === 'idle') {
        if (this.checkTrigger(trap, player, platforms)) {
          trap.state = 'warning';
          trap.timer = trap.delay ?? 0;
          onTrapTrigger();
          if (trap.timer <= 0) {
            this.executeAction(trap, player, platforms, hazards, door);
            trap.state = trap.oneShot === false ? 'active' : 'done';
          }
        }
      } else if (trap.state === 'warning') {
        trap.timer -= dt;
        if (trap.timer <= 0) {
          this.executeAction(trap, player, platforms, hazards, door);
          trap.state = trap.oneShot === false ? 'active' : 'done';
        }
      } else if (trap.state === 'active') {
        this.executeAction(trap, player, platforms, hazards, door);
      }
    }
  }

  private checkTrigger(
    trap: TrapRuntime,
    player: PlayerState,
    platforms: PlatformEntity[]
  ): boolean {
    switch (trap.trigger) {
      case 'enter_zone':
      case 'proximity': {
        if (!trap.triggerZone) return false;
        return rectsOverlap(player, trap.triggerZone);
      }
      case 'step_on': {
        const plat = platforms.find((p) => p.id === trap.targetId);
        if (!plat || !plat.collidable) return false;
        const feetRect = {
          x: player.x + 2,
          y: player.y + player.h,
          w: player.w - 4,
          h: 4,
        };
        return player.onGround && rectsOverlap(feetRect, plat);
      }
      case 'jump_under': {
        if (!trap.triggerZone) return false;
        return player.vy < 0 && rectsOverlap(player, trap.triggerZone);
      }
      case 'timer': {
        return true;
      }
      default:
        return false;
    }
  }

  private executeAction(
    trap: TrapRuntime,
    player: PlayerState,
    platforms: PlatformEntity[],
    hazards: HazardEntity[],
    door: DoorEntity
  ) {
    switch (trap.action) {
      case 'emerge_spikes':
      case 'reveal_hazard': {
        const h = hazards.find((hz) => hz.id === trap.targetId);
        if (h) {
          h.visible = true;
          h.active = true;
        }
        break;
      }
      case 'disappear_platform': {
        const p = platforms.find((pl) => pl.id === trap.targetId);
        if (p) {
          p.visible = false;
          p.collidable = false;
        }
        break;
      }
      case 'fall_platform': {
        const p = platforms.find((pl) => pl.id === trap.targetId);
        if (p) {
          p.triggered = true;
          p.shakeOffset = 4;
          p.vy = 20;
        }
        break;
      }
      case 'move_door': {
        if (trap.moveTo) {
          door.targetX = trap.moveTo.x;
          door.targetY = trap.moveTo.y;
          door.movedCount++;
        }
        break;
      }
      case 'drop_ceiling':
      case 'slide_wall': {
        const p = platforms.find((pl) => pl.id === trap.targetId);
        if (p && trap.moveTo) {
          p.endX = trap.moveTo.x;
          p.endY = trap.moveTo.y;
          p.speed = trap.speed ?? 380;
          p.triggered = true;
        }
        break;
      }
      case 'activate_moving': {
        const p = platforms.find((pl) => pl.id === trap.targetId);
        if (p) {
          p.triggered = true;
        }
        break;
      }
      case 'flip_gravity': {
        player.gravityFlipped = !player.gravityFlipped;
        player.vy = 0;
        break;
      }
      case 'reverse_controls': {
        player.controlsReversed = !player.controlsReversed;
        break;
      }
    }
  }
}
