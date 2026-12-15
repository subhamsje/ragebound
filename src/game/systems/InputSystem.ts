export interface InputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  restartPressed: boolean;
  pausePressed: boolean;
}

export class InputSystem {
  private keys = new Set<string>();
  private touchLeft = false;
  private touchRight = false;
  private touchJump = false;

  private prevJump = false;
  private prevRestart = false;
  private prevPause = false;

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;

  constructor() {
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onBlurBound = this.resetAll.bind(this);

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
  }

  private handleKeyDown(e: KeyboardEvent) {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    this.keys.add(code);
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  public resetAll() {
    this.keys.clear();
    this.touchLeft = false;
    this.touchRight = false;
    this.touchJump = false;
  }

  public setTouchLeft(active: boolean) {
    this.touchLeft = active;
  }

  public setTouchRight(active: boolean) {
    this.touchRight = active;
  }

  public setTouchJump(active: boolean) {
    this.touchJump = active;
  }

  public poll(): InputState {
    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.touchLeft;
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD') || this.touchRight;
    const jumpHeld =
      this.keys.has('Space') ||
      this.keys.has('ArrowUp') ||
      this.keys.has('KeyW') ||
      this.touchJump;

    const restartHeld = this.keys.has('KeyR');
    const pauseHeld = this.keys.has('Escape');

    const jumpPressed = jumpHeld && !this.prevJump;
    const restartPressed = restartHeld && !this.prevRestart;
    const pausePressed = pauseHeld && !this.prevPause;

    this.prevJump = jumpHeld;
    this.prevRestart = restartHeld;
    this.prevPause = pauseHeld;

    return {
      left,
      right,
      jumpHeld,
      jumpPressed,
      restartPressed,
      pausePressed,
    };
  }

  public destroy() {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
  }
}
