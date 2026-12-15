import type {
  CheckpointEntity,
  DoorEntity,
  HazardEntity,
  PlatformEntity,
  PlayerState,
} from '../types';
import { Camera, VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from './Camera';
import { ParticleSystem } from '../systems/ParticleSystem';

export class Renderer {
  public render(
    ctx: CanvasRenderingContext2D,
    camera: Camera,
    platforms: PlatformEntity[],
    hazards: HazardEntity[],
    door: DoorEntity,
    checkpoints: CheckpointEntity[],
    player: PlayerState,
    particles: ParticleSystem,
    time: number
  ) {
    // Clear background
    ctx.fillStyle = '#111218';
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

    const { dx, dy } = camera.getShakeOffset();
    ctx.save();
    ctx.translate(-Math.round(camera.x + dx), -Math.round(camera.y + dy));

    // Subtle background grid
    this.drawGrid(ctx, camera.x, camera.y);

    // Checkpoints
    for (const cp of checkpoints) {
      this.drawCheckpoint(ctx, cp, time);
    }

    // Exit door
    this.drawDoor(ctx, door, time);

    // Hazards
    for (const h of hazards) {
      if (!h.visible) continue;
      this.drawHazard(ctx, h, time);
    }

    // Platforms
    for (const p of platforms) {
      if (!p.visible) continue;
      this.drawPlatform(ctx, p);
    }

    // Player
    if (!player.dead) {
      this.drawPlayer(ctx, player);
    }

    // Particles
    particles.render(ctx);

    ctx.restore();
  }

  private drawGrid(ctx: CanvasRenderingContext2D, camX: number, camY: number) {
    const step = 48;
    const startX = Math.floor(camX / step) * step;
    const startY = Math.floor(camY / step) * step;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startX; x < camX + VIRTUAL_WIDTH + step; x += step) {
      ctx.moveTo(x, camY);
      ctx.lineTo(x, camY + VIRTUAL_HEIGHT);
    }
    for (let y = startY; y < camY + VIRTUAL_HEIGHT + step; y += step) {
      ctx.moveTo(camX, y);
      ctx.lineTo(camX + VIRTUAL_WIDTH, y);
    }
    ctx.stroke();
  }

  private drawPlatform(ctx: CanvasRenderingContext2D, p: PlatformEntity) {
    const shakeX = p.shakeOffset ? (Math.random() - 0.5) * p.shakeOffset : 0;
    const x = p.x + shakeX;
    const y = p.y;

    let fill = p.color || '#2b2f42';
    let topAccent = '#3e445e';

    if (p.kind === 'moving') {
      fill = '#2b3b4e';
      topAccent = '#4ea8de';
    } else if (p.kind === 'falling') {
      fill = p.triggered ? '#4a2c2a' : '#2f2d3e';
      topAccent = p.triggered ? '#ff6b6b' : '#4a4661';
    } else if (p.kind === 'disappearing') {
      fill = '#2b2f42';
      topAccent = '#3e445e';
    }

    ctx.fillStyle = fill;
    ctx.fillRect(x, y, p.w, p.h);

    ctx.fillStyle = topAccent;
    ctx.fillRect(x, y, p.w, Math.min(4, p.h));

    if (p.kind === 'moving' || p.kind === 'falling') {
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, p.w - 1, p.h - 1);
    }
  }

  private drawHazard(ctx: CanvasRenderingContext2D, h: HazardEntity, time: number) {
    if (h.kind === 'saw') {
      const cx = h.x + h.w / 2;
      const cy = h.y + h.h / 2;
      const r = Math.min(h.w, h.h) / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 8);
      ctx.fillStyle = '#ff4757';
      ctx.beginPath();
      const teeth = 8;
      for (let i = 0; i < teeth * 2; i++) {
        const angle = (i * Math.PI) / teeth;
        const rad = i % 2 === 0 ? r : r * 0.68;
        const px = Math.cos(angle) * rad;
        const py = Math.sin(angle) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#111218';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Spikes
    ctx.fillStyle = '#ff4757';
    const spikeWidth = 14;
    if (h.direction === 'up' || h.direction === 'down') {
      const count = Math.max(1, Math.floor(h.w / spikeWidth));
      const sw = h.w / count;
      for (let i = 0; i < count; i++) {
        const sx = h.x + i * sw;
        ctx.beginPath();
        if (h.direction === 'up') {
          ctx.moveTo(sx, h.y + h.h);
          ctx.lineTo(sx + sw / 2, h.y);
          ctx.lineTo(sx + sw, h.y + h.h);
        } else {
          ctx.moveTo(sx, h.y);
          ctx.lineTo(sx + sw / 2, h.y + h.h);
          ctx.lineTo(sx + sw, h.y);
        }
        ctx.closePath();
        ctx.fill();
      }
    } else {
      const count = Math.max(1, Math.floor(h.h / spikeWidth));
      const sh = h.h / count;
      for (let i = 0; i < count; i++) {
        const sy = h.y + i * sh;
        ctx.beginPath();
        if (h.direction === 'left') {
          ctx.moveTo(h.x + h.w, sy);
          ctx.lineTo(h.x, sy + sh / 2);
          ctx.lineTo(h.x + h.w, sy + sh);
        } else {
          ctx.moveTo(h.x, sy);
          ctx.lineTo(h.x + h.w, sy + sh / 2);
          ctx.lineTo(h.x, sy + sh);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  private drawDoor(ctx: CanvasRenderingContext2D, door: DoorEntity, time: number) {
    const pulse = 0.75 + Math.sin(time * 4) * 0.25;
    // Outer glow
    ctx.fillStyle = `rgba(46, 213, 115, ${0.15 * pulse})`;
    ctx.fillRect(door.x - 6, door.y - 6, door.w + 12, door.h + 12);

    // Door frame
    ctx.fillStyle = '#1e272e';
    ctx.fillRect(door.x, door.y, door.w, door.h);

    ctx.strokeStyle = '#2ed573';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(door.x + 1, door.y + 1, door.w - 2, door.h - 2);

    // Inner portal
    ctx.fillStyle = `rgba(46, 213, 115, ${0.45 + 0.25 * pulse})`;
    ctx.fillRect(door.x + 6, door.y + 6, door.w - 12, door.h - 6);

    // Handle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(door.x + door.w - 10, door.y + door.h / 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawCheckpoint(ctx: CanvasRenderingContext2D, cp: CheckpointEntity, time: number) {
    // Pole
    ctx.fillStyle = '#8395a7';
    ctx.fillRect(cp.x + cp.w / 2 - 2, cp.y, 4, cp.h);

    // Flag
    const wave = cp.activated ? Math.sin(time * 6) * 2 : 0;
    ctx.fillStyle = cp.activated ? '#ffd32a' : '#576574';
    ctx.beginPath();
    ctx.moveTo(cp.x + cp.w / 2 + 2, cp.y + 2);
    ctx.lineTo(cp.x + cp.w / 2 + 20, cp.y + 9 + wave);
    ctx.lineTo(cp.x + cp.w / 2 + 2, cp.y + 16);
    ctx.closePath();
    ctx.fill();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, p: PlayerState) {
    const cx = p.x + p.w / 2;
    const bottomY = p.y + p.h;

    ctx.save();
    ctx.translate(cx, p.gravityFlipped ? p.y : bottomY);
    ctx.scale(p.scaleX, p.gravityFlipped ? -p.scaleY : p.scaleY);

    // Body (turns purple if controls are reversed)
    ctx.fillStyle = p.controlsReversed ? '#a55eea' : '#ffa502';
    ctx.fillRect(-p.w / 2, -p.h, p.w, p.h);

    // Subtle highlight
    ctx.fillStyle = '#ffbe4d';
    ctx.fillRect(-p.w / 2, -p.h, p.w, 4);

    // Eyes
    const eyeOffsetX = p.facing * 4;
    ctx.fillStyle = '#111218';
    ctx.fillRect(eyeOffsetX - 5, -p.h + 8, 4, 5);
    ctx.fillRect(eyeOffsetX + 2, -p.h + 8, 4, 5);

    ctx.restore();
  }
}
