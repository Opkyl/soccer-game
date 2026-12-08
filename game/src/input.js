// Golden Boot Derby — input: keyboard and mouse, with edge-triggered actions
// (a key pressed this frame, not held). One job: what the human is doing.
const HAS_WINDOW = typeof window !== 'undefined';

export class Input {
  constructor() {
    this.keys = new Set(); // currently held, by code ('KeyW', 'ArrowUp', ...)
    this.pressed = new Set(); // pressed since the last consume
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.mouseClicked = false; // clicked since the last consume
    this.mouseCharge = 0; // how long the button has been held, seconds
    this._chargeStart = 0;
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onMouseMove = (e) => {
      const r = e.target.getBoundingClientRect();
      this.mouseX = e.clientX - r.left;
      this.mouseY = e.clientY - r.top;
    };
    this._onMouseDown = (e) => {
      this.mouseDown = true;
      this._chargeStart = performance.now();
      if (e.button === 0) this.mouseClicked = true;
    };
    this._onMouseUp = () => {
      this.mouseDown = false;
      this.mouseCharge = 0;
    };
  }

  // Hook up the browser listeners. Call once, from main.js. Safe to call in
  // node: it does nothing without a window.
  attach(canvas) {
    if (!HAS_WINDOW) return;
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
  }

  // Movement direction from WASD or the arrow keys, normalised.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    const m = Math.hypot(x, y);
    if (m > 1) {
      x /= m;
      y /= m;
    }
    return { x, y };
  }

  get sprint() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  // True once, the frame the key went down. Call every frame to drain it.
  wasPressed(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  wasClicked() {
    if (this.mouseClicked) {
      this.mouseClicked = false;
      return true;
    }
    return false;
  }

  // Charge held on the mouse button, in seconds (0 when not held).
  chargeSeconds(now) {
    if (!this.mouseDown) return 0;
    return Math.min(1, (now - this._chargeStart) / 1000);
  }

  // Clear all edge triggers, e.g. on a state change.
  clearEdges() {
    this.pressed.clear();
    this.mouseClicked = false;
  }

  // Test helpers: press and release keys without a browser.
  testDown(code) {
    if (!this.keys.has(code)) this.pressed.add(code);
    this.keys.add(code);
  }
  testUp(code) {
    this.keys.delete(code);
  }
  testMouse(x, y, down) {
    this.mouseX = x;
    this.mouseY = y;
    this.mouseDown = down;
    if (down) this.mouseClicked = true;
  }
}
