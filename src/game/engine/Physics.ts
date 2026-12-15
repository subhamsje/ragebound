import type { PlatformEntity, PlayerState, Rect } from '../types';
import type { InputState } from '../systems/InputSystem';

export const PHYSICS = {
  FIXED_DT: 1 / 60,
  GRAVITY: 1650,
  MAX_FALL_SPEED: 780,
  MOVE_SPEED: 270,
  GROUND_ACCEL: 2400,
  GROUND_DECEL: 2600,
  AIR_ACCEL: 1700,
  AIR_DECEL: 1100,
  JUMP_VELOCITY: -540,
  JUMP_CUT_MULTIPLIER: 0.48,
  COYOTE_TIME: 0.09,
  JUMP_BUFFER: 0.1,
};

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function updatePlayerPhysics(
  player: PlayerState,
  input: InputState,
  platforms: PlatformEntity[],
  dt: number,
  onJump: () => void,
  onLand: () => void
) {
  if (player.dead) return;

  // Horizontal movement (supports reversed controls trap)
  const rawDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const moveDir = player.controlsReversed ? -rawDir : rawDir;
  if (moveDir !== 0) {
    player.facing = moveDir as 1 | -1;
  }

  const targetVx = moveDir * PHYSICS.MOVE_SPEED;
  const accel = player.onGround
    ? moveDir !== 0
      ? PHYSICS.GROUND_ACCEL
      : PHYSICS.GROUND_DECEL
    : moveDir !== 0
      ? PHYSICS.AIR_ACCEL
      : PHYSICS.AIR_DECEL;

  if (player.vx < targetVx) {
    player.vx = Math.min(targetVx, player.vx + accel * dt);
  } else if (player.vx > targetVx) {
    player.vx = Math.max(targetVx, player.vx - accel * dt);
  }

  // Coyote time & jump buffer
  if (player.onGround) {
    player.coyoteTimer = PHYSICS.COYOTE_TIME;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  if (input.jumpPressed) {
    player.jumpBufferTimer = PHYSICS.JUMP_BUFFER;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  // Execute jump (supports flipped gravity)
  const gravSign = player.gravityFlipped ? -1 : 1;
  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vy = PHYSICS.JUMP_VELOCITY * gravSign;
    player.onGround = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.scaleX = 0.78;
    player.scaleY = 1.24;
    onJump();
  }

  // Variable jump height
  if (!input.jumpHeld && player.vy * gravSign < -120) {
    player.vy *= Math.pow(PHYSICS.JUMP_CUT_MULTIPLIER, dt * 16);
  }

  // Gravity
  player.vy = Math.max(
    -PHYSICS.MAX_FALL_SPEED,
    Math.min(PHYSICS.MAX_FALL_SPEED, player.vy + PHYSICS.GRAVITY * gravSign * dt)
  );

  // Move X and resolve collisions
  player.x += player.vx * dt;
  for (const p of platforms) {
    if (!p.collidable) continue;
    if (rectsOverlap(player, p)) {
      if (player.vx > 0) {
        player.x = p.x - player.w;
        player.vx = 0;
      } else if (player.vx < 0) {
        player.x = p.x + p.w;
        player.vx = 0;
      }
    }
  }

  // Move Y and resolve collisions
  const wasOnGround = player.onGround;
  player.onGround = false;
  player.y += player.vy * dt;

  for (const p of platforms) {
    if (!p.collidable) continue;
    if (rectsOverlap(player, p)) {
      if (player.vy > 0) {
        player.y = p.y - player.h;
        if (!player.gravityFlipped) {
          if (!wasOnGround && player.vy > 180) {
            player.scaleX = 1.22;
            player.scaleY = 0.8;
            onLand();
          }
          player.onGround = true;
        }
        player.vy = 0;
      } else if (player.vy < 0) {
        player.y = p.y + p.h;
        if (player.gravityFlipped) {
          if (!wasOnGround && Math.abs(player.vy) > 180) {
            player.scaleX = 1.22;
            player.scaleY = 0.8;
            onLand();
          }
          player.onGround = true;
        }
        player.vy = 0;
      }
    }
  }

  // Recover squash & stretch smoothly
  player.scaleX += (1 - player.scaleX) * Math.min(1, dt * 14);
  player.scaleY += (1 - player.scaleY) * Math.min(1, dt * 14);
}
