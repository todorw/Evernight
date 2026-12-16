/**
 * Keyboard + mouse input with pointer lock.
 *
 * Default bindings (used by the player controller / game / ui):
 *   WASD move · Mouse look · Space jump · Shift sprint · Ctrl or Alt roll
 *   LMB attack · hold LMB / F heavy attack · RMB block · R cast spell · Q cycle spell
 *   E interact · Tab or MMB lock-on · 1-4 quick items · I inventory · J journal · M map
 *   C character · K spells · Esc pause/system menu
 */
export type MouseButton = 0 | 1 | 2;

export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private released = new Set<string>();
  private mDown = new Set<number>();
  private mPressed = new Set<number>();
  private mReleased = new Set<number>();
  /** Mouse movement accumulated this frame (only while pointer locked). */
  mouseDX = 0;
  mouseDY = 0;
  wheel = 0;
  /** When false (menus, dialog, title) pointer lock is released and gameplay queries return false. */
  private gameplay = false;

  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || (this.locked && (e.code === 'Space' || e.code.startsWith('Arrow')))) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.down.delete(e.code);
      this.released.add(e.code);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (this.gameplay && !this.locked) {
        this.requestLock();
        return;
      }
      this.mDown.add(e.button);
      this.mPressed.add(e.button);
    });
    window.addEventListener('mouseup', (e) => {
      this.mDown.delete(e.button);
      this.mReleased.add(e.button);
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    window.addEventListener('wheel', (e) => {
      this.wheel += Math.sign(e.deltaY);
    }, { passive: true });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => {
      this.down.clear();
      this.mDown.clear();
    });
  }

  get locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  requestLock(): void {
    const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }

  /** Called by main.ts whenever the game mode changes. */
  setGameplay(active: boolean): void {
    this.gameplay = active;
    if (active) this.requestLock();
    else if (this.locked) document.exitPointerLock();
    this.down.clear();
    this.mDown.clear();
  }

  get gameplayActive(): boolean {
    return this.gameplay;
  }

  /** Raw key state — works in every mode (use for menus). */
  key(code: string): boolean {
    return this.down.has(code);
  }
  keyPressed(code: string): boolean {
    return this.pressed.has(code);
  }
  keyReleased(code: string): boolean {
    return this.released.has(code);
  }
  mouse(button: MouseButton): boolean {
    return this.mDown.has(button);
  }
  mousePressed(button: MouseButton): boolean {
    return this.mPressed.has(button);
  }
  mouseReleased(button: MouseButton): boolean {
    return this.mReleased.has(button);
  }

  /** Movement axes from WASD/arrows: x = strafe right, y = forward. Normalised. */
  moveAxis(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.down.has('KeyW') || this.down.has('ArrowUp')) y += 1;
    if (this.down.has('KeyS') || this.down.has('ArrowDown')) y -= 1;
    if (this.down.has('KeyD') || this.down.has('ArrowRight')) x += 1;
    if (this.down.has('KeyA') || this.down.has('ArrowLeft')) x -= 1;
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  /** Call once at the very end of each frame. */
  endFrame(): void {
    this.pressed.clear();
    this.released.clear();
    this.mPressed.clear();
    this.mReleased.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
  }
}
