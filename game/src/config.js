// Frostbite GP — shared constants: canvas, race format, kart roster,
// item table and the winter palette every renderer draws from.

export const W = 1280;
export const H = 752;
export const LAPS = 3;
export const ROAD_HALF = 96;          // half the tarmac width, world px
export const KART_R = 21;             // kart collision radius

export const RACERS = [
  { name: "You",    body: "#e23b3b", trim: "#ffd166", helmet: "#fff3d6", player: true },
  { name: "Pippa",  body: "#2e9e5b", trim: "#eaffea", helmet: "#ffe08a" },
  { name: "Bram",   body: "#3b6fe2", trim: "#cfe4ff", helmet: "#ffd166" },
  { name: "Noor",   body: "#8b4fe0", trim: "#ecd9ff", helmet: "#b8f1ff" },
  { name: "Felix",  body: "#f08c1e", trim: "#fff0d6", helmet: "#3b3b4f" },
  { name: "Wren",   body: "#17a2a2", trim: "#d6fffa", helmet: "#ffb3c7" },
  { name: "Otto",   body: "#5b4a3f", trim: "#ffd9a0", helmet: "#e23b3b" },
  { name: "Mina",   body: "#e2549e", trim: "#ffe3f1", helmet: "#c8ffd8" },
];

// Items rolled from gift boxes. Trailing racers roll stronger items,
// so a bad first lap is never the end of the race.
export const ITEMS = {
  cocoa:   { label: "Cocoa Boost",   icon: "☕", blurb: "a hot surge of speed" },
  snowball:{ label: "Snowball",      icon: "●",  blurb: "spins the first kart it hits" },
  aurora:  { label: "Aurora Star",   icon: "★",  blurb: "invincible, faster, glowing" },
  shield:  { label: "Lantern Shield",icon: "◐",  blurb: "blocks one hit" },
};

export function rollItem(place, rng) {
  const r = rng();
  if (place <= 2) return r < 0.45 ? "shield" : r < 0.8 ? "snowball" : "cocoa";
  if (place <= 5) return r < 0.4 ? "cocoa" : r < 0.75 ? "snowball" : r < 0.9 ? "shield" : "aurora";
  return r < 0.35 ? "aurora" : r < 0.75 ? "cocoa" : "snowball";
}

export const PALETTE = {
  snow: "#eef3fb",
  snowShade: "#dbe6f5",
  ice: "#bfe3f2",
  tarmac: "#3d4356",
  tarmacDark: "#343a4c",
  kerbRed: "#d64545",
  kerbWhite: "#f7f7f2",
  pine: "#1e5c46",
  pineDark: "#16452f",
  trunk: "#6b4a2f",
  lantern: "#ffb84d",
  ink: "#1c2436",
  paper: "#fff8ea",
  gold: "#ffcf4d",
};

export const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

// Deterministic RNG so scenery and screenshot poses never change.
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
export function fmtTime(ms) {
  if (ms == null) return "--:--.-";
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}.${Math.floor((ms % 1000) / 100)}`;
}
