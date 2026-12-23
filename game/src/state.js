// Race state and rules: grid, countdown, laps, places, gift boxes,
// boost pads, snowballs in flight, spins, the finish and results.
// Rendering and input live elsewhere; this file only decides what
// is true, so the whole race can be simulated headlessly in tests.

import { LAPS, RACERS, ROAD_HALF, rollItem, mulberry } from "./config.js";
import { buildTrack, buildScenery } from "./track.js";
import { makeKart, stepKart, collideKarts, aiInput } from "./karts.js";

export function newRace(seed = 7) {
  const track = buildTrack();
  const scenery = buildScenery(track);
  const s = track.samples;
  const karts = RACERS.map((racer, i) => {
    // Two-wide grid behind the start line; player starts 5th, so
    // there is a pack to fight through from the first corner.
    const order = [4, 0, 1, 2, 3, 5, 6, 7][i];
    const row = Math.floor(order / 2), col = order % 2;
    const idx = ((s.length - 14 - row * 7) % s.length + s.length) % s.length;
    const sm = s[idx];
    const lat = col === 0 ? -42 : 42;
    const kart = makeKart(
      racer,
      sm.x + sm.nx * lat, sm.y + sm.ny * lat,
      Math.atan2(sm.ty, sm.tx), order);
    kart.sampleIndex = idx;
    kart.progress = idx - s.length;   // negative until the line
    return kart;
  });

  const boxes = [];
  for (const rowIdx of track.boxRows) {
    for (const lat of [-66, -22, 22, 66]) {
      const sm = s[rowIdx];
      boxes.push({
        x: sm.x + sm.nx * lat, y: sm.y + sm.ny * lat,
        active: true, respawnAt: 0, phase: boxes.length * 0.7,
      });
    }
  }
  const pads = track.pads.map((idx) => {
    const sm = s[idx];
    return { x: sm.x, y: sm.y, angle: Math.atan2(sm.ty, sm.tx), index: idx };
  });

  return {
    track, scenery, karts, boxes, pads,
    player: karts[0],
    screen: "title",            // title | countdown | race | results
    countdownStart: 0,
    raceStart: 0,
    now: 0,
    message: "", messageUntil: 0,
    snowballs: [],
    rng: mulberry(seed),
    events: [],                 // drained by main for sound
    snowfall: Array.from({ length: 170 }, (_, i) => ({
      x: (i * 173) % 1400, y: (i * 291) % 860,
      r: 1 + (i % 4) * 0.8, fall: 26 + (i % 5) * 13, sway: i * 0.37,
    })),
    muted: false,
  };
}

export function startCountdown(state, now) {
  state.screen = "countdown";
  state.countdownStart = now;
  state.events.push({ type: "countdown" });
}

function say(state, text, now, ms = 2600) {
  state.message = text;
  state.messageUntil = now + ms;
}

export function useItem(state, kart, now) {
  if (!kart.item || now < kart.spinUntil) return;
  const item = kart.item;
  kart.item = null;
  if (item === "cocoa") {
    kart.boostUntil = Math.max(kart.boostUntil, now + 2100);
  } else if (item === "aurora") {
    kart.starUntil = now + 5200;
    kart.boostUntil = Math.max(kart.boostUntil, now + 5200);
  } else if (item === "shield") {
    kart.shield = true;
  } else if (item === "snowball") {
    const sp = 760;
    state.snowballs.push({
      x: kart.x + Math.cos(kart.heading) * 30,
      y: kart.y + Math.sin(kart.heading) * 30,
      vx: Math.cos(kart.heading) * sp + kart.vx * 0.35,
      vy: Math.sin(kart.heading) * sp + kart.vy * 0.35,
      owner: kart, born: now,
    });
  }
  if (kart.racer.player) state.events.push({ type: "use", item });
}

function hitKart(state, victim, now, byPlayer) {
  if (now < victim.starUntil) return;
  if (victim.shield) {
    victim.shield = false;
    if (victim.racer.player) {
      say(state, "Lantern Shield blocked it!", now);
      state.events.push({ type: "shieldBlock" });
    }
    return;
  }
  victim.spinUntil = now + 1500;
  victim.drifting = false;
  victim.driftCharge = 0;
  victim.vx *= 0.25; victim.vy *= 0.25;
  if (victim.racer.player) {
    say(state, "Spun out!", now);
    state.events.push({ type: "spun" });
  } else if (byPlayer) {
    say(state, `${victim.racer.name} spun out!`, now);
    state.events.push({ type: "hit" });
  }
}

function updatePlaces(state) {
  const order = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((kart, i) => { kart.place = i + 1; });
  return order;
}

export function stepRace(state, playerInput, dt, now) {
  state.now = now;
  if (state.screen === "countdown") {
    const elapsed = now - state.countdownStart;
    if (elapsed >= 3400) {
      state.screen = "race";
      state.raceStart = now;
      for (const kart of state.karts) kart.lapStart = now;
      say(state, "GO!", now, 1100);
      state.events.push({ type: "go" });
    }
    return;
  }
  if (state.screen !== "race") return;

  const n = state.track.samples.length;
  for (const kart of state.karts) {
    if (kart.finished) {
      // Winners cruise a victory lap on autopilot.
      const input = aiInput(kart, state.track, state.karts, now, kart.progress);
      stepKart(kart, { ...input, throttle: true }, state.track, dt, now);
      continue;
    }
    const input = kart.racer.player
      ? playerInput
      : aiInput(kart, state.track, state.karts, now, state.player.progress);
    if (input.useItem) useItem(state, kart, now);
    stepKart(kart, input, state.track, dt, now);

    // Lap counting off total progress: crossing into a new lap's
    // worth of samples, having genuinely travelled the circuit.
    const lapNow = Math.floor(kart.progress / n) + 1;
    if (lapNow > kart.lap) {
      kart.lapTimes.push(now - kart.lapStart);
      kart.lapStart = now;
      kart.lap = lapNow;
      if (kart.lap > LAPS) {
        kart.finished = true;
        kart.finishTime = now - state.raceStart;
        if (kart.racer.player) {
          say(state, "Finish!", now, 4000);
          state.events.push({ type: "finish" });
        }
      } else if (kart.racer.player) {
        say(state,
          kart.lap === LAPS ? "Final lap!" : `Lap ${kart.lap} of ${LAPS}`,
          now);
        state.events.push({ type: "lap", lap: kart.lap });
      }
    }

    // Gift boxes.
    for (const box of state.boxes) {
      if (!box.active) {
        if (now >= box.respawnAt) box.active = true;
        continue;
      }
      const dx = kart.x - box.x, dy = kart.y - box.y;
      if (dx * dx + dy * dy < 34 * 34 && !kart.item) {
        box.active = false;
        box.respawnAt = now + 6000;
        kart.item = rollItem(kart.place, state.rng);
        if (kart.racer.player) {
          state.events.push({ type: "pickup", item: kart.item });
        }
      }
    }
    // Boost pads.
    for (const pad of state.pads) {
      const dx = kart.x - pad.x, dy = kart.y - pad.y;
      if (dx * dx + dy * dy < 52 * 52 && now >= kart.spinUntil) {
        if (now + 900 > kart.boostUntil) {
          kart.boostUntil = now + 900;
          if (kart.racer.player) state.events.push({ type: "pad" });
        }
      }
    }
  }

  // Snowballs fly straight, melt after 1.6s, spin what they touch.
  state.snowballs = state.snowballs.filter((ball) => {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (now - ball.born > 1600) return false;
    for (const kart of state.karts) {
      if (kart === ball.owner && now - ball.born < 260) continue;
      const dx = kart.x - ball.x, dy = kart.y - ball.y;
      if (dx * dx + dy * dy < 30 * 30) {
        hitKart(state, kart, now, ball.owner.racer.player);
        return false;
      }
    }
    return true;
  });

  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) {
      const hit = collideKarts(state.karts[i], state.karts[j], now);
      if (hit) hitKart(state, hit.victim, now, hit.by.racer.player);
    }
  }

  updatePlaces(state);

  // The race ends for you at your finish; rivals keep their places
  // by progress, so results are honest the moment you cross.
  if (state.player.finished && now - state.raceStart - state.player.finishTime > 2400) {
    state.screen = "results";
    state.results = updatePlaces(state).map((kart) => ({
      name: kart.racer.name,
      body: kart.racer.body,
      player: !!kart.racer.player,
      time: kart.finished ? kart.finishTime : null,
      bestLap: kart.lapTimes.length ? Math.min(...kart.lapTimes) : null,
    }));
  }
}

export { ROAD_HALF };
