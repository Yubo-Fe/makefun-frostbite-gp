// The circuit: a closed Catmull-Rom spline sampled into a centreline
// with tangents, normals and arc length. Everything else — road
// rendering, off-track checks, AI racing lines, lap timing, the
// minimap — reads from these samples. A frozen pond cuts the inside
// of the north hairpin: the shortcut is real, and so is the ice.

import { ROAD_HALF, mulberry } from "./config.js";

// Control points, clockwise from the middle of the start straight
// (south). The east side folds back on itself with a full road's
// width of snow between the two ribbons, and the north hairpin
// wraps the frozen pond.
const CONTROL = [
  [300, 800], [700, 790], [1020, 640], [1220, 320], [1140, 0],
  [860, -140], [560, -40], [360, -260], [430, -580], [760, -720],
  [1120, -640], [1340, -340], [1420, 20], [1560, 430], [1460, 800],
  [940, 1050], [420, 1095], [-160, 1035], [-360, 855],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = [];
  const n = CONTROL.length;
  const PER = 36;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < PER; j++) pts.push(catmull(p0, p1, p2, p3, j / PER));
  }
  const samples = pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    const [px, py] = pts[(i - 1 + pts.length) % pts.length];
    let tx = nx - px, ty = ny - py;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    return { x, y, tx, ty, nx: -ty, ny: tx, dist: 0, curve: 0 };
  });
  let total = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    a.seg = Math.hypot(b.x - a.x, b.y - a.y);
    a.dist = total;
    total += a.seg;
  }
  for (let i = 0; i < samples.length; i++) {
    const a = samples[(i - 6 + samples.length) % samples.length];
    const b = samples[(i + 6) % samples.length];
    samples[i].curve = Math.abs(
      Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx));
    if (samples[i].curve > Math.PI) samples[i].curve = Math.PI * 2 - samples[i].curve;
  }
  // The frozen pond inside the north hairpin (shortcut).
  const pond = { x: 620, y: -420, rx: 235, ry: 150, rot: -0.3 };
  // Boost pads on the two straights.
  const pads = [0.06, 0.38, 0.72].map((f) => Math.floor(f * samples.length));
  // Gift-box rows: three rows of four across the road.
  const boxRows = [0.18, 0.52, 0.86].map((f) => Math.floor(f * samples.length));
  return { samples, total, pond, pads, boxRows };
}

// Nearest centreline sample near a hint index (karts move smoothly,
// so a windowed search is exact and cheap). Falls back to a full
// scan when the window looks wrong, e.g. after a spin onto the pond.
export function nearestOnTrack(track, x, y, hint) {
  const s = track.samples, n = s.length;
  let best = -1, bestD = Infinity;
  const scan = (from, to) => {
    for (let k = from; k <= to; k++) {
      const i = ((k % n) + n) % n;
      const dx = x - s[i].x, dy = y - s[i].y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  };
  if (hint == null) scan(0, n - 1);
  else {
    scan(hint - 70, hint + 70);
    if (bestD > 420 * 420) { bestD = Infinity; scan(0, n - 1); }
  }
  const sm = s[best];
  const lateral = (x - sm.x) * sm.nx + (y - sm.y) * sm.ny;
  return { index: best, dist: Math.sqrt(bestD), lateral, sample: sm };
}

export function onPond(track, x, y) {
  const p = track.pond;
  const dx = x - p.x, dy = y - p.y;
  const c = Math.cos(-p.rot), s = Math.sin(-p.rot);
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return (lx * lx) / (p.rx * p.rx) + (ly * ly) / (p.ry * p.ry) <= 1;
}

// "road" | "ice" | "snow" — the surface under a point.
export function surfaceAt(track, x, y, near) {
  if (near.dist <= ROAD_HALF) return "road";
  if (onPond(track, x, y)) return "ice";
  return "snow";
}

// Scenery placed once, deterministically, clear of the road:
// pines, lanterns along the kerbs, cabins with lit windows, snowmen.
export function buildScenery(track) {
  const rng = mulberry(20261223);
  const trees = [], lanterns = [], cabins = [], snowmen = [];
  const clear = (x, y, margin) =>
    nearestOnTrack(track, x, y, null).dist > ROAD_HALF + margin &&
    !onPond(track, x, y);
  let guard = 0;
  while (trees.length < 340 && guard++ < 6000) {
    const x = -420 + rng() * 2400, y = -980 + rng() * 2280;
    if (clear(x, y, 26)) trees.push({ x, y, s: 0.5 + rng() * 0.62, lean: rng() * 0.06 - 0.03 });
  }
  const s = track.samples;
  for (let i = 0; i < s.length; i += 14) {
    const side = (i / 14) % 2 === 0 ? 1 : -1;
    lanterns.push({
      x: s[i].x + s[i].nx * side * (ROAD_HALF + 26),
      y: s[i].y + s[i].ny * side * (ROAD_HALF + 26),
      phase: rng() * Math.PI * 2,
    });
  }
  const cabinSpots = [[-260, 420], [1620, 120], [760, 420], [240, -420], [1180, -880], [420, 1180]];
  for (const [x, y] of cabinSpots) {
    if (clear(x, y, 60)) cabins.push({ x, y, rot: rng() * 0.6 - 0.3, w: 120 + rng() * 50 });
  }
  guard = 0;
  while (snowmen.length < 9 && guard++ < 800) {
    const x = -300 + rng() * 2150, y = -900 + rng() * 2100;
    if (clear(x, y, 40)) snowmen.push({ x, y, s: 0.8 + rng() * 0.5 });
  }
  return { trees, lanterns, cabins, snowmen };
}

// World bounds for the minimap.
export function trackBounds(track) {
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const s of track.samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  return { minX, minY, maxX, maxY };
}
