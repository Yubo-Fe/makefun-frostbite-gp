// Screenshot poses (?shot=grid|race|drift|finish): deterministic
// states of the real game, used to take the entry's screenshots in
// a browser. The cover is the mid-race pack fight — track, rival
// karts, gift boxes, lap counter and item slot in one frame. Each
// pose places real karts with real physics state; nothing is
// painted on.

export function applyShot(state, name, now) {
  const s = state.track.samples;
  const n = s.length;
  const place = (kart, frac, lat, speed, progressBoost = 0) => {
    const idx = Math.floor(frac * n) % n;
    const sm = s[idx];
    kart.x = sm.x + sm.nx * lat;
    kart.y = sm.y + sm.ny * lat;
    kart.heading = Math.atan2(sm.ty, sm.tx);
    kart.vx = sm.tx * speed;
    kart.vy = sm.ty * speed;
    kart.sampleIndex = idx;
    kart.progress = idx + progressBoost;
    kart.lap = 2;
    kart.lapStart = now - 52000;
    kart.lapTimes = [58400];
  };

  if (name === "grid") {
    state.screen = "countdown";
    state.countdownStart = now - 1450;
    for (const kart of state.karts) kart.lap = 1;
    return state;
  }

  state.screen = "race";
  state.raceStart = now - 118000;

  if (name === "race") {
    // Lap 2, the pack bunched through the east sweeper, gift boxes
    // ahead, player holding a snowball in 3rd.
    place(state.karts[1], 0.205, -30, 405, n);        // Pippa leads
    place(state.karts[2], 0.198, 38, 398, n);         // Bram
    place(state.player, 0.190, -6, 412, n);           // you, 3rd
    place(state.karts[3], 0.183, -52, 390, n);
    place(state.karts[4], 0.180, 46, 386, n);
    place(state.karts[5], 0.172, -18, 378, n);
    place(state.karts[6], 0.165, 30, 370, n);
    place(state.karts[7], 0.158, -40, 362, n);
    state.player.item = "snowball";
    state.player.place = 3;
    state.message = "Lap 2 of 3";
    state.messageUntil = now + 60000;
  } else if (name === "drift") {
    // Gold-charged drift out of the hairpin, boost flames lit,
    // a snowball already flying at Bram.
    place(state.karts[2], 0.545, 10, 350, n);
    place(state.player, 0.531, -34, 438, n);
    place(state.karts[1], 0.560, -44, 372, n);
    place(state.karts[3], 0.518, 40, 344, n);
    place(state.karts[4], 0.508, -16, 336, n);
    place(state.karts[5], 0.496, 34, 328, n);
    place(state.karts[6], 0.486, -38, 320, n);
    place(state.karts[7], 0.476, 12, 312, n);
    const p = state.player;
    p.drifting = true;
    p.driftCharge = 1.8;
    p.heading += 0.42;
    p.boostUntil = now + 4000;
    p.item = "cocoa";
    p.place = 3;
    for (let i = 0; i < 26; i++) {
      p.smoke.push({
        x: p.x - Math.cos(p.heading) * (18 + i * 7) + Math.sin(i * 2.1) * 9,
        y: p.y - Math.sin(p.heading) * (18 + i * 7) + Math.cos(i * 1.7) * 9,
        vx: 0, vy: 0, born: now - i * 22, life: 900, snow: false,
      });
      p.sparks.push({
        x: p.x - Math.cos(p.heading) * (20 + i * 6) + Math.sin(i * 3.3) * 13,
        y: p.y - Math.sin(p.heading) * (20 + i * 6) + Math.cos(i * 2.9) * 13,
        born: now - i * 11, life: 420, gold: true,
      });
    }
    const bram = state.karts[2];
    state.snowballs.push({
      x: (p.x + bram.x) / 2, y: (p.y + bram.y) / 2,
      vx: bram.vx, vy: bram.vy, owner: p, born: now,
    });
    state.message = "Drift boost!";
    state.messageUntil = now + 60000;
  } else if (name === "finish") {
    // Crossing the line first under the gantry, aurora still lit,
    // the pack streaming in behind.
    place(state.player, 0.014, -8, 520, 2 * n);
    place(state.karts[1], 0.986, 36, 430, 2 * n - Math.floor(0.028 * n));
    place(state.karts[3], 0.978, -44, 424, 2 * n - Math.floor(0.036 * n));
    place(state.karts[2], 0.971, 14, 418, 2 * n - Math.floor(0.043 * n));
    place(state.karts[4], 0.963, -26, 410, 2 * n - Math.floor(0.051 * n));
    place(state.karts[5], 0.956, 44, 402, 2 * n - Math.floor(0.058 * n));
    place(state.karts[6], 0.949, -12, 396, 2 * n - Math.floor(0.065 * n));
    place(state.karts[7], 0.942, 26, 388, 2 * n - Math.floor(0.072 * n));
    for (const kart of state.karts) kart.lap = 3;
    state.player.starUntil = now + 4000;
    state.player.boostUntil = now + 4000;
    state.player.place = 1;
    state.player.item = null;
    state.message = "Final lap — you lead!";
    state.messageUntil = now + 60000;
  }
  return state;
}
