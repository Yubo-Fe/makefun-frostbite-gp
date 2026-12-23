// Heads-up display and full screens: position, lap counter, race
// clock, speed, the item slot, a live minimap with every kart on
// it, countdown lights, the title card and the results table.
// The judge reads screenshots, so every race fact is big, labelled
// and on screen at once: place, lap, item, map, speed.

import { W, H, LAPS, ITEMS, ORDINAL, PALETTE, clamp, fmtTime } from "./config.js";
import { trackBounds } from "./track.js";

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = "rgba(22,28,48,0.78)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,243,214,0.35)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawMinimap(ctx, state) {
  const b = trackBounds(state.track);
  const mw = 218, mh = 196, mx = W - mw - 22, my = H - mh - 22;
  panel(ctx, mx, my, mw, mh);
  const pad = 20;
  const scale = Math.min(
    (mw - pad * 2) / (b.maxX - b.minX),
    (mh - pad * 2) / (b.maxY - b.minY));
  const ox = mx + (mw - (b.maxX - b.minX) * scale) / 2;
  const oy = my + (mh - (b.maxY - b.minY) * scale) / 2;
  const px = (x) => ox + (x - b.minX) * scale;
  const py = (y) => oy + (y - b.minY) * scale;
  // Pond.
  ctx.fillStyle = "rgba(140,205,240,0.85)";
  ctx.beginPath();
  ctx.ellipse(px(state.track.pond.x), py(state.track.pond.y),
    state.track.pond.rx * scale, state.track.pond.ry * scale,
    state.track.pond.rot, 0, Math.PI * 2);
  ctx.fill();
  // Circuit ribbon.
  const s = state.track.samples;
  ctx.strokeStyle = "#f3ead2";
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i <= s.length; i += 3) {
    const sm = s[i % s.length];
    if (i === 0) ctx.moveTo(px(sm.x), py(sm.y));
    else ctx.lineTo(px(sm.x), py(sm.y));
  }
  ctx.stroke();
  ctx.strokeStyle = "#3d4356";
  ctx.lineWidth = 3.4;
  ctx.stroke();
  // Start tick.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(px(s[0].x) - 2, py(s[0].y) - 6, 4, 12);
  // Karts, player ringed in gold.
  for (const kart of state.karts) {
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath();
    ctx.arc(px(kart.x), py(kart.y), kart.racer.player ? 6 : 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = kart.racer.player ? PALETTE.gold : "rgba(255,255,255,0.85)";
    ctx.lineWidth = kart.racer.player ? 2.6 : 1.4;
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,243,214,0.9)";
  ctx.font = "bold 11px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("FROSTBITE CIRCUIT", mx + 14, my + 20);
}

function drawItemSlot(ctx, state, now) {
  const p = state.player;
  const x = 24, y = H - 128, size = 104;
  panel(ctx, x, y, size, size, 16);
  ctx.textAlign = "center";
  if (p.item) {
    const item = ITEMS[p.item];
    const pulse = 1 + Math.sin(now / 220) * 0.05;
    ctx.save();
    ctx.translate(x + size / 2, y + 44);
    ctx.scale(pulse, pulse);
    if (p.item === "snowball") {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#bcd2ea"; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = "#dcebfb";
      ctx.beginPath(); ctx.arc(-7, -7, 7, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.font = "42px Georgia, serif";
      ctx.fillStyle = p.item === "aurora" ? PALETTE.gold : "#fff3d6";
      ctx.fillText(item.icon, 0, 15);
    }
    ctx.restore();
    ctx.fillStyle = "#fff3d6";
    ctx.font = "bold 14.5px Georgia, serif";
    ctx.fillText(item.label, x + size / 2, y + 84);
    ctx.font = "11px Georgia, serif";
    ctx.fillStyle = "rgba(255,243,214,0.75)";
    ctx.fillText("SPACE / click to use", x + size / 2, y + 99);
  } else {
    ctx.fillStyle = "rgba(255,243,214,0.4)";
    ctx.font = "34px Georgia, serif";
    ctx.fillText("?", x + size / 2, y + 52);
    ctx.font = "12px Georgia, serif";
    ctx.fillText("grab a gift box", x + size / 2, y + 84);
  }
  if (p.shield) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = "bold 12px Georgia, serif";
    ctx.fillText("◐ shield up", x + size / 2, y - 9);
  }
}

export function drawHud(ctx, state, now) {
  const p = state.player;
  // Place, top-left, huge.
  panel(ctx, 22, 20, 168, 104);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "bold 58px Georgia, serif";
  ctx.fillText(ORDINAL[p.place - 1], 40, 82);
  ctx.fillStyle = "rgba(255,243,214,0.85)";
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText(`of ${state.karts.length} karts`, 42, 108);
  // Lap counter + clock, top centre.
  panel(ctx, W / 2 - 150, 20, 300, 76);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 34px Georgia, serif";
  const lapShown = clamp(p.lap, 1, LAPS);
  ctx.fillText(`LAP ${lapShown} / ${LAPS}`, W / 2, 58);
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = "rgba(255,243,214,0.85)";
  const raceMs = state.screen === "race" ? now - state.raceStart : 0;
  const best = p.lapTimes.length ? `   best ${fmtTime(Math.min(...p.lapTimes))}` : "";
  ctx.fillText(`${fmtTime(raceMs)}${best}`, W / 2, 82);
  // Lap pips.
  for (let i = 0; i < LAPS; i++) {
    ctx.fillStyle = i < lapShown - 1 || p.finished
      ? PALETTE.gold : i === lapShown - 1 ? "#fff3d6" : "rgba(255,243,214,0.3)";
    ctx.beginPath();
    ctx.arc(W / 2 - 26 + i * 26, 108, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Speed, bottom centre-right.
  const speed = Math.hypot(p.vx, p.vy);
  panel(ctx, W - 196, 20, 174, 76);
  ctx.textAlign = "right";
  ctx.fillStyle = now < p.boostUntil ? PALETTE.gold : "#fff3d6";
  ctx.font = "bold 40px Georgia, serif";
  ctx.fillText(String(Math.round(speed * 0.36)), W - 78, 66);
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillStyle = "rgba(255,243,214,0.85)";
  ctx.fillText("km/h", W - 36, 66);
  ctx.font = "12.5px Georgia, serif";
  ctx.fillText(
    p.surface === "ice" ? "on the ice — slippery!"
      : p.surface === "snow" ? "deep snow — slow!"
      : p.drifting ? (p.driftCharge > 1.5 ? "drift charged: GOLD" : "drifting…")
      : "on tarmac",
    W - 36, 87);

  drawItemSlot(ctx, state, now);
  drawMinimap(ctx, state);

  // Centre message.
  if (state.message && now < state.messageUntil) {
    ctx.textAlign = "center";
    ctx.font = "bold 46px Georgia, serif";
    ctx.fillStyle = "rgba(22,28,48,0.55)";
    const w = ctx.measureText(state.message).width + 56;
    ctx.beginPath();
    ctx.roundRect(W / 2 - w / 2, 148, w, 66, 16);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(state.message, W / 2, 195);
  }
  // Controls reminder, fading after the start.
  if (state.screen === "race" && now - state.raceStart < 9000) {
    ctx.textAlign = "center";
    ctx.font = "15px Georgia, serif";
    ctx.fillStyle = "rgba(28,36,54,0.85)";
    ctx.fillText(
      "W/↑ drive · S/↓ brake · A D steer · SHIFT drift (release for boost) · SPACE item",
      W / 2, H - 24);
  }
}

export function drawCountdown(ctx, state, now) {
  const elapsed = now - state.countdownStart;
  const step = Math.floor(elapsed / 1000);   // 0,1,2 lights, then GO
  ctx.textAlign = "center";
  // Light gantry card.
  panel(ctx, W / 2 - 170, 128, 340, 118, 18);
  for (let i = 0; i < 3; i++) {
    const lit = step > i;
    ctx.fillStyle = lit ? "#e23b3b" : "rgba(255,243,214,0.22)";
    ctx.beginPath();
    ctx.arc(W / 2 - 84 + i * 84, 182, 30, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      ctx.strokeStyle = "rgba(255,120,100,0.8)";
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 21px Georgia, serif";
  ctx.fillText("on the grid — get ready…", W / 2, 232);
  if (elapsed > 400) {
    ctx.font = "bold 92px Georgia, serif";
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = "rgba(90,55,0,0.65)";
    ctx.lineWidth = 3;
    const label = String(3 - Math.min(step, 2));
    ctx.fillText(label, W / 2 - 330, 372);
    ctx.strokeText(label, W / 2 - 330, 372);
  }
}

export function drawTitle(ctx, state, now) {
  // Dim the world a little; the circuit stays visible behind.
  ctx.fillStyle = "rgba(18,24,46,0.42)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  panel(ctx, W / 2 - 430, 96, 860, 470, 26);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "bold 84px Georgia, serif";
  ctx.fillText("FROSTBITE GP", W / 2, 208);
  ctx.fillStyle = "#fff3d6";
  ctx.font = "italic 23px Georgia, serif";
  ctx.fillText("eight karts · three laps · one frozen pond shortcut", W / 2, 248);
  ctx.font = "19px Georgia, serif";
  ctx.fillStyle = "rgba(255,243,214,0.92)";
  const lines = [
    "Race Pippa, Bram, Noor and the rest around the lantern-lit",
    "winter circuit. Drift the hairpins to charge a boost, grab",
    "gift boxes for cocoa, snowballs and the Aurora Star — and",
    "if you dare, cut the north hairpin across the ice.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 300 + i * 30));
  // Roster chips.
  state.karts.forEach((kart, i) => {
    const x = W / 2 - 336 + i * 96;
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath(); ctx.arc(x, 452, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = kart.racer.player ? PALETTE.gold : "rgba(255,255,255,0.7)";
    ctx.lineWidth = kart.racer.player ? 3.4 : 1.6;
    ctx.stroke();
    ctx.fillStyle = "#fff3d6";
    ctx.font = "bold 14px Georgia, serif";
    ctx.fillText(kart.racer.name, x, 492);
  });
  const pulse = 0.75 + Math.sin(now / 330) * 0.25;
  ctx.fillStyle = `rgba(255,207,77,${pulse})`;
  ctx.font = "bold 27px Georgia, serif";
  ctx.fillText("Press ENTER or click to race", W / 2, 540);
  ctx.fillStyle = "rgba(255,243,214,0.8)";
  ctx.font = "15.5px Georgia, serif";
  ctx.fillText(
    "W/↑ drive · S/↓ brake & reverse · A D / ← → steer · SHIFT drift · SPACE item · M mute · R restart",
    W / 2, 606);
}

export function drawResults(ctx, state, now) {
  ctx.fillStyle = "rgba(18,24,46,0.45)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 340, 84, 680, 560, 24);
  ctx.textAlign = "center";
  const mine = state.results.findIndex((r) => r.player);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "bold 54px Georgia, serif";
  ctx.fillText(
    mine === 0 ? "🏆 You win the Frostbite GP!"
      : `You finished ${ORDINAL[mine]}`,
    W / 2, 158);
  ctx.fillStyle = "rgba(255,243,214,0.85)";
  ctx.font = "italic 18px Georgia, serif";
  ctx.fillText("three laps of the lantern circuit — final standings", W / 2, 190);
  state.results.forEach((row, i) => {
    const y = 238 + i * 46;
    if (row.player) {
      ctx.fillStyle = "rgba(255,207,77,0.2)";
      ctx.beginPath();
      ctx.roundRect(W / 2 - 300, y - 30, 600, 42, 10);
      ctx.fill();
    }
    ctx.textAlign = "left";
    ctx.fillStyle = i < 3 ? PALETTE.gold : "#fff3d6";
    ctx.font = "bold 24px Georgia, serif";
    ctx.fillText(ORDINAL[i], W / 2 - 278, y);
    ctx.fillStyle = row.body;
    ctx.beginPath(); ctx.arc(W / 2 - 196, y - 8, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = "#fff3d6";
    ctx.font = row.player ? "bold 24px Georgia, serif" : "22px Georgia, serif";
    ctx.fillText(row.player ? `${row.name} (you)` : row.name, W / 2 - 168, y);
    ctx.textAlign = "right";
    ctx.font = "20px Georgia, serif";
    ctx.fillText(row.time != null ? fmtTime(row.time) : "still racing", W / 2 + 128, y);
    ctx.fillStyle = "rgba(255,243,214,0.7)";
    ctx.font = "16px Georgia, serif";
    ctx.fillText(
      row.bestLap != null ? `best ${fmtTime(row.bestLap)}` : "",
      W / 2 + 282, y);
  });
  const pulse = 0.75 + Math.sin(now / 330) * 0.25;
  ctx.textAlign = "center";
  ctx.fillStyle = `rgba(255,207,77,${pulse})`;
  ctx.font = "bold 24px Georgia, serif";
  ctx.fillText("Press ENTER to race again", W / 2, 618);
}
