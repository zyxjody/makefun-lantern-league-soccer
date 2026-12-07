import { VIEW, clamp } from './config.js';

const PREVENTED_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab',
]);

export class InputController {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.mouse = { x: VIEW.width * 0.72, y: VIEW.height * 0.5, inside: false };
    this.mousePressed = new Set();
    this.mouseReleased = new Set();
    this.mouseDown = new Set();

    window.addEventListener('keydown', (event) => {
      if (PREVENTED_KEYS.has(event.code)) event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
      this.released.add(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown.clear();
    });

    canvas.addEventListener('pointermove', (event) => this.updateMouse(event));
    canvas.addEventListener('pointerenter', (event) => {
      this.mouse.inside = true;
      this.updateMouse(event);
    });
    canvas.addEventListener('pointerleave', () => {
      this.mouse.inside = false;
    });
    canvas.addEventListener('pointerdown', (event) => {
      this.updateMouse(event);
      canvas.focus?.();
      this.mouseDown.add(event.button);
      this.mousePressed.add(event.button);
      event.preventDefault();
    });
    window.addEventListener('pointerup', (event) => {
      this.mouseDown.delete(event.button);
      this.mouseReleased.add(event.button);
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  updateMouse(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = clamp(((event.clientX - rect.left) / rect.width) * VIEW.width, 0, VIEW.width);
    this.mouse.y = clamp(((event.clientY - rect.top) / rect.height) * VIEW.height, 0, VIEW.height);
    this.mouse.inside = true;
  }

  axis() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    const length = Math.hypot(x, y) || 1;
    return { x: x / length, y: y / length, active: x !== 0 || y !== 0 };
  }

  get sprinting() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  wasReleased(code) {
    return this.released.has(code);
  }

  mouseWasPressed(button) {
    return this.mousePressed.has(button);
  }

  mouseWasReleased(button) {
    return this.mouseReleased.has(button);
  }

  endFrame() {
    this.pressed.clear();
    this.released.clear();
    this.mousePressed.clear();
    this.mouseReleased.clear();
  }
}
