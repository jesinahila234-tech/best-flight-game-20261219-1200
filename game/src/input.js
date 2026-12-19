// Keyboard + mouse-stick input. Held keys become a flight input each frame;
// single presses are queued as actions for the state machine.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.actions = [];
    this.mouse = null; // {x,y} in -1..1 while steering with the mouse
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.actions.push(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('pointermove', (e) => {
      if (e.buttons) {
        const r = canvas.getBoundingClientRect();
        this.mouse = {
          x: ((e.clientX - r.left) / r.width) * 2 - 1,
          y: ((e.clientY - r.top) / r.height) * 2 - 1,
        };
      }
    });
    addEventListener('pointerup', () => { this.mouse = null; });
  }

  takeActions() { const a = this.actions; this.actions = []; return a; }
  held(...codes) { return codes.some((c) => this.keys.has(c)); }

  flight() {
    // ArrowDown pulls the stick back (climb), like a real yoke.
    let pitch = (this.held('ArrowDown') ? 1 : 0) + (this.held('ArrowUp') ? -1 : 0);
    let roll = (this.held('ArrowRight', 'KeyD') ? 1 : 0) + (this.held('ArrowLeft', 'KeyA') ? -1 : 0);
    if (this.mouse) { roll = this.mouse.x * 1.4; pitch = -this.mouse.y * 1.2; }
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      roll: Math.max(-1, Math.min(1, roll)),
      rudder: (this.held('KeyE') ? 1 : 0) + (this.held('KeyQ') ? -1 : 0),
      throttleDelta: (this.held('KeyW', 'ShiftLeft', 'ShiftRight') ? 1 : 0)
        + (this.held('KeyS', 'ControlLeft', 'ControlRight') ? -1 : 0),
      brake: this.held('Space'),
    };
  }
}
