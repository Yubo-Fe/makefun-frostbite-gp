// Keyboard and mouse input. Arrows or WASD drive, Shift drifts,
// Space (or a click) fires the held item, Enter starts and
// restarts, M mutes, R restarts mid-race. The mouse also steers:
// hold the button and the kart turns toward the pointer, for
// trackpad racers.

export class Input {
  constructor(canvas, hooks) {
    this.keys = new Set();
    this.mouseDown = false;
    this.mouseX = 0;
    this.mouseY = 0;
    this.itemQueued = false;
    this.hooks = hooks;

    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      this.keys.add(k);
      if (k === " ") this.itemQueued = true;
      if (k === "enter") hooks.onConfirm();
      if (k === "m") hooks.onMute();
      if (k === "r") hooks.onRestart();
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    canvas.addEventListener("pointerdown", (e) => {
      this.mouseDown = true;
      this.mouseX = e.offsetX;
      this.mouseY = e.offsetY;
      hooks.onPointer();
      if (hooks.isRacing()) this.itemQueued = true;
    });
    canvas.addEventListener("pointermove", (e) => {
      this.mouseX = e.offsetX;
      this.mouseY = e.offsetY;
    });
    window.addEventListener("pointerup", () => { this.mouseDown = false; });
  }

  read(playerScreenAngle) {
    const k = this.keys;
    const left = k.has("a") || k.has("arrowleft");
    const right = k.has("d") || k.has("arrowright");
    let steer = (right ? 1 : 0) - (left ? 1 : 0);
    // Mouse steering: while held, turn toward the pointer's side
    // of the kart. Keyboard always wins when both are used.
    if (steer === 0 && this.mouseDown && playerScreenAngle != null) {
      const dx = this.mouseX - 640, dy = this.mouseY - 376;
      if (Math.hypot(dx, dy) > 60) {
        let diff = Math.atan2(dy, dx) - playerScreenAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        steer = Math.max(-1, Math.min(1, diff * 1.8));
      }
    }
    const useItem = this.itemQueued;
    this.itemQueued = false;
    return {
      steer,
      throttle: k.has("w") || k.has("arrowup") || (this.mouseDown && steer !== 0),
      brake: k.has("s") || k.has("arrowdown"),
      drift: k.has("shift"),
      useItem,
    };
  }
}
