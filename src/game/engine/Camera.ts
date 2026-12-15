export const VIRTUAL_WIDTH = 960;
export const VIRTUAL_HEIGHT = 540;

export class Camera {
  public x = 0;
  public y = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;

  public shake(intensity = 8, duration = 0.22) {
    this.shakeIntensity = intensity;
    this.shakeTimer = duration;
  }

  public update(
    targetX: number,
    targetY: number,
    levelWidth: number,
    levelHeight: number,
    dt: number
  ) {
    const desiredX = targetX - VIRTUAL_WIDTH * 0.42;
    const desiredY = targetY - VIRTUAL_HEIGHT * 0.55;

    const maxX = Math.max(0, levelWidth - VIRTUAL_WIDTH);
    const maxY = Math.max(0, levelHeight - VIRTUAL_HEIGHT);

    const clampedX = Math.max(0, Math.min(maxX, desiredX));
    const clampedY = Math.max(0, Math.min(maxY, desiredY));

    const smooth = Math.min(1, dt * 10);
    this.x += (clampedX - this.x) * smooth;
    this.y += (clampedY - this.y) * smooth;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
  }

  public getShakeOffset(): { dx: number; dy: number } {
    if (this.shakeTimer <= 0) return { dx: 0, dy: 0 };
    const mag = this.shakeIntensity * (this.shakeTimer / 0.22);
    return {
      dx: (Math.random() - 0.5) * 2 * mag,
      dy: (Math.random() - 0.5) * 2 * mag,
    };
  }

  public reset(targetX: number, targetY: number, levelWidth: number, levelHeight: number) {
    const maxX = Math.max(0, levelWidth - VIRTUAL_WIDTH);
    const maxY = Math.max(0, levelHeight - VIRTUAL_HEIGHT);
    this.x = Math.max(0, Math.min(maxX, targetX - VIRTUAL_WIDTH * 0.42));
    this.y = Math.max(0, Math.min(maxY, targetY - VIRTUAL_HEIGHT * 0.55));
    this.shakeTimer = 0;
  }
}
