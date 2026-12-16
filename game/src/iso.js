// Isometric diorama painting: wooden plinths, three-shaded toy buildings,
// trees, lamps, people, signs and one big landmark per shelf. Everything
// is drawn from the town data — no images, no network, system fonts only.
import { project, GRID_W, GRID_H, TILE_W, TILE_H } from './town.js';
import { makeRng } from './rng.js';

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// The scene clock: main.js advances it every frame (frozen for screenshots),
// and every living detail — flag wave, water shimmer, lamp flicker, drifting
// clouds, the windmill — reads the same instant on both panels.
let sceneT = 0;
export function setSceneTime(t) { sceneT = t; }
const sway = (phase, speed = 0.006) => Math.sin(sceneT * speed + phase);

export function panelOrigin(panel) {
  return { ox: panel.x + panel.w / 2 - 33, oy: panel.y + 84 };
}

// The play panels are taller than the virtual 618x402 scene card. Rather
// than leave empty sky, the whole model is painted 9% larger and centred,
// so every part reads bigger at thumbnail size (the anti-crush measure).
// Thumbnails keep the virtual card at 1:1.
export function sceneScale(panel) { return panel.h > 420 ? 1.09 : 1; }
export function mapScenePoint(panel, x, y) {
  const s = sceneScale(panel);
  if (s === 1) return { x: panel.x + x, y: panel.y + y };
  return {
    x: panel.x + panel.w / 2 + 8 + (x - 309) * s,
    y: panel.y + 16 + y * s,
  };
}

function poly(ctx, pts, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[1 - 1][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { rr };

const TIME_TINT = {
  dawn: 'rgba(255,183,140,0.13)', midday: 'rgba(255,255,255,0)',
  'golden hour': 'rgba(255,170,60,0.15)', dusk: 'rgba(70,60,140,0.20)',
};

export function drawScene(ctx, town, objects, realPanel, label, labelSub) {
  const theme = town.theme;
  const panel = { x: 0, y: 0, w: 618, h: 402 };
  const { ox, oy } = panelOrigin(panel);
  ctx.save();
  rr(ctx, realPanel.x, realPanel.y, realPanel.w, realPanel.h, 14);
  ctx.clip();
  // Sky fills the real panel first, then the model paints scaled.
  const skyFill = ctx.createLinearGradient(0, realPanel.y, 0, realPanel.y + realPanel.h);
  skyFill.addColorStop(0, theme.sky[0]); skyFill.addColorStop(0.55, theme.sky[1]);
  skyFill.addColorStop(1, shade(theme.ground[1], 0.92));
  ctx.fillStyle = skyFill;
  ctx.fillRect(realPanel.x, realPanel.y, realPanel.w, realPanel.h);
  const sc = sceneScale(realPanel);
  if (sc !== 1) {
    ctx.transform(sc, 0, 0, sc,
      realPanel.x + realPanel.w / 2 + 8 - 309 * sc, realPanel.y + 16);
  } else {
    ctx.translate(realPanel.x, realPanel.y);
  }

  // Workshop backdrop inside the panel: painted sky card behind the model.
  const sky = ctx.createLinearGradient(0, panel.y, 0, panel.y + panel.h);
  sky.addColorStop(0, theme.sky[0]); sky.addColorStop(0.55, theme.sky[1]);
  sky.addColorStop(1, shade(theme.ground[1], 0.92));
  ctx.fillStyle = sky; ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
  // Dusk and golden hour deepen the sky card so lamps and windows glow.
  if (town.timeOfDay === 'dusk' || town.timeOfDay === 'golden hour') {
    const deep = ctx.createLinearGradient(0, panel.y, 0, panel.y + panel.h * 0.62);
    deep.addColorStop(0, town.timeOfDay === 'dusk' ? 'rgba(48,42,110,0.42)' : 'rgba(255,138,60,0.26)');
    deep.addColorStop(1, 'rgba(48,42,110,0)');
    ctx.fillStyle = deep; ctx.fillRect(panel.x, panel.y, panel.w, panel.h * 0.62);
  }
  if (town.timeOfDay === 'dusk') {
    // Early stars pricking through.
    const starRng = makeRng('stars' + town.setIdx);
    for (let i = 0; i < 42; i++) {
      const sx2 = panel.x + starRng.next() * panel.w;
      const sy2 = panel.y + starRng.next() * panel.h * 0.34;
      ellipse(ctx, sx2, sy2, 1.3, 1.3, `rgba(255,252,230,${0.35 + starRng.next() * 0.55})`);
    }
  }

  // Sun or moon, clouds, birds, far hills.
  const dusk = town.timeOfDay === 'dusk';
  const sunX = panel.x + panel.w - 74, sunY = panel.y + 52;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 64);
  glow.addColorStop(0, dusk ? 'rgba(240,240,255,0.85)' : 'rgba(255,236,170,0.95)');
  glow.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 64, sunY - 64, 128, 128);
  ellipse(ctx, sunX, sunY, dusk ? 17 : 21, dusk ? 17 : 21, dusk ? '#f4f1de' : '#ffd94d');
  if (dusk) {
    ellipse(ctx, sunX - 5, sunY - 3, 3.4, 3.4, 'rgba(190,185,160,0.55)');
    ellipse(ctx, sunX + 6, sunY + 5, 2.6, 2.6, 'rgba(190,185,160,0.5)');
    ellipse(ctx, sunX + 3, sunY - 8, 2, 2, 'rgba(190,185,160,0.45)');
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[0.16, 0.1, 1], [0.42, 0.06, 0.75], [0.68, 0.14, 0.9], [0.88, 0.07, 0.6]]) {
    const drift = ((cx * panel.w + sceneT * 0.009 * s) % (panel.w + 180)) - 90;
    const x = panel.x + drift, y = panel.y + cy * panel.h;
    ellipse(ctx, x, y, 34 * s, 12 * s, 'rgba(255,255,255,0.85)');
    ellipse(ctx, x + 22 * s, y + 3 * s, 26 * s, 10 * s, 'rgba(255,255,255,0.8)');
    ellipse(ctx, x - 24 * s, y + 4 * s, 24 * s, 9 * s, 'rgba(255,255,255,0.75)');
  }
  ctx.strokeStyle = 'rgba(60,60,80,0.65)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  for (const b of town.birds) {
    const bx = ((b.x * panel.w + sceneT * 0.02 * b.s) % (panel.w + 60)) - 30;
    const x = panel.x + bx, y = panel.y + b.y * 130 + sway(b.x * 20, 0.004) * 4, s = 6 * b.s;
    const flap = Math.sin(sceneT * 0.02 + b.x * 40) * s * 0.55;
    ctx.beginPath();
    ctx.moveTo(x - s, y + flap); ctx.quadraticCurveTo(x - s / 2, y - s * 0.7, x, y);
    ctx.quadraticCurveTo(x + s / 2, y - s * 0.7, x + s, y + flap);
    ctx.stroke();
  }
  // Far skyline of the real town beyond the workshop window: rooftops,
  // chimneys and one spire, hazed by distance. Same on both copies.
  ctx.fillStyle = 'rgba(90,100,130,0.30)';
  const skyRng = makeRng('skyline' + town.setIdx);
  let sx = panel.x - 6;
  while (sx < panel.x + panel.w) {
    const bw = 26 + skyRng.next() * 34, bh = 22 + skyRng.next() * 42;
    const baseY = panel.y + 158;
    ctx.fillRect(sx, baseY - bh, bw, bh);
    poly(ctx, [[sx - 3, baseY - bh], [sx + bw + 3, baseY - bh], [sx + bw / 2, baseY - bh - 13]],
      'rgba(80,88,118,0.34)');
    if (skyRng.chance(0.3)) ctx.fillRect(sx + bw * 0.65, baseY - bh - 16, 5, 14);
    sx += bw + 4 + skyRng.next() * 10;
  }
  const spireX = panel.x + panel.w * (0.2 + (town.setIdx % 3) * 0.24);
  poly(ctx, [[spireX - 9, panel.y + 158], [spireX + 9, panel.y + 158],
    [spireX + 5, panel.y + 96], [spireX, panel.y + 62], [spireX - 5, panel.y + 96]],
    'rgba(80,88,118,0.38)');
  // Back hill layer, paler and higher.
  ctx.fillStyle = shade(theme.ground[1], 0.95);
  ctx.beginPath();
  ctx.moveTo(panel.x, panel.y + 138);
  for (let i = 0; i <= 8; i++) {
    ctx.lineTo(panel.x + (panel.w / 8) * i, panel.y + 112 + Math.cos(i * 1.3 + town.setIdx * 2) * 17);
  }
  ctx.lineTo(panel.x + panel.w, panel.y + 175); ctx.lineTo(panel.x, panel.y + 175);
  ctx.closePath(); ctx.globalAlpha = 0.45; ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = shade(theme.ground[1], 0.78);
  ctx.beginPath();
  ctx.moveTo(panel.x, panel.y + 150);
  for (let i = 0; i <= 8; i++) {
    ctx.lineTo(panel.x + (panel.w / 8) * i, panel.y + 128 + Math.sin(i * 1.7 + town.setIdx) * 20);
  }
  ctx.lineTo(panel.x + panel.w, panel.y + 190); ctx.lineTo(panel.x, panel.y + 190);
  ctx.closePath(); ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1;

  // --- the wooden plinth ---------------------------------------------------
  const c = [
    project(-0.85, -0.85, ox, oy), project(GRID_W - 0.15, -0.85, ox, oy),
    project(GRID_W - 0.15, GRID_H - 0.15, ox, oy), project(-0.85, GRID_H - 0.15, ox, oy),
  ];
  const depth = 30;
  poly(ctx, [[c[3].x, c[3].y], [c[2].x, c[2].y], [c[2].x, c[2].y + depth], [c[3].x, c[3].y + depth]], '#6e4525');
  poly(ctx, [[c[1].x, c[1].y], [c[2].x, c[2].y], [c[2].x, c[2].y + depth], [c[1].x, c[1].y + depth]], '#845631');
  ctx.strokeStyle = 'rgba(0,0,0,0.20)'; ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(c[3].x, c[3].y + (depth / 5) * i);
    ctx.quadraticCurveTo((c[3].x + c[2].x) / 2, (c[3].y + c[2].y) / 2 + (depth / 5) * i + 2,
      c[2].x, c[2].y + (depth / 5) * i);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c[1].x, c[1].y + (depth / 5) * i); ctx.lineTo(c[2].x, c[2].y + (depth / 5) * i);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,215,160,0.16)';
  for (let i = 0; i < 7; i++) {
    const t0 = i / 7;
    ctx.beginPath();
    ctx.moveTo(c[3].x + (c[2].x - c[3].x) * t0, c[3].y + (c[2].y - c[3].y) * t0 + 4);
    ctx.lineTo(c[3].x + (c[2].x - c[3].x) * (t0 + 0.1), c[3].y + (c[2].y - c[3].y) * (t0 + 0.1) + 9);
    ctx.stroke();
  }
  // Brass name plaque screwed to the plinth's front face.
  {
    const t0 = 0.30;
    const px = c[3].x + (c[2].x - c[3].x) * t0;
    const py = c[3].y + (c[2].y - c[3].y) * t0 + depth * 0.52;
    const ang = Math.atan2(c[2].y - c[3].y, c[2].x - c[3].x);
    ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
    rr(ctx, -52, -8, 104, 16, 3);
    const brass = ctx.createLinearGradient(0, -8, 0, 8);
    brass.addColorStop(0, '#e8c766'); brass.addColorStop(0.5, '#c9a227'); brass.addColorStop(1, '#8a6d1f');
    ctx.fillStyle = brass; ctx.fill();
    ctx.strokeStyle = 'rgba(70,50,10,0.8)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#3d2a08'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 8.5px Georgia, serif';
    ctx.fillText(town.name.toUpperCase(), 0, 0.5);
    ellipse(ctx, -47, 0, 1.8, 1.8, '#6e5510');
    ellipse(ctx, 47, 0, 1.8, 1.8, '#6e5510');
    ctx.restore();
  }
  poly(ctx, c.map((p) => [p.x, p.y]), '#a9743f');
  poly(ctx, c.map((p) => [p.x, p.y]), null, 'rgba(60,35,15,0.55)');

  // --- ground tiles ----------------------------------------------------------
  for (let gy = 0; gy < GRID_H; gy++) for (let gx = 0; gx < GRID_W; gx++) {
    const p = project(gx, gy, ox, oy);
    const hw = TILE_W / 2, hh = TILE_H / 2;
    const isPath = town.pathCells.has(gx + ',' + gy);
    const base = isPath ? theme.path : theme.ground[(gx + gy) % 2];
    poly(ctx, [[p.x, p.y - hh], [p.x + hw, p.y], [p.x, p.y + hh], [p.x - hw, p.y]], base);
    if (isPath) {
      // Cobbles: a little grid of worn stones along the street.
      for (const [dx, dy] of [[-14, 0], [0, -5], [14, 0], [-7, 5], [7, 5], [0, 0]]) {
        ellipse(ctx, p.x + dx, p.y + dy, 4.6, 2.3, 'rgba(150,120,80,0.35)');
        ellipse(ctx, p.x + dx - 1, p.y + dy - 0.8, 2.6, 1.2, 'rgba(255,250,230,0.35)');
      }
      if (gx === 5 && gy === 4) {
        // The plaza medallion where the two streets cross.
        ellipse(ctx, p.x, p.y, 21, 10.5, 'rgba(160,60,45,0.4)');
        ellipse(ctx, p.x, p.y, 14, 7, 'rgba(253,246,221,0.55)');
        ellipse(ctx, p.x, p.y, 6, 3, 'rgba(160,60,45,0.55)');
      }
    } else {
      // Grass / sand speckle, deterministic per tile.
      const hsh = ((gx * 73 + gy * 149) % 7) / 7;
      ellipse(ctx, p.x - 12 + hsh * 20, p.y + 3, 2.4, 1.2, 'rgba(0,0,0,0.10)');
      ellipse(ctx, p.x + 8 - hsh * 14, p.y - 4, 2, 1, 'rgba(255,255,255,0.16)');
    }
  }
  // Water / ice / sand apron along the front-left edge, per shelf.
  const apron = theme.id === 'arctic' ? '#bcd6ea' : theme.id === 'oasis' ? '#f2dd9e' : theme.water;
  const a1 = project(-0.7, GRID_H - 0.3, ox, oy), a2 = project(5.6, GRID_H - 0.3, ox, oy);
  ctx.globalAlpha = 0.9;
  poly(ctx, [[a1.x, a1.y], [a2.x, a2.y], [a2.x - 30, a2.y + 17], [a1.x - 30, a1.y + 17]], apron);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 7; i++) {
    const wx = a1.x + 24 + i * 52 + sway(i * 1.9, 0.003) * 5, wy = a1.y + 11 + (i % 2) * 6;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 9, wy - 3, wx + 18, wy); ctx.stroke();
  }
  if (theme.id === 'arctic') {
    // Cracks in the ice and two penguins keeping watch.
    ctx.strokeStyle = 'rgba(90,130,170,0.6)'; ctx.lineWidth = 1.1;
    for (let i = 0; i < 4; i++) {
      const cx0 = a1.x + 40 + i * 78, cy0 = a1.y + 8 + (i % 2) * 7;
      ctx.beginPath(); ctx.moveTo(cx0, cy0);
      ctx.lineTo(cx0 + 16, cy0 + 4); ctx.lineTo(cx0 + 30, cy0 + 1); ctx.stroke();
    }
    for (const [dx, dy] of [[120, 14], [150, 18]]) {
      const px = a1.x + dx, py = a1.y + dy + Math.abs(sway(dx, 0.01)) * 1.5;
      ellipse(ctx, px, py - 6, 5, 7.5, '#263238');
      ellipse(ctx, px, py - 4.5, 3, 5, '#ffffff');
      ellipse(ctx, px, py - 13, 3.6, 3.4, '#263238');
      poly(ctx, [[px + 3, py - 13], [px + 8, py - 11.5], [px + 3, py - 10.5]], '#fb8c00');
    }
  } else if (theme.id === 'oasis') {
    // Reeds and lily pads on the pond.
    ctx.strokeStyle = '#2e7d4f'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const rx = a1.x + 26 + i * 40, ry = a1.y + 15;
      ctx.beginPath(); ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + sway(i * 2.2, 0.005) * 3, ry - 9, rx + sway(i * 2.2, 0.005) * 5, ry - 16);
      ctx.stroke();
    }
    for (const [dx, dy] of [[90, 12], [210, 16], [300, 11]]) {
      ellipse(ctx, a1.x + dx, a1.y + dy, 9, 3.6, '#43a047');
      ellipse(ctx, a1.x + dx + 3, a1.y + dy - 2, 3, 2.4, '#f48fb1');
    }
  } else {
    // Two little sailboats bobbing on the harbour water.
    for (const [dx, sail, ph] of [[86, '#fdf6dd', 0], [252, theme.roofs[1], 2.4]]) {
      const bx = a1.x + dx + sway(ph, 0.0025) * 6;
      const by = a1.y + 13 + sway(ph + 1, 0.006) * 2;
      poly(ctx, [[bx - 17, by], [bx + 17, by], [bx + 11, by + 8], [bx - 11, by + 8]], '#845631');
      ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 27); ctx.stroke();
      const billow = sway(ph, 0.008) * 3;
      ctx.beginPath();
      ctx.moveTo(bx, by - 27);
      ctx.quadraticCurveTo(bx + 13 + billow, by - 14, bx + 1, by - 3);
      ctx.closePath(); ctx.fillStyle = sail; ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,35,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      poly(ctx, [[bx, by - 27], [bx - 11, by - 4], [bx, by - 4]], shade(theme.roofs[0], 1));
    }
  }

  // Hedges along the back edges of the model.
  for (let i = 0; i <= 12; i++) {
    const p1 = project(-0.45 + i * 0.82, -0.45, ox, oy);
    ellipse(ctx, p1.x, p1.y - 3, 13, 7.5, shade(theme.treeCol[0], 0.72));
    ellipse(ctx, p1.x - 3, p1.y - 6, 7, 4.5, shade(theme.treeCol[0], 0.95));
    const p2 = project(-0.45, -0.45 + i * 0.66, ox, oy);
    if (i <= 12) {
      ellipse(ctx, p2.x, p2.y - 3, 13, 7.5, shade(theme.treeCol[0], 0.78));
      ellipse(ctx, p2.x - 3, p2.y - 6, 7, 4.5, shade(theme.treeCol[0], 1.0));
    }
  }

  // Decor scatter under the objects.
  for (const d of town.decor.slice(0, 115)) {
    const p = project(d.gx, d.gy, ox, oy);
    if (d.kind === 3) {
      // A flower bed: soil patch with a cluster of blooms.
      ellipse(ctx, p.x, p.y, 8.5, 4.2, 'rgba(90,60,35,0.45)');
      for (const [dx, dy] of [[-5, -1], [0, -3], [5, -1], [-2.5, 1.5], [3, 1.5]]) {
        ellipse(ctx, p.x + dx, p.y + dy, 2.3, 1.9, d.colour);
        ellipse(ctx, p.x + dx, p.y + dy, 0.9, 0.8, '#fff8e1');
      }
    } else if (d.kind === 0) ellipse(ctx, p.x, p.y, 2.2, 1.4, d.colour);
    else if (d.kind === 1) {
      ctx.strokeStyle = shade(theme.ground[1], 0.7); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 2, p.y - 4);
      ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 2, p.y - 5); ctx.stroke();
    } else ellipse(ctx, p.x, p.y, 2.6, 1.5, 'rgba(0,0,0,0.14)');
  }

  // --- objects, back to front ------------------------------------------------
  const sorted = objects.slice().sort((a, b) => (a.gx + a.gy) - (b.gx + b.gy));
  for (const o of sorted) {
    const p = project(o.gx, o.gy, ox, oy);
    ellipse(ctx, p.x + 4, p.y + 7, 21, 7.5, 'rgba(40,30,10,0.16)');
    ellipse(ctx, p.x + 2, p.y + 6, 14, 5, 'rgba(40,30,10,0.16)');
    DRAW[o.kind](ctx, town, o, p.x, p.y);
  }

  // Bunting strung across the model's sky — same on both copies.
  drawBunting(ctx, panel, theme.roofs, town.setIdx);

  // Time-of-day wash, then a warm vignette so the model glows like a
  // lit exhibit and the panel edges fall into workshop shadow.
  ctx.fillStyle = TIME_TINT[town.timeOfDay];
  ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
  const vig = ctx.createRadialGradient(
    panel.x + panel.w / 2, panel.y + panel.h * 0.44, panel.w * 0.24,
    panel.x + panel.w / 2, panel.y + panel.h * 0.5, panel.w * 0.72);
  vig.addColorStop(0, 'rgba(255,214,140,0.10)');
  vig.addColorStop(0.62, 'rgba(255,214,140,0)');
  vig.addColorStop(1, 'rgba(43,24,4,0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
  ctx.restore();

  // Panel frame, brass corners, and the ORIGINAL / FORGERY plate.
  rr(ctx, realPanel.x, realPanel.y, realPanel.w, realPanel.h, 14);
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 3; ctx.stroke();
  rr(ctx, realPanel.x + 4, realPanel.y + 4, realPanel.w - 8, realPanel.h - 8, 11);
  ctx.strokeStyle = 'rgba(201,162,39,0.4)'; ctx.lineWidth = 1; ctx.stroke();
  for (const [cx, cy] of [[realPanel.x + 12, realPanel.y + 12], [realPanel.x + realPanel.w - 12, realPanel.y + 12],
    [realPanel.x + 12, realPanel.y + realPanel.h - 12], [realPanel.x + realPanel.w - 12, realPanel.y + realPanel.h - 12]]) {
    ellipse(ctx, cx, cy, 4.5, 4.5, '#e8c766');
    ellipse(ctx, cx - 1, cy - 1, 1.8, 1.8, '#fff3c4');
  }
  const pw = 196, px = realPanel.x + realPanel.w / 2 - pw / 2, py = realPanel.y + realPanel.h - 34;
  rr(ctx, px, py, pw, 27, 6);
  ctx.fillStyle = label === 'ORIGINAL' ? '#274d3d' : '#6e1f1f'; ctx.fill();
  ctx.strokeStyle = '#e8c766'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#fdf6dd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`◆ ${label} ◆`, realPanel.x + realPanel.w / 2, py + 10);
  ctx.font = '10px Georgia, serif'; ctx.fillStyle = '#e8d9a8';
  ctx.fillText(labelSub, realPanel.x + realPanel.w / 2, py + 21.5);
}

function drawBunting(ctx, panel, colours, seed) {
  const rng = makeRng('bunting' + seed);
  for (const [y0, sag0] of [[panel.y + 16, 30], [panel.y + 40, 24]]) {
    const sag = sag0 + sway(seed + y0, 0.004) * 2.5;
    ctx.strokeStyle = 'rgba(70,50,30,0.6)'; ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(panel.x + 6, y0);
    ctx.quadraticCurveTo(panel.x + panel.w / 2, y0 + sag * 2, panel.x + panel.w - 6, y0);
    ctx.stroke();
    for (let i = 0; i < 15; i++) {
      const t = (i + 0.5) / 15;
      const x = panel.x + 6 + (panel.w - 12) * t;
      const y = y0 + sag * 2 * 2 * t * (1 - t) * 0.5 + sag * t * (1 - t);
      poly(ctx, [[x - 8, y], [x + 8, y], [x + sway(i * 1.3 + seed, 0.009) * 2.4, y + 15]], colours[Math.floor(rng.next() * colours.length)]);
    }
  }
}

function drawBuilding(ctx, town, o, x, y) {
  const hw = 23, hh = 11.5, h = o.h;
  const top = y - h;
  // Walls: left face darker, right face mid.
  poly(ctx, [[x - hw, y - hh], [x, y], [x, top], [x - hw, top - hh]], shade(o.wall, 0.78));
  poly(ctx, [[x, y], [x + hw, y - hh], [x + hw, top - hh], [x, top]], shade(o.wall, 0.94));
  // Timber framing lines.
  ctx.strokeStyle = 'rgba(90,60,35,0.35)'; ctx.lineWidth = 1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * hw, y - hh); ctx.lineTo(x + side * hw, top - hh);
    ctx.moveTo(x, y); ctx.lineTo(x, top);
    ctx.stroke();
  }
  // Windows: two columns per face, floors up the wall; lit ones glow.
  const rng = makeRng('win' + o.winSeed);
  for (const side of [-1, 1]) {
    for (let f = 0; f < o.floors; f++) {
      for (let col = 0; col < 2; col++) {
        const u = 0.28 + col * 0.44;
        const baseY = y - 12 - f * ((h - 18) / Math.max(1, o.floors));
        const wx = x + side * hw * u;
        const wy = (side < 0 ? y - hh * (1 - u) : y - hh * u) - (y - baseY) - 0;
        const litWin = o.lit && rng.chance(0.8);
        const w2 = 5.2, h2 = 8;
        const skew = side * 2.6;
        poly(ctx, [
          [wx - w2, wy - h2], [wx + w2, wy - h2 + skew],
          [wx + w2, wy + skew], [wx - w2, wy],
        ], litWin ? '#ffd94d' : '#5d6d7e', 'rgba(70,45,25,0.7)');
        if (litWin) ellipse(ctx, wx, wy - h2 / 2, 7, 5, 'rgba(255,217,77,0.25)');
        if (o.flowers && f === 0) {
          // Window box with geraniums on the ground floor.
          poly(ctx, [[wx - w2 - 1, wy + skew * 0.4], [wx + w2 + 1, wy + skew],
            [wx + w2 + 1, wy + skew + 4], [wx - w2 - 1, wy + skew * 0.4 + 4]], '#6e4525');
          for (const fx of [-3.4, 0, 3.4]) {
            ellipse(ctx, wx + fx, wy + skew * 0.6 - 1.4, 2.1, 1.8,
              fx === 0 ? '#ef5350' : '#e91e63');
          }
        }
      }
    }
  }
  // Door on the right face.
  poly(ctx, [[x + 6, y - 3], [x + 15, y - 7.5], [x + 15, y - 24], [x + 6, y - 19.5]], '#6e4525', 'rgba(40,25,10,0.6)');
  ellipse(ctx, x + 13, y - 13, 1.4, 1.4, '#e8c766');
  // Awning over the door, striped.
  if (o.awning) {
    for (let i = 0; i < 4; i++) {
      const ax = x + 2 + i * 4.6;
      poly(ctx, [[ax, y - 25 - i * 2.3], [ax + 4.6, y - 27.3 - i * 2.3],
        [ax + 8, y - 20 - i * 2.3], [ax + 3.4, y - 17.7 - i * 2.3]],
        i % 2 ? '#fdf6dd' : o.roof);
    }
  }
  if (o.signWord) {
    ctx.save();
    ctx.translate(x - 12, y - h * 0.52);
    rr(ctx, -17, -8, 34, 15, 3);
    ctx.fillStyle = '#fdf6dd'; ctx.fill();
    ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#4a2f18'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 8.5px Georgia, serif';
    ctx.fillText(o.signWord, 0, 0.5);
    ctx.restore();
  }
  // Hip roof: two shaded slopes meeting at a ridge cap.
  const rh = 17, over = 4;
  poly(ctx, [[x - hw - over, top - hh], [x, top], [x, top - rh], [x - hw - over + 6, top - hh - rh + 4]], shade(o.roof, 0.82));
  poly(ctx, [[x, top], [x + hw + over, top - hh], [x + hw + over - 6, top - hh - rh + 4], [x, top - rh]], shade(o.roof, 1.08));
  poly(ctx, [[x - hw - over + 6, top - hh - rh + 4], [x, top - rh], [x + hw + over - 6, top - hh - rh + 4], [x, top - rh - 5]], shade(o.roof, 1.22));
  ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x - hw - over + i * 9, top - hh + i * 2);
    ctx.lineTo(x - 4 + i * 3, top - rh + 2);
    ctx.stroke();
  }
  if (o.balcony && o.floors >= 2) {
    // A little balcony on the right face: slab, railing, flower pots.
    const by = y - h * 0.52;
    poly(ctx, [[x + 3, by], [x + hw + 3, by - hh + 1], [x + hw + 6, by - hh + 5], [x + 6, by + 4]],
      '#8a6a3b');
    ctx.strokeStyle = '#4a2f18'; ctx.lineWidth = 1.3;
    for (let i = 0; i <= 5; i++) {
      const rx = x + 6 + i * ((hw - 1) / 5), ry = by + 3 - i * ((hh - 3) / 5);
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry - 8); ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x + 6, by - 5); ctx.lineTo(x + hw + 5, by - hh - 2);
    ctx.stroke();
    ellipse(ctx, x + 12, by - 3, 3, 2.4, '#ef5350');
    ellipse(ctx, x + 19, by - 6.5, 3, 2.4, '#f7c948');
  }
  if (o.dormer) {
    // Dormer window poking through the right roof slope.
    const dx = x + 10, dy = top - hh * 0.4;
    poly(ctx, [[dx - 6, dy], [dx + 6, dy - 3], [dx + 6, dy - 14], [dx - 6, dy - 11]],
      shade(o.wall, 0.96), 'rgba(70,45,25,0.6)');
    poly(ctx, [[dx - 7.5, dy - 11], [dx + 7.5, dy - 14], [dx, dy - 21]], shade(o.roof, 0.9));
    poly(ctx, [[dx - 3.4, dy - 3], [dx + 3.4, dy - 4.7], [dx + 3.4, dy - 11], [dx - 3.4, dy - 9.3]],
      o.lit ? '#ffd94d' : '#5d6d7e');
  }
  if (o.finial) {
    ctx.strokeStyle = '#8a6d1f'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(x, top - rh - 5); ctx.lineTo(x, top - rh - 13); ctx.stroke();
    ellipse(ctx, x, top - rh - 15, 3, 3, '#e8c766');
  }
  if (o.chimney) {
    const cx = x + 11, cy = top - rh + 2;
    poly(ctx, [[cx - 4, cy], [cx + 4, cy - 2], [cx + 4, cy - 13], [cx - 4, cy - 11]], '#a93226');
    // Smoke puffs rising and drifting, phased per house.
    for (let i = 0; i < 3; i++) {
      const ph = ((sceneT * 0.00022 + o.winSeed * 0.001 + i / 3) % 1);
      ellipse(ctx, cx + 2 + ph * 13, cy - 17 - ph * 17,
        3.4 + ph * 4.6, 2.6 + ph * 3.2, `rgba(255,255,255,${0.72 - ph * 0.5})`);
    }
  }
}

function drawTree(ctx, town, o, x, y) {
  const s = o.size;
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 4.5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x, y - 14 * s); ctx.stroke();
  const style = town.theme.tree;
  if (style === 'pine') {
    for (let i = 0; i < 3; i++) {
      const w = (24 - i * 6) * s, ty = y - 12 * s - i * 13 * s;
      poly(ctx, [[x - w / 2, ty], [x + w / 2, ty], [x, ty - 20 * s]], shade(o.colour, 0.85 + i * 0.14));
    }
    if (o.fruit) for (const [dx, dy] of [[-7, -22], [6, -30], [0, -42]]) ellipse(ctx, x + dx * s, y + dy * s, 2.2, 2.2, '#ef9a9a');
  } else if (style === 'palm') {
    ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.quadraticCurveTo(x + 3, y - 18 * s, x + 7, y - 32 * s); ctx.stroke();
    ctx.strokeStyle = shade(o.colour, 1); ctx.lineWidth = 3 * s;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + 7, y - 32 * s);
      ctx.quadraticCurveTo(x + 7 + Math.cos(a) * 15 * s, y - 32 * s + Math.sin(a) * 6 * s - 7,
        x + 7 + Math.cos(a) * 23 * s, y - 32 * s + Math.sin(a) * 9 * s + 4);
      ctx.stroke();
    }
    ellipse(ctx, x + 4, y - 29 * s, 3, 3, '#6e4525');
    ellipse(ctx, x + 10, y - 29 * s, 3, 3, '#845631');
  } else {
    ellipse(ctx, x - 10 * s, y - 24 * s, 13 * s, 11 * s, shade(o.colour, 0.85));
    ellipse(ctx, x + 10 * s, y - 24 * s, 13 * s, 11 * s, shade(o.colour, 0.95));
    ellipse(ctx, x, y - 36 * s, 15 * s, 13 * s, shade(o.colour, 1.1));
    ellipse(ctx, x - 5 * s, y - 40 * s, 6 * s, 4.5 * s, 'rgba(255,255,255,0.28)');
    ellipse(ctx, x - 15 * s, y - 31 * s, 8 * s, 6.5 * s, shade(o.colour, 0.92));
    ellipse(ctx, x + 15 * s, y - 32 * s, 8 * s, 6.5 * s, shade(o.colour, 1.02));
    if (o.fruit) {
      const rng = makeRng('fruit' + o.winSeed);
      for (let i = 0; i < 7; i++) {
        ellipse(ctx, x + rng.range(-14, 14) * s, y + rng.range(-44, -18) * s, 2.3, 2.3, '#e53935');
      }
    }
  }
}

function drawLamp(ctx, town, o, x, y) {
  ctx.strokeStyle = '#2e4053'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + 5); ctx.lineTo(x, y - 38); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 6, y + 6); ctx.lineTo(x + 6, y + 6); ctx.stroke();
  if (o.lit) {
    const flick = 0.88 + Math.sin(sceneT * 0.013 + o.id * 2.1) * 0.12;
    const g = ctx.createRadialGradient(x, y - 44, 2, x, y - 44, 30 * flick);
    g.addColorStop(0, `rgba(255,220,110,${0.95 * flick})`); g.addColorStop(1, 'rgba(255,220,110,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 26, y - 70, 52, 52);
  }
  poly(ctx, [[x - 6, y - 38], [x + 6, y - 38], [x + 4.5, y - 50], [x - 4.5, y - 50]],
    o.lit ? '#ffe082' : '#546e7a', '#2e4053');
  poly(ctx, [[x - 8, y - 50], [x + 8, y - 50], [x, y - 58]], '#2e4053');
  ellipse(ctx, x, y - 59, 2, 2, '#c9a227');
}

function drawPerson(ctx, town, o, x, y) {
  const d = o.dir;
  // A walking bob and swinging legs — the townsfolk are alive.
  const step = Math.sin(sceneT * 0.011 + o.id * 1.7);
  y -= Math.abs(step) * 1.7;
  ctx.strokeStyle = '#37474f'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - 8); ctx.lineTo(x - 4 * d + step * 3, y + 5);
  ctx.moveTo(x, y - 8); ctx.lineTo(x + 5 * d - step * 3, y + 5);
  ctx.stroke();
  poly(ctx, [[x - 6, y - 8], [x + 6, y - 8], [x + 4.5, y - 24], [x - 4.5, y - 24]], o.colour);
  ctx.strokeStyle = shade(o.colour, 0.8); ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 3 * d, y - 21); ctx.lineTo(x + 9 * d, y - 12);
  ctx.moveTo(x - 3 * d, y - 21); ctx.lineTo(x - 8 * d, y - 13);
  ctx.stroke();
  if (o.basket) {
    poly(ctx, [[x + 7 * d - 5, y - 12], [x + 7 * d + 5, y - 12], [x + 7 * d + 3.5, y - 4], [x + 7 * d - 3.5, y - 4]], '#b07a45');
    ellipse(ctx, x + 7 * d, y - 12.5, 5, 2, '#e53935');
  }
  // Scarf fluttering behind.
  ctx.strokeStyle = shade(o.hat, 1.15); ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 3 * d, y - 24);
  ctx.quadraticCurveTo(x - 9 * d, y - 22 + step * 2, x - 13 * d, y - 18 + step * 3.4);
  ctx.stroke();
  ellipse(ctx, x, y - 29, 5.4, 5.8, '#f2c9a0');
  ellipse(ctx, x, y - 33.5, 8.5, 2.6, o.hat);
  poly(ctx, [[x - 5, y - 33.5], [x + 5, y - 33.5], [x + 3.6, y - 40], [x - 3.6, y - 40]], shade(o.hat, 0.9));
}

function drawCrate(ctx, town, o, x, y) {
  const spots = [[-9, 0], [9, -3], [0, -13], [-8, -15], [8, -17]];
  for (let i = 0; i < o.count; i++) {
    const [dx, dy] = spots[i];
    const cx = x + dx, cy = y + dy, w = 10, hh = 5, h = 11;
    poly(ctx, [[cx - w, cy - hh], [cx, cy], [cx, cy - h], [cx - w, cy - hh - h]], shade(o.colour, 0.8));
    poly(ctx, [[cx, cy], [cx + w, cy - hh], [cx + w, cy - hh - h], [cx, cy - h]], shade(o.colour, 0.96));
    poly(ctx, [[cx, cy - h - hh], [cx + w, cy - hh - h], [cx, cy - h], [cx - w, cy - hh - h]], shade(o.colour, 1.15));
    ctx.strokeStyle = 'rgba(60,35,15,0.45)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - w, cy - hh - h); ctx.lineTo(cx, cy - h); ctx.lineTo(cx + w, cy - hh - h);
    ctx.stroke();
  }
}

function drawSign(ctx, town, o, x, y) {
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + 5); ctx.lineTo(x, y - 34); ctx.stroke();
  ctx.save();
  ctx.translate(x, y - 42);
  if (o.flip) ctx.scale(-1, 1);
  const d = o.dir;
  // Arrow board pointing dir, word + carved numeral on it.
  poly(ctx, [[-24 * d, -9], [16 * d, -9], [27 * d, 0], [16 * d, 9], [-24 * d, 9]],
    '#fdf6dd', '#6e4525');
  ctx.fillStyle = o.colour;
  ctx.fillRect(d > 0 ? -24 : 18, -9, 6, 18);
  ctx.fillStyle = '#4a2f18'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.fillText(`${o.word} ${o.num}`, -2 * d, 0.5);
  ctx.restore();
  // Small lower board, plain.
  poly(ctx, [[x - 15, y - 26], [x + 15, y - 26], [x + 15, y - 17], [x - 15, y - 17]], shade(o.colour, 1), '#6e4525');
  ctx.fillStyle = '#fdf6dd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 7.5px Georgia, serif';
  ctx.fillText('· EST · 1900 ·', x, y - 21.5);
}

function drawFlag(ctx, town, o, x, y) {
  ctx.strokeStyle = '#546e7a'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + 5); ctx.lineTo(x, y - 56); ctx.stroke();
  ellipse(ctx, x, y - 58, 3, 3, '#e8c766');
  ctx.save();
  ctx.translate(x, y - 56);
  const d = o.dir * (o.flip ? -1 : 1);
  ctx.scale(d, 1);
  // Waving banner: three bands or a disc, mirrored when the slip says so.
  const wv = sway(o.id * 1.9, 0.01) * 3.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(16, -4 + wv, 32, 1 + wv * 1.5);
  ctx.quadraticCurveTo(16, 7 + wv, 0, 13);
  ctx.closePath();
  ctx.fillStyle = o.colour; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.save(); ctx.clip();
  if (o.pattern === 0) {
    ctx.fillStyle = o.colour2; ctx.fillRect(0, 4.5, 34, 4.5);
  } else if (o.pattern === 1) {
    ellipse(ctx, 11, 6, 5.5, 4.6, o.colour2);
  } else {
    ctx.fillStyle = o.colour2;
    poly(ctx, [[0, 0], [13, 6.5], [0, 13]], o.colour2);
  }
  ctx.restore();
  ctx.restore();
}

function drawStall(ctx, town, o, x, y) {
  const hw = 24, hh = 12;
  poly(ctx, [[x - hw, y - hh], [x, y], [x, y - 18], [x - hw, y - hh - 18]], shade(o.wall, 0.82));
  poly(ctx, [[x, y], [x + hw, y - hh], [x + hw, y - hh - 18], [x, y - 18]], shade(o.wall, 0.97));
  // Goods on the counter.
  const rng = makeRng('goods' + o.winSeed);
  const goods = ['#e53935', '#f7c948', '#43a047', '#fb8c00', '#8e24aa'];
  for (let i = 0; i < 8; i++) {
    ellipse(ctx, x + rng.range(-17, 17), y - 20 + rng.range(-4, 3), 3.4, 2.8, rng.pick(goods));
  }
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 2.6;
  for (const dx of [-hw + 2, hw - 2]) {
    ctx.beginPath(); ctx.moveTo(x + dx, y - 8); ctx.lineTo(x + dx, y - 42); ctx.stroke();
  }
  // Striped canopy.
  for (let i = 0; i < 6; i++) {
    const ax = x - hw - 3 + i * ((hw * 2 + 6) / 6);
    const aw = (hw * 2 + 6) / 6;
    poly(ctx, [[ax, y - 42], [ax + aw, y - 42], [ax + aw - 4, y - 54], [ax - 4, y - 54]],
      i % 2 ? '#fdf6dd' : o.roof);
  }
  // Bunting and paper lanterns under the canopy edge.
  for (let i = 0; i < 7; i++) {
    const bx = x - hw + 2 + i * ((hw * 2 - 4) / 6);
    poly(ctx, [[bx - 4, y - 41], [bx + 4, y - 41],
      [bx + sway(i * 1.4 + o.id, 0.009) * 1.6, y - 34]],
      i % 2 ? '#f7c948' : o.roof);
  }
  for (const dx of [-hw + 5, hw - 5]) {
    const flick = 0.85 + Math.sin(sceneT * 0.012 + o.id + dx) * 0.15;
    ellipse(ctx, x + dx, y - 36, 4.6, 5.6, `rgba(255,213,79,${flick})`);
    ellipse(ctx, x + dx, y - 36, 8.5, 9.5, `rgba(255,213,79,${0.22 * flick})`);
  }
  ctx.fillStyle = '#4a2f18'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 8px Georgia, serif';
  rr(ctx, x - 16, y - 15, 32, 11, 2);
  ctx.fillStyle = '#fdf6dd'; ctx.fill();
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#4a2f18';
  ctx.fillText(o.word, x, y - 9.5);
}

function plaque(ctx, x, y, num) {
  rr(ctx, x - 11, y - 9, 22, 18, 4);
  ctx.fillStyle = '#fdf6dd'; ctx.fill();
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#4a2f18'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText(String(num), x, y + 0.5);
}

function drawLandmark(ctx, town, o, x, y) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(0.92, 0.92); ctx.translate(-x, -y);
  const kind = town.theme.landmark;
  if (kind === 'lighthouse') {
    for (let i = 0; i < 4; i++) {
      const wBot = 21 - i * 3, wTop = 18 - i * 3, yBot = y - i * 21, yTop = yBot - 21;
      poly(ctx, [[x - wBot, yBot], [x + wBot, yBot], [x + wTop, yTop], [x - wTop, yTop]],
        i % 2 ? '#fdf6dd' : '#c0392b');
    }
    if (o.lit) {
      const g = ctx.createRadialGradient(x, y - 96, 3, x, y - 96, 44);
      g.addColorStop(0, 'rgba(255,230,140,0.95)'); g.addColorStop(1, 'rgba(255,230,140,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 44, y - 140, 88, 88);
      const sweep = Math.sin(sceneT * 0.0009) * 15;
      poly(ctx, [[x + 8, y - 100], [x + 88, y - 118 + sweep], [x + 88, y - 80 + sweep]], 'rgba(255,236,170,0.38)');
    }
    rr(ctx, x - 11, y - 104, 22, 17, 3);
    ctx.fillStyle = o.lit ? '#ffe082' : '#546e7a'; ctx.fill();
    ctx.strokeStyle = '#2e4053'; ctx.lineWidth = 2; ctx.stroke();
    poly(ctx, [[x - 15, y - 104], [x + 15, y - 104], [x, y - 120]], '#2e4053');
    plaque(ctx, x, y - 34, o.num);
    // A little boat at its foot.
    poly(ctx, [[x + 30, y + 12], [x + 62, y + 12], [x + 54, y + 22], [x + 37, y + 22]], '#845631');
    ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x + 46, y + 12); ctx.lineTo(x + 46, y - 16); ctx.stroke();
    poly(ctx, [[x + 46, y - 16], [x + 46, y + 8], [x + 60, y + 8]], o.colour);
  } else if (kind === 'pagoda') {
    for (let i = 0; i < 4; i++) {
      const w = 30 - i * 5, base = y - i * 24;
      poly(ctx, [[x - w, base], [x + w, base], [x + w - 3, base - 15], [x - w + 3, base - 15]],
        i % 2 ? '#f7ead1' : '#fff8e7');
      poly(ctx, [[x - w - 8, base - 15], [x + w + 8, base - 15], [x, base - 27]], '#922b21');
      if (o.lit) ellipse(ctx, x, base - 7, 4.5, 5.5, '#ffd94d');
    }
    ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(x, y - 96); ctx.lineTo(x, y - 114); ctx.stroke();
    ellipse(ctx, x, y - 117, 4, 4, o.lit ? '#ffd94d' : '#78909c');
    plaque(ctx, x, y - 12, o.num);
    // Torii gate beside it.
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(x + 34, y - 34, 5, 38); ctx.fillRect(x + 58, y - 34, 5, 38);
    poly(ctx, [[x + 26, y - 40], [x + 71, y - 40], [x + 67, y - 32], [x + 30, y - 32]], '#a93226');
    ctx.fillRect(x + 32, y - 27, 34, 4.5);
  } else if (kind === 'dome') {
    poly(ctx, [[x - 30, y], [x + 30, y], [x + 30, y - 34], [x - 30, y - 34]], '#fff3d6');
    for (let i = 0; i < 3; i++) {
      const wx = x - 18 + i * 18;
      poly(ctx, [[wx - 5, y - 4], [wx + 5, y - 4], [wx + 5, y - 22], [wx, y - 29], [wx - 5, y - 22]],
        o.lit ? '#ffd94d' : '#5d6d7e');
    }
    ctx.beginPath(); ctx.arc(x, y - 34, 27, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = '#d4ac0d'; ctx.fill();
    ctx.strokeStyle = 'rgba(120,85,10,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - 34, 18, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = '#7e5109'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(x, y - 61); ctx.lineTo(x, y - 76); ctx.stroke();
    ellipse(ctx, x, y - 79, 4.5, 4.5, o.lit ? '#ffe082' : '#78909c');
    // Minaret.
    poly(ctx, [[x + 42, y], [x + 54, y], [x + 52, y - 66], [x + 44, y - 66]], '#fde8c0');
    poly(ctx, [[x + 40, y - 66], [x + 56, y - 66], [x + 48, y - 86]], '#117a65');
    plaque(ctx, x, y - 44, o.num);
  } else if (kind === 'radar') {
    ctx.strokeStyle = '#455a64'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 20, y + 4); ctx.lineTo(x - 6, y - 72);
    ctx.moveTo(x + 20, y + 4); ctx.lineTo(x + 6, y - 72);
    for (let i = 0; i < 4; i++) {
      const yy = y - 14 - i * 16, w = 17 - i * 3.4;
      ctx.moveTo(x - w, yy); ctx.lineTo(x + w, yy - 13);
      ctx.moveTo(x + w, yy); ctx.lineTo(x - w, yy - 13);
    }
    ctx.stroke();
    rr(ctx, x - 17, y - 88, 34, 18, 4);
    ctx.fillStyle = '#eceff1'; ctx.fill();
    ctx.strokeStyle = '#455a64'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + 16, y - 98, 21, 13,
      -0.5 + Math.sin(sceneT * 0.0011) * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#cfd8dc'; ctx.fill(); ctx.stroke();
    ellipse(ctx, x + 16, y - 98, 4, 4, o.lit ? '#e53935' : '#78909c');
    if (o.lit) ellipse(ctx, x + 16, y - 98, 10, 8, 'rgba(229,57,53,0.22)');
    plaque(ctx, x, y - 79, o.num);
    // Dog sled at the foot.
    poly(ctx, [[x + 34, y + 10], [x + 66, y + 10], [x + 60, y + 2], [x + 40, y + 2]], '#a93226');
    ellipse(ctx, x + 76, y + 6, 9, 5.5, '#eceff1');
    ellipse(ctx, x + 84, y + 1, 4.5, 4, '#eceff1');
  } else if (kind === 'windmill') {
    poly(ctx, [[x - 22, y + 2], [x + 22, y + 2], [x + 13, y - 66], [x - 13, y - 66]], '#fffbe6');
    poly(ctx, [[x - 16, y - 66], [x + 16, y - 66], [x, y - 84]], o.colour);
    ellipse(ctx, x, y - 46, 6, 7, o.lit ? '#ffd94d' : '#5d6d7e');
    plaque(ctx, x, y - 18, o.num);
    const ang = (o.winSeed % 40) / 40 * Math.PI + sceneT * 0.00045;
    ctx.save(); ctx.translate(x, y - 74); ctx.rotate(ang);
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate((i * Math.PI) / 2);
      poly(ctx, [[0, 0], [7, -8], [7, -42], [0, -46]], 'rgba(253,246,221,0.95)', '#8a6a3b');
      ctx.restore();
    }
    ctx.restore();
    ellipse(ctx, x, y - 74, 5, 5, '#6e4525');
  } else { // festival stage
    poly(ctx, [[x - 36, y + 4], [x + 36, y + 4], [x + 30, y - 12], [x - 30, y - 12]], '#845631');
    ctx.fillStyle = '#6e4525';
    ctx.fillRect(x - 34, y - 66, 6, 56); ctx.fillRect(x + 28, y - 66, 6, 56);
    poly(ctx, [[x - 42, y - 66], [x + 42, y - 66], [x, y - 88]], o.colour);
    // Curtains.
    poly(ctx, [[x - 28, y - 64], [x - 8, y - 64], [x - 14, y - 14], [x - 28, y - 14]], '#a93226');
    poly(ctx, [[x + 28, y - 64], [x + 8, y - 64], [x + 14, y - 14], [x + 28, y - 14]], '#a93226');
    if (o.lit) {
      const g = ctx.createRadialGradient(x, y - 40, 4, x, y - 40, 40);
      g.addColorStop(0, 'rgba(255,230,150,0.85)'); g.addColorStop(1, 'rgba(255,230,150,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 40, y - 80, 80, 80);
    }
    // Drummer on stage.
    ellipse(ctx, x, y - 42, 6, 6.5, '#f2c9a0');
    poly(ctx, [[x - 7, y - 36], [x + 7, y - 36], [x + 6, y - 20], [x - 6, y - 20]], '#2874a6');
    ellipse(ctx, x, y - 18, 11, 6, '#fdf6dd');
    ellipse(ctx, x, y - 19.5, 11, 5, '#e53935');
    for (let i = 0; i < 7; i++) {
      const flick = 0.8 + Math.sin(sceneT * 0.014 + i * 1.8) * 0.2;
      if (o.lit) ellipse(ctx, x - 36 + i * 12, y - 70 - Math.sin(i / 6 * Math.PI) * 6,
        7, 8, `rgba(255,217,77,${0.25 * flick})`);
      ellipse(ctx, x - 36 + i * 12, y - 70 - Math.sin(i / 6 * Math.PI) * 6, 3.6, 4.6,
        o.lit ? '#ffd94d' : '#78909c');
    }
    plaque(ctx, x + 24, y - 30, o.num);
  }
  ctx.restore();
}

const DRAW = {
  building: drawBuilding, tree: drawTree, lamp: drawLamp, person: drawPerson,
  crate: drawCrate, sign: drawSign, flag: drawFlag, stall: drawStall,
  landmark: drawLandmark,
};
