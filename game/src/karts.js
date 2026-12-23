// Kart physics and the rival drivers. A kart is a velocity vector
// plus a heading: grip pulls velocity toward the heading, drifting
// (or ice) loosens that grip, snow drags, boost shoves. Rivals chase
// a point on the racing line, brake for curvature, drift the
// hairpins, use their items, and rubber-band just enough to keep
// the pack honest without ever teleporting past you.

import { KART_R, ROAD_HALF, clamp, angleLerp } from "./config.js";
import { nearestOnTrack, surfaceAt } from "./track.js";

export function makeKart(racer, x, y, heading, gridIndex) {
  return {
    racer, x, y, vx: 0, vy: 0, heading,
    gridIndex, sampleIndex: 0, lateral: 0, surface: "road",
    progress: 0,          // total centreline samples travelled
    lap: 1, lapStart: 0, lapTimes: [], finished: false, finishTime: null,
    place: gridIndex + 1,
    item: null, shield: false,
    boostUntil: 0, starUntil: 0, spinUntil: 0, spinAngle: 0,
    drifting: false, driftDir: 0, driftCharge: 0,
    skill: 0.92 + gridIndex * 0.012,   // back of grid is a touch quicker
    lineOffset: (gridIndex % 3 - 1) * 34,
    wobble: gridIndex * 1.7,
    smoke: [], sparks: [],
    offTrackSince: 0,
  };
}

const TOP = 430;          // px/s on tarmac
const BOOST_TOP = 610;

export function stepKart(kart, input, track, dt, now) {
  const near = nearestOnTrack(track, kart.x, kart.y, kart.sampleIndex);
  // Progress: signed sample delta, wrapped, so the pond shortcut
  // (a forward jump) and being spun backwards both count honestly.
  const n = track.samples.length;
  let delta = near.index - kart.sampleIndex;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  kart.progress += delta;
  kart.sampleIndex = near.index;
  kart.lateral = near.lateral;
  kart.surface = surfaceAt(track, kart.x, kart.y, near);

  const spinning = now < kart.spinUntil;
  const starred = now < kart.starUntil;
  const boosting = now < kart.boostUntil || starred;

  const fx = Math.cos(kart.heading), fy = Math.sin(kart.heading);
  const fwdSpeed = kart.vx * fx + kart.vy * fy;
  const speed = Math.hypot(kart.vx, kart.vy);

  // Steering: authority grows with speed, reverses in reverse.
  if (!spinning) {
    const authority = clamp(Math.abs(fwdSpeed) / 190, 0, 1) *
      (kart.drifting ? 1.55 : 1);
    kart.heading += input.steer * 2.35 * authority * dt *
      (fwdSpeed < -8 ? -1 : 1);
  } else {
    kart.spinAngle += dt * 13;
    kart.heading += dt * 9;
  }

  // Drift: hold while steering at speed; charge tiers pay out as
  // boost on release. Blue sparks, then gold.
  const wantDrift = input.drift && Math.abs(input.steer) > 0.25 &&
    fwdSpeed > 210 && !spinning;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = Math.sign(input.steer);
    kart.driftCharge = 0;
  }
  if (kart.drifting) {
    if (!input.drift || fwdSpeed < 150 || spinning) {
      if (kart.driftCharge > 1.5) kart.boostUntil = Math.max(kart.boostUntil, now + 950);
      else if (kart.driftCharge > 0.75) kart.boostUntil = Math.max(kart.boostUntil, now + 520);
      kart.drifting = false;
      kart.driftCharge = 0;
    } else {
      kart.driftCharge += dt;
      kart.heading += kart.driftDir * 0.85 * dt;
    }
  }

  // Engine, brake, reverse.
  let top = boosting ? BOOST_TOP : TOP * (kart.racer.player ? 1 : kart.skill);
  if (kart.surface === "snow" && !starred) top = Math.min(top, 185);
  if (spinning) top = 60;
  if (input.throttle && !spinning) {
    const accel = boosting ? 560 : 340;
    if (fwdSpeed < top) {
      kart.vx += fx * accel * dt;
      kart.vy += fy * accel * dt;
    }
  }
  if (input.brake && !spinning) {
    if (fwdSpeed > 24) {
      kart.vx -= fx * 620 * dt;
      kart.vy -= fy * 620 * dt;
    } else if (fwdSpeed > -150) {
      kart.vx -= fx * 260 * dt;
      kart.vy -= fy * 260 * dt;
    }
  }

  // Grip: kill lateral velocity at a rate the surface decides.
  const nfx = Math.cos(kart.heading), nfy = Math.sin(kart.heading);
  const fwd = kart.vx * nfx + kart.vy * nfy;
  let latX = kart.vx - nfx * fwd, latY = kart.vy - nfy * fwd;
  let grip = kart.surface === "ice" ? 1.15 : kart.drifting ? 2.1 : 7.5;
  if (kart.surface === "snow") grip = 4.5;
  const keep = Math.exp(-grip * dt);
  latX *= keep; latY *= keep;
  kart.vx = nfx * fwd + latX;
  kart.vy = nfy * fwd + latY;

  // Drag toward the surface's top speed.
  const drag = kart.surface === "snow" && !starred ? 1.5
    : speed > top ? 1.1 : 0.22;
  const dk = Math.exp(-drag * dt);
  kart.vx *= dk; kart.vy *= dk;

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;

  // Particles: drift smoke and charge sparks, boost flame handled
  // by the renderer, snow spray off-track.
  if ((kart.drifting || kart.surface === "snow") && speed > 160) {
    kart.smoke.push({
      x: kart.x - nfx * 18, y: kart.y - nfy * 18,
      vx: -kart.vx * 0.12, vy: -kart.vy * 0.12,
      born: now, life: 620, snow: kart.surface === "snow",
    });
  }
  if (kart.drifting && kart.driftCharge > 0.35) {
    kart.sparks.push({
      x: kart.x - nfx * 20 + (Math.random() - 0.5) * 16,
      y: kart.y - nfy * 20 + (Math.random() - 0.5) * 16,
      born: now, life: 300, gold: kart.driftCharge > 1.5,
    });
  }
  kart.smoke = kart.smoke.filter((p) => now - p.born < p.life);
  kart.sparks = kart.sparks.filter((p) => now - p.born < p.life);
  for (const p of kart.smoke) { p.x += p.vx * dt; p.y += p.vy * dt; }

  return { fwdSpeed, speed, spinning, starred, boosting };
}

// Kart-to-kart contact: push apart, trade a little speed, and a
// starred kart sends the other one spinning.
export function collideKarts(a, b, now) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = KART_R * 1.72;
  if (d === 0 || d >= min) return null;
  const nx = dx / d, ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const impulse = -rel * 0.62;
    a.vx -= nx * impulse; a.vy -= ny * impulse;
    b.vx += nx * impulse; b.vy += ny * impulse;
  }
  const aStar = now < a.starUntil, bStar = now < b.starUntil;
  if (aStar && !bStar) return { victim: b, by: a };
  if (bStar && !aStar) return { victim: a, by: b };
  return null;
}

// Rival driving: aim at a lookahead point on their racing line,
// lift for curvature, drift when the road bends hard, and use
// items with intent (snowballs only with a target ahead).
export function aiInput(kart, track, karts, now, playerProgress) {
  const s = track.samples, n = s.length;
  const speed = Math.hypot(kart.vx, kart.vy);
  const look = Math.floor(9 + speed * 0.055);
  const target = s[(kart.sampleIndex + look) % n];
  const wob = Math.sin(now / 2600 + kart.wobble) * 22;
  const off = clamp(kart.lineOffset + wob, -ROAD_HALF + 34, ROAD_HALF - 34);
  const tx = target.x + target.nx * off;
  const ty = target.y + target.ny * off;
  const desired = Math.atan2(ty - kart.y, tx - kart.x);
  let diff = desired - kart.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  // Corner speed from the sharpest bend in the next stretch.
  let bend = 0;
  for (let k = 4; k < 30; k += 4) {
    bend = Math.max(bend, s[(kart.sampleIndex + k) % n].curve);
  }
  // Rubber-band: a rival far behind the player finds a little
  // pace, one far ahead eases off. Bounded, never silly.
  const gap = playerProgress - kart.progress;
  const band = clamp(gap / 2600, -0.045, 0.06);
  const cornerTop = (bend > 0.62 ? 235 : bend > 0.4 ? 305 : bend > 0.24 ? 375 : 470) *
    (kart.skill + band);
  const throttle = speed < cornerTop || Math.abs(diff) < 0.16;
  const brake = speed > cornerTop + 55 && Math.abs(diff) > 0.3;
  const drift = bend > 0.5 && speed > 265 && Math.abs(diff) > 0.22;

  let useItem = false;
  if (kart.item && now > kart.spinUntil) {
    if (kart.item === "cocoa" || kart.item === "aurora" || kart.item === "shield") {
      useItem = Math.abs(diff) < 0.35 && bend < 0.45;
    } else if (kart.item === "snowball") {
      useItem = karts.some((o) => o !== kart &&
        o.progress > kart.progress && o.progress - kart.progress < 26);
    }
  }
  return {
    steer: clamp(diff * 2.4, -1, 1),
    throttle, brake, drift, useItem,
  };
}

export { angleLerp };
