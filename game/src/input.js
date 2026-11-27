// Keyboard + mouse (+touch) input. The game reads edges (justPressed) each frame.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.justPressed = new Set();
    this.justClicked = null; // {x, y} in canvas space, consumed by the game each frame
    this.canvas = canvas;
    this.onKey = (e) => {
      const k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (!e.repeat) this.justPressed.add(k);
      this.keys.add(k);
    };
    this.onKeyUp = (e) => this.keys.delete(e.key.toLowerCase());
    this.onMouse = (e) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * canvas.width;
      const y = ((e.clientY - r.top) / r.height) * canvas.height;
      this.justClicked = { x, y };
    };
    this.onTouch = (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      const r = canvas.getBoundingClientRect();
      const x = ((t.clientX - r.left) / r.width) * canvas.width;
      const y = ((t.clientY - r.top) / r.height) * canvas.height;
      this.justClicked = { x, y };
    };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('mousedown', this.onMouse);
    canvas.addEventListener('touchstart', this.onTouch, { passive: false });
  }

  pressed(...names) {
    return names.some((n) => this.justPressed.has(n));
  }

  down(...names) {
    return names.some((n) => this.keys.has(n));
  }

  click() {
    const c = this.justClicked;
    this.justClicked = null;
    return c;
  }

  endFrame() {
    this.justPressed.clear();
  }
}
