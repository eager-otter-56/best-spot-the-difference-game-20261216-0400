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

export function panelOrigin(panel) {
  return { ox: panel.x + panel.w / 2 - 33, oy: panel.y + 84 };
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

export function drawScene(ctx, town, objects, panel, label, labelSub) {
  const theme = town.theme;
  const { ox, oy } = panelOrigin(panel);
  ctx.save();
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 14);
  ctx.clip();

  // Workshop backdrop inside the panel: painted sky card behind the model.
  const sky = ctx.createLinearGradient(0, panel.y, 0, panel.y + panel.h);
  sky.addColorStop(0, theme.sky[0]); sky.addColorStop(0.55, theme.sky[1]);
  sky.addColorStop(1, shade(theme.ground[1], 0.92));
  ctx.fillStyle = sky; ctx.fillRect(panel.x, panel.y, panel.w, panel.h);

  // Sun or moon, clouds, birds, far hills.
  const dusk = town.timeOfDay === 'dusk';
  const sunX = panel.x + panel.w - 74, sunY = panel.y + 52;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 64);
  glow.addColorStop(0, dusk ? 'rgba(240,240,255,0.85)' : 'rgba(255,236,170,0.95)');
  glow.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 64, sunY - 64, 128, 128);
  ellipse(ctx, sunX, sunY, dusk ? 17 : 21, dusk ? 17 : 21, dusk ? '#f4f1de' : '#ffd94d');
  if (dusk) ellipse(ctx, sunX + 8, sunY - 5, 14, 14, theme.sky[0]);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[0.16, 0.1, 1], [0.42, 0.06, 0.75], [0.68, 0.14, 0.9]]) {
    const x = panel.x + cx * panel.w, y = panel.y + cy * panel.h;
    ellipse(ctx, x, y, 34 * s, 12 * s, 'rgba(255,255,255,0.85)');
    ellipse(ctx, x + 22 * s, y + 3 * s, 26 * s, 10 * s, 'rgba(255,255,255,0.8)');
    ellipse(ctx, x - 24 * s, y + 4 * s, 24 * s, 9 * s, 'rgba(255,255,255,0.75)');
  }
  ctx.strokeStyle = 'rgba(60,60,80,0.65)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  for (const b of town.birds) {
    const x = panel.x + b.x * panel.w, y = panel.y + b.y * 130, s = 6 * b.s;
    ctx.beginPath();
    ctx.moveTo(x - s, y); ctx.quadraticCurveTo(x - s / 2, y - s * 0.7, x, y);
    ctx.quadraticCurveTo(x + s / 2, y - s * 0.7, x + s, y);
    ctx.stroke();
  }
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
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(c[3].x, c[3].y + (depth / 4) * i); ctx.lineTo(c[2].x, c[2].y + (depth / 4) * i);
    ctx.stroke();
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
      ctx.fillStyle = 'rgba(120,90,50,0.25)';
      ellipse(ctx, p.x - 8, p.y + 2, 3, 1.6, 'rgba(120,90,50,0.3)');
      ellipse(ctx, p.x + 9, p.y - 3, 2.6, 1.4, 'rgba(120,90,50,0.3)');
    }
  }
  // Water / ice / sand apron along the front-left edge, per shelf.
  const apron = theme.id === 'arctic' ? '#bcd6ea' : theme.id === 'oasis' ? '#f2dd9e' : theme.water;
  const a1 = project(-0.7, GRID_H - 0.3, ox, oy), a2 = project(4.4, GRID_H - 0.3, ox, oy);
  ctx.globalAlpha = 0.85;
  poly(ctx, [[a1.x, a1.y], [a2.x, a2.y], [a2.x - 26, a2.y + 15], [a1.x - 26, a1.y + 15]], apron);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const wx = a1.x + 30 + i * 62, wy = a1.y + 12 + (i % 2) * 5;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 9, wy - 3, wx + 18, wy); ctx.stroke();
  }

  // Decor scatter under the objects.
  for (const d of town.decor) {
    const p = project(d.gx, d.gy, ox, oy);
    if (d.kind === 0) ellipse(ctx, p.x, p.y, 2.2, 1.4, d.colour);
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
    ellipse(ctx, p.x, p.y + 6, 17, 6, 'rgba(40,30,10,0.18)');
    DRAW[o.kind](ctx, town, o, p.x, p.y);
  }

  // Bunting strung across the model's sky — same on both copies.
  drawBunting(ctx, panel, theme.roofs, town.setIdx);

  // Time-of-day wash.
  ctx.fillStyle = TIME_TINT[town.timeOfDay];
  ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
  ctx.restore();

  // Panel frame, brass corners, and the ORIGINAL / FORGERY plate.
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 14);
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 3; ctx.stroke();
  rr(ctx, panel.x + 4, panel.y + 4, panel.w - 8, panel.h - 8, 11);
  ctx.strokeStyle = 'rgba(201,162,39,0.4)'; ctx.lineWidth = 1; ctx.stroke();
  for (const [cx, cy] of [[panel.x + 12, panel.y + 12], [panel.x + panel.w - 12, panel.y + 12],
    [panel.x + 12, panel.y + panel.h - 12], [panel.x + panel.w - 12, panel.y + panel.h - 12]]) {
    ellipse(ctx, cx, cy, 4.5, 4.5, '#e8c766');
    ellipse(ctx, cx - 1, cy - 1, 1.8, 1.8, '#fff3c4');
  }
  const pw = 196, px = panel.x + panel.w / 2 - pw / 2, py = panel.y + panel.h - 34;
  rr(ctx, px, py, pw, 27, 6);
  ctx.fillStyle = label === 'ORIGINAL' ? '#274d3d' : '#6e1f1f'; ctx.fill();
  ctx.strokeStyle = '#e8c766'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#fdf6dd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`◆ ${label} ◆`, panel.x + panel.w / 2, py + 10);
  ctx.font = '10px Georgia, serif'; ctx.fillStyle = '#e8d9a8';
  ctx.fillText(labelSub, panel.x + panel.w / 2, py + 21.5);
}

function drawBunting(ctx, panel, colours, seed) {
  const rng = makeRng('bunting' + seed);
  for (const [y0, sag] of [[panel.y + 16, 30], [panel.y + 40, 24]]) {
    ctx.strokeStyle = 'rgba(70,50,30,0.6)'; ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(panel.x + 6, y0);
    ctx.quadraticCurveTo(panel.x + panel.w / 2, y0 + sag * 2, panel.x + panel.w - 6, y0);
    ctx.stroke();
    for (let i = 0; i < 15; i++) {
      const t = (i + 0.5) / 15;
      const x = panel.x + 6 + (panel.w - 12) * t;
      const y = y0 + sag * 2 * 2 * t * (1 - t) * 0.5 + sag * t * (1 - t);
      poly(ctx, [[x - 8, y], [x + 8, y], [x, y + 15]], colours[Math.floor(rng.next() * colours.length)]);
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
  if (o.chimney) {
    const cx = x + 11, cy = top - rh + 2;
    poly(ctx, [[cx - 4, cy], [cx + 4, cy - 2], [cx + 4, cy - 13], [cx - 4, cy - 11]], '#a93226');
    ellipse(ctx, cx + 2, cy - 18, 4, 3, 'rgba(255,255,255,0.75)');
    ellipse(ctx, cx + 6, cy - 24, 5.5, 4, 'rgba(255,255,255,0.55)');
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
    const g = ctx.createRadialGradient(x, y - 44, 2, x, y - 44, 26);
    g.addColorStop(0, 'rgba(255,220,110,0.9)'); g.addColorStop(1, 'rgba(255,220,110,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 26, y - 70, 52, 52);
  }
  poly(ctx, [[x - 6, y - 38], [x + 6, y - 38], [x + 4.5, y - 50], [x - 4.5, y - 50]],
    o.lit ? '#ffe082' : '#546e7a', '#2e4053');
  poly(ctx, [[x - 8, y - 50], [x + 8, y - 50], [x, y - 58]], '#2e4053');
  ellipse(ctx, x, y - 59, 2, 2, '#c9a227');
}

function drawPerson(ctx, town, o, x, y) {
  const d = o.dir;
  ctx.strokeStyle = '#37474f'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - 8); ctx.lineTo(x - 4 * d, y + 5);
  ctx.moveTo(x, y - 8); ctx.lineTo(x + 5 * d, y + 5);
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
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(16, -4, 32, 1);
  ctx.quadraticCurveTo(16, 7, 0, 13);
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
      poly(ctx, [[x + 8, y - 100], [x + 86, y - 116], [x + 86, y - 82]], 'rgba(255,236,170,0.4)');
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
    ctx.beginPath(); ctx.ellipse(x + 16, y - 98, 21, 13, -0.5, 0, Math.PI * 2);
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
    const ang = (o.winSeed % 40) / 40 * Math.PI;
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
