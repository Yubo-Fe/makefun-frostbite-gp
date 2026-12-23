// World rendering: a snowy dusk circuit drawn entirely with canvas
// shapes — kerbed tarmac, the frozen pond, pines, lanterns, cabins,
// gift boxes, boost pads, and eight little karts with drivers,
// exhaust flames, drift smoke and charge sparks. The camera chases
// the player with lookahead and a touch of speed zoom.

import { W, H, ROAD_HALF, PALETTE, clamp, lerp } from "./config.js";

export function cameraFor(state) {
  const p = state.player;
  const speed = Math.hypot(p.vx, p.vy);
  // Pulled back on the grid and title so the whole field and the
  // gantry fit; tighter once racing, easing out with speed.
  const zoom = state.screen === "race"
    ? lerp(1.02, 0.86, clamp(speed / 620, 0, 1))
    : 0.76;
  return {
    x: p.x + p.vx * 0.34,
    y: p.y + p.vy * 0.34,
    zoom,
  };
}

function roadPath(ctx, track, halfWidth) {
  const s = track.samples;
  ctx.beginPath();
  for (let i = 0; i <= s.length; i++) {
    const sm = s[i % s.length];
    const x = sm.x + sm.nx * halfWidth, y = sm.y + sm.ny * halfWidth;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = s.length; i >= 0; i--) {
    const sm = s[i % s.length];
    ctx.lineTo(sm.x - sm.nx * halfWidth, sm.y - sm.ny * halfWidth);
  }
  ctx.closePath();
}

function drawGround(ctx, state, cam) {
  ctx.fillStyle = PALETTE.snow;
  ctx.fillRect(0, 0, W, H);
  // Soft drifts: big pale ellipses in world space.
  ctx.save();
  applyCam(ctx, cam);
  ctx.fillStyle = PALETTE.snowShade;
  for (let i = 0; i < 46; i++) {
    const x = -500 + ((i * 613) % 2600);
    const y = -1050 + ((i * 887) % 2450);
    ctx.beginPath();
    ctx.ellipse(x, y, 150 + (i % 5) * 46, 54 + (i % 3) * 22, i * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function applyCam(ctx, cam) {
  ctx.translate(W / 2, H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
}

function drawPond(ctx, track, now) {
  const p = track.pond;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  const grad = ctx.createRadialGradient(0, 0, 30, 0, 0, p.rx);
  grad.addColorStop(0, "#d8f0fa");
  grad.addColorStop(0.75, PALETTE.ice);
  grad.addColorStop(1, "#9fd0e8");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 5;
  ctx.stroke();
  // Skate scratches and cracks.
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.ellipse(
      Math.sin(i * 2.4) * p.rx * 0.45, Math.cos(i * 1.9) * p.ry * 0.45,
      40 + i * 13, 16 + i * 5, i * 0.6, 0.3, 2.4);
    ctx.stroke();
  }
  // A painted arrow hints the shortcut line.
  ctx.fillStyle = "rgba(30,110,160,0.5)";
  ctx.save();
  ctx.rotate(0.5 + Math.sin(now / 700) * 0.03);
  ctx.beginPath();
  ctx.moveTo(90, 0); ctx.lineTo(30, -26); ctx.lineTo(30, -9);
  ctx.lineTo(-80, -9); ctx.lineTo(-80, 9); ctx.lineTo(30, 9);
  ctx.lineTo(30, 26); ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawRoad(ctx, track) {
  const s = track.samples;
  // Kerbs: alternate red/white blocks along both edges.
  for (const side of [1, -1]) {
    for (let i = 0; i < s.length; i += 4) {
      const a = s[i], b = s[(i + 4) % s.length];
      ctx.fillStyle = (i / 4) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * side * (ROAD_HALF - 2), a.y + a.ny * side * (ROAD_HALF - 2));
      ctx.lineTo(b.x + b.nx * side * (ROAD_HALF - 2), b.y + b.ny * side * (ROAD_HALF - 2));
      ctx.lineTo(b.x + b.nx * side * (ROAD_HALF + 15), b.y + b.ny * side * (ROAD_HALF + 15));
      ctx.lineTo(a.x + a.nx * side * (ROAD_HALF + 15), a.y + a.ny * side * (ROAD_HALF + 15));
      ctx.closePath();
      ctx.fill();
    }
  }
  roadPath(ctx, track, ROAD_HALF);
  ctx.fillStyle = PALETTE.tarmac;
  ctx.fill();
  // Worn racing line.
  roadPath(ctx, track, ROAD_HALF * 0.52);
  ctx.fillStyle = "rgba(255,255,255,0.045)";
  ctx.fill();
  // Centre dashes.
  ctx.strokeStyle = "rgba(255,248,220,0.75)";
  ctx.lineWidth = 5;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  for (let i = 0; i <= s.length; i++) {
    const sm = s[i % s.length];
    if (i === 0) ctx.moveTo(sm.x, sm.y); else ctx.lineTo(sm.x, sm.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // Edge lines.
  for (const side of [1, -1]) {
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= s.length; i++) {
      const sm = s[i % s.length];
      const x = sm.x + sm.nx * side * (ROAD_HALF - 6);
      const y = sm.y + sm.ny * side * (ROAD_HALF - 6);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawStartLine(ctx, track) {
  const sm = track.samples[0];
  ctx.save();
  ctx.translate(sm.x, sm.y);
  ctx.rotate(Math.atan2(sm.ty, sm.tx));
  const rows = 3, cols = 10, cellW = (ROAD_HALF * 2) / cols, cellH = 15;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? "#16181f" : "#f7f7f2";
      ctx.fillRect(-cellH * rows / 2 + r * cellH, -ROAD_HALF + c * cellW, cellH, cellW);
    }
  }
  ctx.restore();
  // Gantry: two posts and a banner over the line.
  const nx = sm.nx, ny = sm.ny;
  for (const side of [1, -1]) {
    const x = sm.x + nx * side * (ROAD_HALF + 34);
    const y = sm.y + ny * side * (ROAD_HALF + 34);
    ctx.fillStyle = "#5b4a3f";
    ctx.fillRect(x - 7, y - 7, 14, 14);
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  ctx.translate(sm.x, sm.y);
  ctx.rotate(Math.atan2(sm.ny, sm.nx));
  ctx.fillStyle = "#b3352c";
  ctx.fillRect(-ROAD_HALF - 34, -52, (ROAD_HALF + 34) * 2, 40);
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 27px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("★ FROSTBITE GP ★", 0, -31);
  ctx.restore();
}

function drawPads(ctx, state, now) {
  for (const pad of state.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(now / 160) * 0.25;
    ctx.fillStyle = `rgba(255,170,40,${0.85 * pulse})`;
    for (const off of [-34, 0, 34]) {
      ctx.beginPath();
      ctx.moveTo(off - 26, -46);
      ctx.lineTo(off + 16, 0);
      ctx.lineTo(off - 26, 46);
      ctx.lineTo(off - 8, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBoxes(ctx, state, now) {
  for (const box of state.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(now / 380 + box.phase) * 4;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(Math.sin(now / 900 + box.phase) * 0.16);
    ctx.shadowColor = "rgba(255,190,60,0.9)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#c0392b";
    ctx.fillRect(-17, -17, 34, 34);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(-17, -4, 34, 8);
    ctx.fillRect(-4, -17, 8, 34);
    ctx.strokeStyle = "rgba(90,20,10,0.55)";
    ctx.lineWidth = 2;
    ctx.strokeRect(-17, -17, 34, 34);
    ctx.fillStyle = "#fff3d6";
    ctx.font = "bold 19px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", 0, 1);
    ctx.restore();
  }
}

function drawTree(ctx, tree) {
  ctx.save();
  ctx.translate(tree.x, tree.y);
  ctx.rotate(tree.lean);
  ctx.scale(tree.s, tree.s);
  ctx.fillStyle = "rgba(120,150,190,0.35)";
  ctx.beginPath(); ctx.ellipse(7, 10, 30, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(-4, 8, 8, 16);
  for (let i = 0; i < 3; i++) {
    const w = 40 - i * 10, y = 14 - i * 24;
    ctx.fillStyle = i % 2 ? PALETTE.pine : PALETTE.pineDark;
    ctx.beginPath();
    ctx.moveTo(-w, y); ctx.lineTo(w, y); ctx.lineTo(0, y - 42);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, y - 24); ctx.lineTo(w * 0.42, y - 24);
    ctx.lineTo(0, y - 42); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawScenery(ctx, state, cam, now) {
  const { trees, lanterns, cabins, snowmen } = state.scenery;
  const view = 950 / cam.zoom;
  const near = (x, y) => Math.abs(x - cam.x) < view && Math.abs(y - cam.y) < view;
  for (const cabin of cabins) {
    if (!near(cabin.x, cabin.y)) continue;
    ctx.save();
    ctx.translate(cabin.x, cabin.y);
    ctx.rotate(cabin.rot);
    ctx.fillStyle = "#7a5638";
    ctx.fillRect(-cabin.w / 2, -44, cabin.w, 88);
    ctx.fillStyle = "#8c3b32";
    ctx.beginPath();
    ctx.moveTo(-cabin.w / 2 - 14, -38);
    ctx.lineTo(cabin.w / 2 + 14, -38);
    ctx.lineTo(cabin.w / 4, -88);
    ctx.lineTo(-cabin.w / 4, -88);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.moveTo(-cabin.w / 4 - 6, -82);
    ctx.lineTo(cabin.w / 4 + 6, -82);
    ctx.lineTo(cabin.w / 4, -92);
    ctx.lineTo(-cabin.w / 4, -92);
    ctx.closePath(); ctx.fill();
    for (const wx of [-cabin.w / 4, cabin.w / 4]) {
      ctx.fillStyle = "#ffd98a";
      ctx.fillRect(wx - 13, -16, 26, 30);
      ctx.strokeStyle = "#5b4a3f";
      ctx.lineWidth = 3;
      ctx.strokeRect(wx - 13, -16, 26, 30);
    }
    ctx.restore();
  }
  for (const tree of trees) if (near(tree.x, tree.y)) drawTree(ctx, tree);
  for (const man of snowmen) {
    if (!near(man.x, man.y)) continue;
    ctx.save();
    ctx.translate(man.x, man.y);
    ctx.scale(man.s, man.s);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(0, 8, 17, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -14, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e67e22";
    ctx.beginPath();
    ctx.moveTo(0, -14); ctx.lineTo(17, -11); ctx.lineTo(0, -9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath(); ctx.arc(-4, -18, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -18, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#b3352c";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(10, -4); ctx.stroke();
    ctx.restore();
  }
  for (const lamp of lanterns) {
    if (!near(lamp.x, lamp.y)) continue;
    const flicker = 0.82 + Math.sin(now / 240 + lamp.phase) * 0.18;
    const glow = ctx.createRadialGradient(lamp.x, lamp.y, 2, lamp.x, lamp.y, 58);
    glow.addColorStop(0, `rgba(255,190,90,${0.5 * flicker})`);
    glow.addColorStop(1, "rgba(255,190,90,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y, 58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#4a3a2c";
    ctx.fillRect(lamp.x - 3, lamp.y - 3, 6, 20);
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y - 6, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff3d6";
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y - 6, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawKart(ctx, kart, now) {
  const { body, trim, helmet } = kart.racer;
  // Smoke and sparks under the kart.
  for (const p of kart.smoke) {
    const t = (now - p.born) / p.life;
    ctx.fillStyle = p.snow
      ? `rgba(255,255,255,${0.75 * (1 - t)})`
      : `rgba(210,215,228,${0.5 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7 + t * 17, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of kart.sparks) {
    const t = (now - p.born) / p.life;
    ctx.fillStyle = p.gold
      ? `rgba(255,190,40,${1 - t})`
      : `rgba(110,200,255,${1 - t})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); ctx.fill();
  }

  ctx.save();
  ctx.translate(kart.x, kart.y);
  const spinning = now < kart.spinUntil;
  ctx.rotate(kart.heading + (spinning ? Math.sin(kart.spinAngle) * 0.6 : 0));

  // Shadow.
  ctx.fillStyle = "rgba(20,26,44,0.3)";
  ctx.beginPath(); ctx.ellipse(3, 6, 30, 19, 0, 0, Math.PI * 2); ctx.fill();

  // Boost flames.
  if (now < kart.boostUntil) {
    const fl = 26 + Math.sin(now / 28) * 9;
    for (const side of [-9, 9]) {
      const grad = ctx.createLinearGradient(-24, side, -24 - fl, side);
      grad.addColorStop(0, "#fff3b0");
      grad.addColorStop(0.45, "#ff9f2e");
      grad.addColorStop(1, "rgba(230,60,30,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-23, side - 5);
      ctx.lineTo(-23 - fl, side);
      ctx.lineTo(-23, side + 5);
      ctx.closePath(); ctx.fill();
    }
  }

  // Wheels.
  ctx.fillStyle = "#191c26";
  for (const [wx, wy] of [[15, -17], [15, 17], [-16, -18], [-16, 18]]) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.fillRect(-8, -4.5, 16, 9);
    ctx.fillStyle = "#3d4356";
    ctx.fillRect(-8, -1.6, 16, 3.2);
    ctx.fillStyle = "#191c26";
    ctx.restore();
  }
  // Body: nose, side pods, seat, spoiler.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(28, -13, 10, -14);
  ctx.lineTo(-16, -15);
  ctx.quadraticCurveTo(-26, -15, -26, -6);
  ctx.lineTo(-26, 6);
  ctx.quadraticCurveTo(-26, 15, -16, 15);
  ctx.lineTo(10, 14);
  ctx.quadraticCurveTo(28, 13, 30, 0);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(20, -7, 8, -7);
  ctx.lineTo(8, 7);
  ctx.quadraticCurveTo(20, 7, 30, 0);
  ctx.fill();
  ctx.fillStyle = body;
  ctx.fillRect(-30, -19, 7, 38);            // spoiler
  ctx.fillStyle = trim;
  ctx.fillRect(-30, -19, 7, 6);
  ctx.fillRect(-30, 13, 7, 6);
  // Seat and driver.
  ctx.fillStyle = "#232838";
  ctx.beginPath(); ctx.ellipse(-7, 0, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(-6, 0, 9.5, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = helmet;
  ctx.beginPath(); ctx.arc(-4, 0, 8.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(-12.4, -2.4, 16.8, 4.8);     // helmet stripe
  ctx.fillStyle = "rgba(20,26,44,0.85)";
  ctx.beginPath(); ctx.ellipse(2.4, 0, 3.6, 6.4, 0, 0, Math.PI * 2); ctx.fill();
  // Arms to the wheel.
  ctx.strokeStyle = body;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-4, -7); ctx.lineTo(7, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, 7); ctx.lineTo(7, 6); ctx.stroke();
  ctx.strokeStyle = "#232838";
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(9, 0, 5.6, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  // Aurora star aura / shield bubble / spin stars.
  if (now < kart.starUntil) {
    const hue = (now / 9) % 360;
    ctx.strokeStyle = `hsla(${hue}, 95%, 68%, 0.95)`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 36 + Math.sin(now / 90) * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = `hsla(${hue}, 95%, 75%, 0.9)`;
    ctx.font = "17px Georgia, serif";
    ctx.textAlign = "center";
    for (let i = 0; i < 4; i++) {
      const a = now / 300 + i * Math.PI / 2;
      ctx.fillText("★", kart.x + Math.cos(a) * 42, kart.y + Math.sin(a) * 42);
    }
  }
  if (kart.shield) {
    ctx.strokeStyle = "rgba(255,196,80,0.9)";
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 7]);
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 34, now / 500, now / 500 + Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (spinning) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = "15px Georgia, serif";
    ctx.textAlign = "center";
    for (let i = 0; i < 3; i++) {
      const a = now / 160 + i * (Math.PI * 2 / 3);
      ctx.fillText("★", kart.x + Math.cos(a) * 24, kart.y - 26 + Math.sin(a) * 6);
    }
  }
  // Name tag for rivals (the player gets a marker instead).
  ctx.font = "bold 12.5px Georgia, serif";
  ctx.textAlign = "center";
  if (kart.racer.player) {
    const bob = Math.sin(now / 260) * 3;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(kart.x - 9, kart.y - 52 + bob);
    ctx.lineTo(kart.x + 9, kart.y - 52 + bob);
    ctx.lineTo(kart.x, kart.y - 38 + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(90,55,0,0.7)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    ctx.fillStyle = "rgba(255,248,234,0.92)";
    const w = ctx.measureText(kart.racer.name).width + 12;
    ctx.beginPath();
    ctx.roundRect(kart.x - w / 2, kart.y - 50, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(kart.racer.name, kart.x, kart.y - 37.5);
  }
}

function drawSnowballs(ctx, state) {
  for (const ball of state.snowballs) {
    ctx.fillStyle = "rgba(120,150,190,0.4)";
    ctx.beginPath(); ctx.ellipse(ball.x + 3, ball.y + 6, 12, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(ball.x, ball.y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#bcd2ea";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#dcebfb";
    ctx.beginPath(); ctx.arc(ball.x - 4, ball.y - 4, 4.4, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawWorld(ctx, state, now) {
  const cam = cameraFor(state);
  drawGround(ctx, state, cam);
  ctx.save();
  applyCam(ctx, cam);
  drawPond(ctx, state.track, now);
  drawRoad(ctx, state.track);
  drawStartLine(ctx, state.track);
  drawPads(ctx, state, now);
  drawBoxes(ctx, state, now);
  drawScenery(ctx, state, cam, now);
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, now);
  drawSnowballs(ctx, state);
  ctx.restore();

  // Dusk vignette + falling snow in screen space.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, "rgba(24,32,66,0)");
  vig.addColorStop(1, "rgba(24,32,66,0.30)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (const flake of state.snowfall) {
    const y = (flake.y + now / 1000 * flake.fall) % (H + 20) - 10;
    const x = flake.x + Math.sin(now / 900 + flake.sway) * 22;
    ctx.beginPath();
    ctx.arc(x, y, flake.r, 0, Math.PI * 2);
    ctx.fill();
  }
  return cam;
}
