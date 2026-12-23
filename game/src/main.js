// Frostbite GP — entry point. Fixed-step simulation (120 Hz) so
// physics feels the same on every display, rendering each frame,
// sound events drained from the race state, and the title /
// countdown / race / results flow. ?shot= poses freeze a
// deterministic frame for the entry's screenshots.

import { W, H } from "./config.js";
import { newRace, startCountdown, stepRace } from "./state.js";
import { drawWorld } from "./render.js";
import { drawHud, drawCountdown, drawTitle, drawResults } from "./hud.js";
import { Input } from "./input.js";
import { SoundBank } from "./audio.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const sound = new SoundBank();

let state = newRace();
const shotName = new URLSearchParams(location.search).get("shot");
const shotAt = performance.now();
if (shotName) applyShot(state, shotName, shotAt);

function freshRace(autoStart) {
  const muted = state.muted;
  state = newRace(Math.floor(Math.random() * 1e9));
  state.muted = muted;
  if (autoStart) startCountdown(state, performance.now());
}

const input = new Input(canvas, {
  isRacing: () => state.screen === "race",
  onPointer: () => {
    sound.ensure();
    if (state.screen === "title" || state.screen === "results") {
      freshRace(true);
    }
  },
  onConfirm: () => {
    sound.ensure();
    if (state.screen === "title" || state.screen === "results") {
      freshRace(true);
    }
  },
  onMute: () => {
    state.muted = !state.muted;
    sound.muted = state.muted;
  },
  onRestart: () => {
    if (state.screen === "race" || state.screen === "countdown") {
      freshRace(true);
    }
  },
});

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;

function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = shotName ? shotAt : nowMs;
  let dt = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;

  if (!shotName) {
    accumulator += dt;
    while (accumulator >= STEP) {
      const playerInput = input.read(state.player.heading);
      stepRace(state, playerInput, STEP, now);
      accumulator -= STEP;
    }
    for (const event of state.events.splice(0)) sound.play(event);
    if (state.screen === "race" || state.screen === "countdown") {
      sound.startEngine();
      const speed = Math.hypot(state.player.vx, state.player.vy);
      sound.engineAt(Math.min(1, speed / 610), state.screen === "race");
    } else {
      sound.engineAt(0, false);
    }
  }

  drawWorld(ctx, state, now);
  if (state.screen === "title") {
    drawTitle(ctx, state, now);
  } else if (state.screen === "countdown") {
    drawHud(ctx, state, now);
    drawCountdown(ctx, state, now);
  } else if (state.screen === "race") {
    drawHud(ctx, state, now);
  } else if (state.screen === "results") {
    drawHud(ctx, state, now);
    drawResults(ctx, state, now);
  }
  if (state.muted) {
    ctx.fillStyle = "rgba(255,243,214,0.85)";
    ctx.font = "bold 14px Georgia, serif";
    ctx.textAlign = "right";
    ctx.fillText("muted (M)", W - 24, H - 232);
  }
}

requestAnimationFrame(frame);
