// THE FORGER'S MODEL TOWNS — 24 dioramas, 264 slips, 6 sets: name the forger.
// A midnight workshop, six shelves of miniature towns, and a copy of each
// town that someone forged in the dark. Find the slips, fill the evidence
// ledger, read the signature, and accuse.
import { SETS, SUSPECTS, SLIP_TYPES, TYPE_BLURB, CULPRIT, TOTAL_SLIPS, evidenceScores, verifierRank } from './data.js';
import { buildTown, buildDailyTown, dailyTownMeta, project } from './town.js';
import { drawScene, mapScenePoint, shade, rr, setSceneTime } from './iso.js';
import { sfxFind, sfxWrong, sfxHint, sfxClear, sfxStamp, sfxClick, sfxBlink, setMuted, isMuted, startMusicBox } from './audio.js';

const W = 1280, H = 800;
const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// The pictures own the desk now: taller panels, slim top bar, tabbed
// evidence below. (v2 panels were 618x402 at y=84.)
const PANEL_L = { x: 10, y: 70, w: 624, h: 458 };
const PANEL_R = { x: 646, y: 70, w: 624, h: 458 };

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // cover | loupe | atlas | verdict
const FROZEN = !!SHOT;

// ---------------------------------------------------------------- state
const state = {
  screen: 'atlas',
  setIdx: 0, townIdx: 0, town: null,
  found: new Map(),       // slipId -> order number (1-based)
  foundOrder: [],         // slipIds in the order found
  foundAt: new Map(),
  score: 0, combo: 0, lastFindAt: -99999,
  timeLeft: 300, elapsed: 0, mistakes: 0, hintsLeft: 3, hintsUsed: 0,
  loupe: true, zoom: 1.9, tab: 'evidence', blink: false, daily: false, mouse: { x: -999, y: -999 },
  hint: null,             // {slipId, startedAt}
  popups: [], sparks: [], wrongs: [],
  progress: loadProgress(),
  selectedSuspect: CULPRIT, accused: null, verdictAt: 0,
  message: '', messageAt: 0,
  clearInfo: null,
};
let buttons = [];
let nowMs = 0;

function loadProgress() {
  const blank = { stars: {}, cleared: {}, evidence: {} };
  try {
    const raw = localStorage.getItem('forgers-model-towns-v1');
    if (raw) return { ...blank, ...JSON.parse(raw) };
  } catch { /* private mode: play in memory */ }
  return blank;
}
function saveProgress() {
  try { localStorage.setItem('forgers-model-towns-v1', JSON.stringify(state.progress)); }
  catch { /* ignore */ }
}
const townKey = (s, t) => s + '-' + t;
const isCleared = (s, t) => !!state.progress.cleared[townKey(s, t)];
const isUnlocked = (s, t) => t === 0 || isCleared(s, t - 1) || FROZEN;

function evidenceTypes() {
  const out = [];
  for (const types of Object.values(state.progress.evidence)) out.push(...types);
  if (state.town && state.screen !== 'atlas') {
    // Current town's finds already live in progress.evidence; nothing to add.
  }
  return out;
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function startTown(s, t) {
  state.setIdx = s; state.townIdx = t; state.daily = false; state.blink = false;
  state.town = buildTown(s, t);
  beginTown();
}

function startDaily() {
  const meta = dailyTownMeta(todayStr());
  state.setIdx = meta.setIdx; state.townIdx = 2; state.daily = true; state.blink = false;
  state.town = buildDailyTown(todayStr());
  beginTown();
  state.message = `The Daily Forgery (${todayStr()}): 11 slips, a new town every day. Bonus case — the 264 stand.`;
  state.messageAt = nowMs;
}

function beginTown() {
  state.found = new Map(); state.foundOrder = []; state.foundAt = new Map();
  state.score = 0; state.combo = 0; state.mistakes = 0;
  state.hintsLeft = 3; state.hintsUsed = 0; state.hint = null;
  state.elapsed = 0;
  state.timeLeft = 210 + state.town.slips.length * 18;
  state.popups = []; state.sparks = []; state.wrongs = [];
  state.screen = 'play';
  state.loupe = true; // zoom is standard equipment, not a temporary button
  state.tab = 'evidence';
  state.message = `Compare the twins. ${state.town.slips.length} slips hide in the forgery.`;
  state.messageAt = nowMs;
  announce(`${state.town.name}. Find ${state.town.slips.length} differences.`);
}

function announce(text) { if (statusEl) statusEl.textContent = text; }

// ---------------------------------------------------------------- helpers
function slipPoint(slip, panel) {
  const p = project(slip.gx, slip.gy, 276, 84); // virtual scene card origin
  return mapScenePoint(panel, p.x, p.y + slip.dy);
}
const fmtTime = (sec) => {
  sec = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
};
function text(str, x, y, font, colour, align = 'left', baseline = 'middle') {
  ctx.font = font; ctx.fillStyle = colour;
  ctx.textAlign = align; ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}
function wrap(str, maxChars) {
  const words = str.split(' '); const lines = []; let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxChars && line) { lines.push(line); line = w; }
    else line = (line + ' ' + w).trim();
  }
  if (line) lines.push(line);
  return lines;
}
function button(x, y, w, h, label, action, opts = {}) {
  buttons.push({ x, y, w, h, action, hold: opts.hold || null });
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  rr(ctx, x, y, w, h, 7);
  ctx.fillStyle = opts.active ? '#8a6d1f' : hover ? '#4a3a22' : '#372a18';
  ctx.fill();
  ctx.strokeStyle = opts.active ? '#ffe082' : '#c9a227'; ctx.lineWidth = 1.5; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 0.5, `bold ${opts.size || 12.5}px Georgia, serif`,
    opts.active ? '#fff8e1' : '#f3e5bb', 'center');
}

// ---------------------------------------------------------------- backdrop
function drawDesk() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2b1d12'); g.addColorStop(0.5, '#3a2817'); g.addColorStop(1, '#241708');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Wood grain.
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1;
  for (let y = 14; y < H; y += 26) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 64) ctx.lineTo(x, y + Math.sin(x * 0.01 + y) * 2.2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,220,160,0.05)';
  for (let y = 27; y < H; y += 26) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y + 3); ctx.stroke();
  }
  // Lamp-light pool in the middle of the desk.
  const pool = ctx.createRadialGradient(W / 2, 330, 80, W / 2, 330, 780);
  pool.addColorStop(0, 'rgba(255,214,140,0.16)'); pool.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = pool; ctx.fillRect(0, 0, W, H);
  // Scattered workshop clutter at the edges: ruler, pencil, wax seal, keys.
  ctx.save();
  ctx.translate(46, 780); ctx.rotate(-0.06);
  ctx.fillStyle = '#c9a86a'; ctx.fillRect(-120, -9, 240, 18);
  ctx.fillStyle = '#6e4525';
  for (let i = 0; i < 24; i++) ctx.fillRect(-116 + i * 10, -9, 1.4, i % 5 === 0 ? 9 : 5);
  ctx.restore();
  ctx.save();
  ctx.translate(1236, 44); ctx.rotate(0.7);
  ctx.fillStyle = '#e8b13c'; ctx.fillRect(-4, -52, 8, 92);
  ctx.fillStyle = '#f3d9b0';
  ctx.beginPath(); ctx.moveTo(-4, 40); ctx.lineTo(4, 40); ctx.lineTo(0, 56); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#333';
  ctx.beginPath(); ctx.moveTo(-1.6, 50); ctx.lineTo(1.6, 50); ctx.lineTo(0, 56); ctx.closePath(); ctx.fill();
  ctx.restore();
  drawWaxSeal(1252, 762, 21);
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(30, 40, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(38, 48); ctx.lineTo(56, 66); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(50, 60); ctx.lineTo(58, 54); ctx.moveTo(54, 64); ctx.lineTo(62, 58); ctx.stroke();
}

function drawWaxSeal(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rad = r * (1 + Math.sin(i * 2.7) * 0.07);
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#8e2323'; ctx.fill();
  ctx.strokeStyle = '#5f1414'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.66, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,200,180,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  text('F', x, y + 1, `bold ${r}px Georgia, serif`, 'rgba(255,220,200,0.85)', 'center');
}

function parchment(x, y, w, h, r = 10) {
  rr(ctx, x + 3, y + 4, w, h, r);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#f7ead0'); g.addColorStop(1, '#ecd9ae');
  rr(ctx, x, y, w, h, r); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#a9823f'; ctx.lineWidth = 1.8; ctx.stroke();
  rr(ctx, x + 4, y + 4, w - 8, h - 8, r - 3);
  ctx.strokeStyle = 'rgba(140,105,55,0.4)'; ctx.lineWidth = 1; ctx.stroke();
}

// ---------------------------------------------------------------- play screen
function drawTopBar() {
  const town = state.town;
  const left = town.slips.length - state.found.size;
  rr(ctx, 10, 8, W - 20, 54, 12);
  const g = ctx.createLinearGradient(0, 8, 0, 62);
  g.addColorStop(0, '#43331c'); g.addColorStop(1, '#2e2110');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2; ctx.stroke();

  // The huge LEFT counter — the number the whole desk revolves around.
  rr(ctx, 18, 13, 140, 44, 9);
  ctx.fillStyle = left <= 3 ? '#6e1f1f' : '#1d2b23'; ctx.fill();
  ctx.strokeStyle = '#e8c766'; ctx.lineWidth = 2; ctx.stroke();
  text(String(left), 58, 36, 'bold 40px Georgia, serif', '#fff3c4', 'center');
  text('SLIPS LEFT', 116, 28, 'bold 12.5px Georgia, serif', '#e8d9a8', 'center');
  text('to find', 116, 45, 'italic 10.5px Georgia, serif', '#cbbd8f', 'center');

  text(town.name.toUpperCase(), 172, 27, 'bold 23px Georgia, serif', '#fdf6dd');
  text(state.daily
    ? `DAILY TOWN · ${town.dailyDate} · ${town.theme.short} · ${town.timeOfDay} · ${town.slips.length} slips`
    : `${town.theme.name} · town ${state.townIdx + 1} of 4 · ${town.timeOfDay} · ${town.slips.length} slips`,
    173, 49, '12.5px Georgia, serif', '#d9c48f');

  const stat = (x, w, label, value, colour = '#fdf6dd') => {
    text(label, x + w / 2, 21, 'bold 9.5px Georgia, serif', '#b8a06a', 'center');
    text(value, x + w / 2, 43, 'bold 23px Georgia, serif', colour, 'center');
  };
  const clicks = state.found.size + state.mistakes;
  const accuracy = clicks ? Math.round((state.found.size / clicks) * 100) : 100;
  stat(548, 84, '⏱ TIME', fmtTime(state.timeLeft), state.timeLeft < 30 ? '#ff9d8a' : '#fdf6dd');
  stat(636, 104, 'SCORE', state.score.toLocaleString('en-US'));
  // Streak / accuracy / hints: one compact cluster, not three billboards.
  text(`STREAK ${state.combo >= 3 ? '🔥' : ''}×${Math.max(1, state.combo)} · ACC ${accuracy}% · HINTS ${'◉'.repeat(state.hintsLeft)}${'○'.repeat(3 - state.hintsLeft)}`,
    752, 35, 'bold 12.5px Georgia, serif', '#e8d9a8');

  button(1032, 14, 104, 42, state.loupe ? `◎ ZOOM ${state.zoom.toFixed(1)}×` : '◎ ZOOM OFF',
    () => cycleZoom(), { active: state.loupe, size: 12 });
  button(1142, 14, 56, 20, '✦ HINT', () => useHint(), { size: 10.5 });
  button(1204, 14, 58, 20, state.blink ? '◐ BLINK!' : '◐ BLINK',
    () => {}, { active: state.blink, size: 10.5, hold: 'blink' });
  button(1142, 38, 56, 18, '▦ ATLAS', () => { state.screen = 'atlas'; sfxClick(); }, { size: 10 });
  button(1204, 38, 58, 18, isMuted() ? '♪ OFF' : '♪ ON', () => setMuted(!isMuted()), { size: 10 });
}

function toggleLoupe() { state.loupe = !state.loupe; sfxClick(); }
const ZOOM_LEVELS = [1.5, 1.9, 2.5];
function cycleZoom() {
  if (!state.loupe) { state.loupe = true; state.zoom = 1.5; }
  else {
    const i = ZOOM_LEVELS.indexOf(state.zoom);
    if (i === ZOOM_LEVELS.length - 1) state.loupe = false;
    else state.zoom = ZOOM_LEVELS[i + 1];
  }
  sfxClick();
}

function setBlink(on) {
  if (state.screen !== 'play') on = false;
  if (state.blink === on) return;
  state.blink = on;
  if (on) sfxBlink();
}

function useHint() {
  if (state.screen !== 'play' || state.hintsLeft <= 0) return;
  const unfound = state.town.slips.filter((s) => !state.found.has(s.id));
  if (!unfound.length) return;
  state.hintsLeft--; state.hintsUsed++;
  state.score = Math.max(0, state.score - 250);
  const slip = unfound[Math.floor(Math.random() * unfound.length)];
  state.hint = { slipId: slip.id, startedAt: nowMs };
  state.message = 'The hint narrows — it never points. Watch the dashed ring shrink.';
  state.messageAt = nowMs;
  sfxHint();
}

// ---------------------------------------------------------- tabbed desk
// The bottom of the desk is one tab strip, not three competing panels:
// sealed evidence, the suspects, or the slip types — one at a time, so
// the pictures above own the screen. Ledger sentences stay sealed until
// the accusation; during play only type + count is shown, so the player
// must deduce the forger from habits, not from a written answer key.
const TABS = [
  ['evidence', '✒ EVIDENCE — SEALED'],
  ['suspects', '⚖ SUSPECTS'],
  ['types', '◆ SLIP TYPES'],
];

function typeCounts() {
  const counts = {};
  for (const t of SLIP_TYPES) counts[t] = { found: 0, total: 0 };
  for (const sl of state.town.slips) {
    counts[sl.type].total++;
    if (state.found.has(sl.id)) counts[sl.type].found++;
  }
  return counts;
}

function drawBottomTabs() {
  const left = state.town.slips.length - state.found.size;
  // First-look guidance, one quiet line under the pictures.
  const guide = state.message && nowMs - state.messageAt < 6000
    ? state.message
    : `Find ${state.town.slips.length} slips — click a difference in either town. Evidence stays sealed until the accusation; deduce from types alone.`;
  text(guide, W / 2, 541, 'italic 13.5px Georgia, serif', '#e8d9a8', 'center');

  // Tab strip.
  let tx = 10;
  for (const [id, label] of TABS) {
    const w = id === 'evidence' ? 252 : id === 'suspects' ? 168 : 168;
    const active = state.tab === id;
    buttons.push({ x: tx, y: 554, w, h: 34, action: () => { state.tab = id; sfxClick(); } });
    rr(ctx, tx, 554, w, 34, 9);
    ctx.fillStyle = active ? '#f7ead0' : '#372a18'; ctx.fill();
    ctx.strokeStyle = active ? '#e8c766' : '#a9823f'; ctx.lineWidth = active ? 2.2 : 1.4; ctx.stroke();
    text(label, tx + w / 2, 571.5, 'bold 13.5px Georgia, serif',
      active ? '#4a2f18' : '#f3e5bb', 'center');
    tx += w + 8;
  }
  text(left > 0 ? `${left} still hiding` : 'town cleared',
    tx + 6, 571, 'italic 12.5px Georgia, serif', '#b8a06a');
  button(948, 554, 322, 34, '⚖  OPEN THE CASE FILE — NAME THE FORGER  [C]',
    () => { state.screen = 'case'; sfxClick(); }, { size: 12.5 });

  const x = 10, y = 596, w = W - 20, h = 194;
  parchment(x, y, w, h, 12);
  if (state.tab === 'evidence') drawSealedEvidence(x, y, w, h);
  else if (state.tab === 'suspects') drawSuspectCards(x, y, w, h);
  else drawTypeCards(x, y, w, h);
}

function drawSealedEvidence(x, y, w, h) {
  const entries = state.foundOrder.map((id) => state.town.slips[id]);
  text('SEALED EVIDENCE', x + 18, y + 19, 'bold 14px Georgia, serif', '#8e2323');
  text('type + count only — where each slip hid stays sealed until you accuse',
    x + 168, y + 19, 'italic 12px Georgia, serif', '#7a5c33');
  if (!entries.length) {
    text('Nothing sealed yet. Click a difference on either model — zoom follows your mouse, hold [Space] to blink-compare.',
      x + 18, y + 52, 'italic 14px Georgia, serif', '#7a5c33');
  }
  // Wax-sealed chips: order number + type, never the location.
  entries.forEach((slip, i) => {
    const col = i % 5, row = Math.floor(i / 5);
    const cx = x + 18 + col * 162, cy = y + 42 + row * 48;
    rr(ctx, cx, cy, 152, 38, 9);
    ctx.fillStyle = '#372a18'; ctx.fill();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 1.4; ctx.stroke();
    drawWaxSeal(cx + 20, cy + 19, 12);
    text(`${i + 1} · ${slip.type}`, cx + 40, cy + 19.5, 'bold 13.5px Georgia, serif', '#f3e5bb');
  });
  // Type + count summary under the chips.
  const counts = typeCounts();
  const summary = SLIP_TYPES
    .map((t) => `${t} ${counts[t].found}/${counts[t].total}`).join('   ·   ');
  text(summary, x + 18, y + h - 16, 'bold 12px Georgia, serif', '#4a2f18');
  drawSuspectMini(x + w - 412, y + 10, 394, h - 20);
}

function drawSuspectMini(x, y, w, h) {
  ctx.strokeStyle = 'rgba(140,105,55,0.5)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x - 12, y + 6); ctx.lineTo(x - 12, y + h - 6); ctx.stroke();
  text('⚖ SIX SUSPECTS — evidence so far', x + 4, y + 12, 'bold 12px Georgia, serif', '#4a2f18');
  const scores = evidenceScores(evidenceTypes());
  const top = Math.max(...scores, 1);
  SUSPECTS.forEach((s, i) => {
    const cx = x + 4 + (i % 3) * ((w - 8) / 3), cy = y + 30 + Math.floor(i / 3) * 68;
    const cw = (w - 16) / 3;
    buttons.push({ x: cx, y: cy, w: cw, h: 62, action: () => { state.selectedSuspect = i; state.screen = 'case'; sfxClick(); } });
    const lead = scores[i] === top && scores[i] > 0;
    if (lead) {
      rr(ctx, cx - 2, cy - 2, cw + 4, 64, 8);
      ctx.fillStyle = '#f3d9a4'; ctx.fill();
      ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 1.8; ctx.stroke();
    }
    drawPortrait(cx + 20, cy + 22, 19, s);
    text(s.name.split(' ')[0], cx + 46, cy + 16, 'bold 12px Georgia, serif', '#3d2a14');
    const bw = cw - 52;
    rr(ctx, cx + 46, cy + 30, bw, 7, 3);
    ctx.fillStyle = 'rgba(90,60,30,0.22)'; ctx.fill();
    if (scores[i] > 0) {
      rr(ctx, cx + 46, cy + 30, Math.max(6, bw * scores[i] / top), 7, 3);
      ctx.fillStyle = lead ? '#c0392b' : '#a9823f'; ctx.fill();
    }
    if (lead) text('▲', cx + cw - 8, cy + 11, 'bold 11px Georgia, serif', '#c0392b', 'center');
  });
}

function drawSuspectCards(x, y, w, h) {
  const scores = evidenceScores(evidenceTypes());
  const top = Math.max(...scores, 1);
  const cw = (w - 36 - 5 * 8) / 6;
  SUSPECTS.forEach((s, i) => {
    const cx = x + 18 + i * (cw + 8), cy = y + 14;
    const lead = scores[i] === top && scores[i] > 0;
    buttons.push({ x: cx, y: cy, w: cw, h: h - 28, action: () => { state.selectedSuspect = i; state.screen = 'case'; sfxClick(); } });
    rr(ctx, cx, cy, cw, h - 28, 10);
    ctx.fillStyle = lead ? '#f3d9a4' : 'rgba(255,252,240,0.65)'; ctx.fill();
    ctx.strokeStyle = lead ? '#c0392b' : 'rgba(140,105,55,0.6)';
    ctx.lineWidth = lead ? 2.2 : 1.2; ctx.stroke();
    drawPortrait(cx + cw / 2, cy + 44, 30, s);
    text(s.name, cx + cw / 2, cy + 90, 'bold 13.5px Georgia, serif', '#3d2a14', 'center');
    text(s.types.join(' + '), cx + cw / 2, cy + 108, 'bold 10.5px Georgia, serif', '#8e2323', 'center');
    const bw = cw - 24;
    rr(ctx, cx + 12, cy + 120, bw, 8, 4);
    ctx.fillStyle = 'rgba(90,60,30,0.22)'; ctx.fill();
    if (scores[i] > 0) {
      rr(ctx, cx + 12, cy + 120, Math.max(8, bw * scores[i] / top), 8, 4);
      ctx.fillStyle = lead ? '#c0392b' : '#a9823f'; ctx.fill();
    }
    text(`${scores[i]} matching slips`, cx + cw / 2, cy + 142, '11px Georgia, serif', '#7a5c33', 'center');
  });
}

function drawTypeCards(x, y, w, h) {
  const counts = typeCounts();
  const cw = (w - 36 - 3 * 10) / 4;
  SLIP_TYPES.forEach((t, i) => {
    const cx = x + 18 + (i % 4) * (cw + 10), cy = y + 16 + Math.floor(i / 4) * 82;
    const c = counts[t];
    const done = c.found === c.total;
    rr(ctx, cx, cy, cw, 70, 9);
    ctx.fillStyle = done ? '#274d3d' : 'rgba(255,252,240,0.65)'; ctx.fill();
    ctx.strokeStyle = done ? '#7fc97f' : 'rgba(140,105,55,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    text(t, cx + 14, cy + 20, 'bold 14px Georgia, serif', done ? '#c8f0c8' : '#4a2f18');
    text(`${c.found}/${c.total}`, cx + cw - 14, cy + 20, 'bold 13px Georgia, serif',
      done ? '#c8f0c8' : '#8e2323', 'right');
    for (let p = 0; p < c.total; p++) {
      ctx.beginPath(); ctx.arc(cx + 18 + p * 14, cy + 48, 5, 0, Math.PI * 2);
      ctx.fillStyle = p < c.found ? '#d4a017' : 'rgba(90,60,30,0.25)'; ctx.fill();
    }
    text(TYPE_BLURB[t], cx + cw - 14, cy + 48, 'italic 11px Georgia, serif',
      done ? '#c8f0c8' : '#7a5c33', 'right');
  });
}

function drawPortrait(cx, cy, r, suspect, dim = false) {
  ctx.save();
  if (dim) ctx.globalAlpha = 0.55;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#e9dcc0'; ctx.fill();
  ctx.clip();
  // Coat, head, hat — a little painted miniature of each suspect.
  ctx.fillStyle = suspect.coat;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.85, cy + r);
  ctx.quadraticCurveTo(cx, cy + r * 0.25, cx + r * 0.85, cy + r);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fdf6dd';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.22, cy + r * 0.42); ctx.lineTo(cx + r * 0.22, cy + r * 0.42);
  ctx.lineTo(cx, cy + r * 0.95); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.12, r * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = suspect.skin; ctx.fill();
  ctx.fillStyle = suspect.hat;
  ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.42, r * 0.72, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(cx - r * 0.42, cy - r * 0.95, r * 0.84, r * 0.55);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(cx - r * 0.42, cy - r * 0.52, r * 0.84, r * 0.12);
  // Eyes and a suspicious moustache-or-smile.
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath(); ctx.arc(cx - r * 0.16, cy - r * 0.14, r * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.16, cy - r * 0.14, r * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = Math.max(1.2, r * 0.05); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy + r * 0.08, r * 0.18, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = '#a9823f'; ctx.lineWidth = 2; ctx.stroke();
}

function drawFoundRings(panel) {
  for (const slipId of state.foundOrder) {
    const slip = state.town.slips[slipId];
    const p = slipPoint(slip, panel);
    const age = FROZEN ? 9999 : nowMs - (state.foundAt.get(slipId) || 0);
    const settle = age < 380 ? 1 + Math.sin((age / 380) * Math.PI) * 0.45 : 1;
    const r = 27 * settle;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 8; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#d92b1f'; ctx.lineWidth = 4.5; ctx.stroke();
    // Number badge.
    const bx = p.x + r * 0.78, by = p.y - r * 0.78;
    ctx.beginPath(); ctx.arc(bx, by, 11.5, 0, Math.PI * 2);
    ctx.fillStyle = '#d92b1f'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; ctx.stroke();
    text(String(state.found.get(slipId)), bx, by + 0.5, 'bold 13px Georgia, serif', '#fff', 'center');
  }
}

function drawHintRing(panel) {
  if (!state.hint) return;
  const slip = state.town.slips[state.hint.slipId];
  if (state.found.has(slip.id)) { state.hint = null; return; }
  const p = slipPoint(slip, panel);
  const age = FROZEN ? 5000 : nowMs - state.hint.startedAt;
  const t = Math.min(1, age / 5200);
  const r = 168 - t * 96; // narrows toward the slip, never points at it
  ctx.save();
  ctx.setLineDash([12, 9]);
  ctx.lineDashOffset = FROZEN ? 0 : -nowMs / 40;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 6; ctx.stroke();
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.strokeStyle = '#d92b1f'; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.restore();
  const labelY = Math.max(panel.y + 15, p.y - r - 13);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 5;
  text('✦ HINT — NARROWING', p.x, labelY, 'bold 12.5px Georgia, serif', '#ffe082', 'center');
  ctx.restore();
}

function drawLoupe() {
  if (!state.loupe) return;
  const m = state.mouse;
  let srcPanel = null, otherPanel = null;
  if (inside(m, PANEL_L)) { srcPanel = PANEL_L; otherPanel = PANEL_R; }
  else if (inside(m, PANEL_R)) { srcPanel = PANEL_R; otherPanel = PANEL_L; }
  else return;
  const rel = { x: m.x - srcPanel.x, y: m.y - srcPanel.y };
  const R = 112, zoom = state.zoom;
  for (const panel of [PANEL_L, PANEL_R]) {
    const objects = panel === PANEL_L || state.blink ? state.town.objects : state.town.forgedObjects;
    const cx = panel.x + rel.x, cy = panel.y + rel.y;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    ctx.translate(cx, cy); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy);
    drawScene(ctx, state.town, objects, panel,
      panel === PANEL_L || state.blink ? 'ORIGINAL' : 'FORGERY', '');
    ctx.restore();
    // Rings magnify too, so found slips stay marked inside the glass.
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    ctx.translate(cx, cy); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy);
    drawFoundRings(panel);
    ctx.restore();
    // Brass rim, glass sheen, handle.
    ctx.beginPath(); ctx.arc(cx, cy, R + 5, 0, Math.PI * 2);
    ctx.strokeStyle = '#8a6d1f'; ctx.lineWidth = 11; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R + 5, 0, Math.PI * 2);
    ctx.strokeStyle = '#e8c766'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R - 1, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(0.72);
    rr(ctx, R - 2, -8, 58, 16, 8);
    ctx.fillStyle = '#6e4525'; ctx.fill();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(cx - R * 0.38, cy - R * 0.48, R * 0.34, R * 0.15, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.20)'; ctx.fill();
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 5;
    text((panel === PANEL_L || state.blink ? '◉ ORIGINAL ×' : '◉ FORGERY ×') + zoom.toFixed(1), cx, cy + R - 15,
      'bold 13px Georgia, serif', '#ffe082', 'center');
    ctx.restore();
  }
}

const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

function drawFx() {
  for (const s of state.sparks) {
    const age = (nowMs - s.at) / 650;
    if (age > 1) continue;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + s.seed;
      const d = 12 + age * 38;
      const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d - age * 14;
      ctx.globalAlpha = 1 - age;
      text('✦', x, y, `${13 - age * 5}px Georgia, serif`, '#ffd94d', 'center');
    }
    ctx.globalAlpha = 1;
  }
  for (const p of state.popups) {
    const age = (nowMs - p.at) / 1100;
    if (age > 1) continue;
    ctx.globalAlpha = 1 - age * age;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 5;
    text(p.text, p.x, p.y - age * 46, 'bold 23px Georgia, serif', p.colour, 'center');
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  for (const wmark of state.wrongs) {
    const age = (nowMs - wmark.at) / 700;
    if (age > 1) continue;
    ctx.globalAlpha = 1 - age;
    ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    const r = 17;
    ctx.beginPath();
    ctx.moveTo(wmark.x - r, wmark.y - r); ctx.lineTo(wmark.x + r, wmark.y + r);
    ctx.moveTo(wmark.x + r, wmark.y - r); ctx.lineTo(wmark.x - r, wmark.y + r);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  state.sparks = state.sparks.filter((s) => nowMs - s.at < 700);
  state.popups = state.popups.filter((p) => nowMs - p.at < 1150);
  state.wrongs = state.wrongs.filter((w) => nowMs - w.at < 750);
}

function drawPlay() {
  drawTopBar();
  drawScene(ctx, state.town, state.town.objects, PANEL_L,
    'ORIGINAL', `${state.town.name} · as the maker left it`);
  // Blink comparator: while held, the forgery panel flips to the original
  // so slips jump out by flicker, exactly like an astronomer's comparator.
  drawScene(ctx, state.town,
    state.blink ? state.town.objects : state.town.forgedObjects, PANEL_R,
    state.blink ? '◐ ORIGINAL — BLINK' : 'FORGERY',
    state.blink ? 'blink comparator: release to see the forgery again'
      : `${state.town.name} · as the forger copied it`);
  if (state.blink) {
    rr(ctx, PANEL_R.x + PANEL_R.w / 2 - 190, PANEL_R.y + 12, 380, 30, 9);
    ctx.fillStyle = 'rgba(110,31,31,0.92)'; ctx.fill();
    ctx.strokeStyle = '#ffe082'; ctx.lineWidth = 2; ctx.stroke();
    text('◐ BLINK COMPARATOR — SHOWING ORIGINAL', PANEL_R.x + PANEL_R.w / 2, PANEL_R.y + 27.5,
      'bold 14.5px Georgia, serif', '#fff3c4', 'center');
  }
  drawHintRing(PANEL_L); drawHintRing(PANEL_R);
  drawFoundRings(PANEL_L); drawFoundRings(PANEL_R);
  drawLoupe();
  drawBottomTabs();
  drawFx();
}

// ---------------------------------------------------------------- atlas
const thumbCache = new Map();
function thumbnail(s, t) {
  const key = townKey(s, t);
  if (thumbCache.has(key)) return thumbCache.get(key);
  const town = buildTown(s, t);
  const c = document.createElement('canvas');
  c.width = 380; c.height = 247;
  const g = c.getContext('2d');
  g.scale(380 / 618, 247 / 402);
  drawScene(g, town, town.objects, { x: 0, y: 0, w: 618, h: 402 }, 'ORIGINAL', town.name);
  thumbCache.set(key, c);
  return c;
}

function starsText(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }

function drawAtlas() {
  // Header plate.
  rr(ctx, 12, 10, W - 24, 86, 14);
  const g = ctx.createLinearGradient(0, 10, 0, 96);
  g.addColorStop(0, '#43331c'); g.addColorStop(1, '#2e2110');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2; ctx.stroke();
  text("THE FORGER'S MODEL TOWNS", W / 2, 36, 'bold 37px Georgia, serif', '#fdf6dd', 'center');
  text('24 dioramas  ·  264 slips  ·  6 sets  ·  one forger among six suspects — name her',
    W / 2, 66, 'italic 16.5px Georgia, serif', '#e8d9a8', 'center');
  const clearedCount = Object.keys(state.progress.cleared)
    .filter((k) => /^\d-\d$/.test(k)).length;
  const foundCount = evidenceTypes().length;
  text(`CASE PROGRESS  ${clearedCount}/24 towns cleared  ·  ${foundCount}/${TOTAL_SLIPS} slips sealed as evidence`,
    30, 86, 'bold 12.5px Georgia, serif', '#b8a06a');
  text(`⚖ VERIFIER RANK: ${verifierRank(clearedCount)}`,
    W - 30, 86, 'bold 12.5px Georgia, serif', '#e8c766', 'right');
  const dailyMeta = dailyTownMeta(todayStr());
  const dailyDone = !!state.progress.cleared['daily-' + todayStr()];
  button(24, 14, 232, 32,
    `☀ DAILY TOWN · 11 slips${dailyDone ? ' · ✓ cleared' : ''}`,
    () => { startDaily(); sfxClick(); }, { size: 12.5, active: dailyDone });
  text(`a new forgery every day · today: ${dailyMeta.short}, ${dailyMeta.timeOfDay}`,
    28, 58, 'italic 11px Georgia, serif', '#b8a06a');
  button(1006, 14, 118, 30, '⚖ CASE FILE', () => { state.screen = 'case'; sfxClick(); }, { size: 13 });
  button(1132, 14, 118, 30, isMuted() ? '♪ SOUND OFF' : '♪ SOUND ON', () => setMuted(!isMuted()), { size: 12 });

  // Six shelves, four towns each.
  const colW = (W - 24 - 5 * 10) / 6;
  SETS.forEach((set, s) => {
    const x = 12 + s * (colW + 10);
    rr(ctx, x, 106, colW, 30, 8);
    ctx.fillStyle = '#372a18'; ctx.fill();
    ctx.strokeStyle = '#a9823f'; ctx.lineWidth = 1.4; ctx.stroke();
    text(set.short.toUpperCase(), x + colW / 2, 117, 'bold 13.5px Georgia, serif', '#f3e5bb', 'center');
    text(`SET ${['I', 'II', 'III', 'IV', 'V', 'VI'][s]} · 44 slips`, x + colW / 2, 130.5,
      '10.5px Georgia, serif', '#b8a06a', 'center');
    // A wax stamp seals a shelf once all four of its towns are cleared.
    if ([0, 1, 2, 3].every((t) => isCleared(s, t))) {
      drawWaxSeal(x + colW - 15, 121, 13);
    }
    for (let t = 0; t < 4; t++) {
      const y = 142 + t * 150;
      const unlocked = isUnlocked(s, t);
      const cleared = isCleared(s, t);
      const stars = state.progress.stars[townKey(s, t)] || 0;
      parchment(x, y, colW, 146, 10);
      if (unlocked) {
        ctx.save();
        rr(ctx, x + 6, y + 6, colW - 12, 92, 7); ctx.clip();
        // Crop (never squash) the 380x247 thumbnail to the card's aspect.
        const tw = colW - 12, srcH = 380 * 92 / tw;
        ctx.drawImage(thumbnail(s, t), 0, (247 - srcH) / 2, 380, srcH, x + 6, y + 6, tw, 92);
        ctx.restore();
        buttons.push({ x, y, w: colW, h: 146, action: () => { startTown(s, t); sfxClick(); } });
      } else {
        rr(ctx, x + 6, y + 6, colW - 12, 92, 7);
        ctx.fillStyle = '#4a3a26'; ctx.fill();
        text('🔒', x + colW / 2, y + 42, '30px Georgia, serif', '#d9c48f', 'center');
        text('clear the town above', x + colW / 2, y + 72, 'italic 11px Georgia, serif', '#d9c48f', 'center');
      }
      text(set.towns[t], x + colW / 2, y + 110, 'bold 13.5px Georgia, serif', '#3d2a14', 'center');
      const slips = [9, 10, 12, 13][t];
      text(`${slips} slips · ${['dawn', 'midday', 'golden hour', 'dusk'][(s + t) % 4]}`,
        x + colW / 2, y + 125, '11.5px Georgia, serif', '#7a5c33', 'center');
      text(cleared ? starsText(stars) + '  CLEARED' : unlocked ? '☆☆☆  unsolved' : '☆☆☆  locked',
        x + colW / 2, y + 138, `bold 12px Georgia, serif`, cleared ? '#b8860b' : '#9a7c4a', 'center');
    }
  });

  // Footer: how to play, in one ledger strip.
  parchment(12, 748, W - 24, 42, 10);
  text('HOW TO PLAY — click a difference on either model · zoom follows your mouse (wheel / [L]) · hold [Space] blink comparator · evidence sealed until you accuse.',
    W / 2, 769, '13.5px Georgia, serif', '#4a2f18', 'center');
}

// ---------------------------------------------------------------- clear cert
function drawClear() {
  drawPlay();
  ctx.fillStyle = 'rgba(20,12,4,0.62)'; ctx.fillRect(0, 0, W, H);
  const x = 330, y = 120, w = 620, h = 520;
  parchment(x, y, w, h, 16);
  drawWaxSeal(x + w - 58, y + 58, 34);
  text('CERTIFICATE OF EXAMINATION', x + w / 2, y + 46, 'bold 15px Georgia, serif', '#8e2323', 'center');
  text(state.town.name, x + w / 2, y + 86, 'bold 38px Georgia, serif', '#3d2a14', 'center');
  text(`${state.town.theme.name} · all ${state.town.slips.length} slips found and entered in the ledger`,
    x + w / 2, y + 116, 'italic 14.5px Georgia, serif', '#7a5c33', 'center');
  const info = state.clearInfo || { stars: 3, accuracy: 100 };
  text(starsText(info.stars), x + w / 2, y + 162, '52px Georgia, serif', '#d4a017', 'center');
  const rows = [
    ['Score', state.score.toLocaleString('en-US')],
    ['Time taken', fmtTime(state.elapsed)],
    ['Accuracy', info.accuracy + '%'],
    ['Wrong clicks', String(state.mistakes)],
    ['Hints used', String(state.hintsUsed)],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 205 + i * 30;
    text(k, x + 90, ry, '15px Georgia, serif', '#5a4020');
    ctx.strokeStyle = 'rgba(140,105,55,0.45)'; ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.moveTo(x + 230, ry + 5); ctx.lineTo(x + w - 160, ry + 5); ctx.stroke();
    ctx.setLineDash([]);
    text(v, x + w - 90, ry, 'bold 17px Georgia, serif', '#3d2a14', 'right');
  });
  // Slip-type breakdown of this town.
  text('SLIPS BY TYPE', x + w / 2, y + 372, 'bold 12.5px Georgia, serif', '#8e2323', 'center');
  const counts = {};
  for (const s of state.town.slips) counts[s.type] = (counts[s.type] || 0) + 1;
  SLIP_TYPES.forEach((t, i) => {
    const cx = x + 62 + (i % 4) * 132, cy = y + 398 + Math.floor(i / 4) * 34;
    rr(ctx, cx, cy - 13, 122, 26, 7);
    ctx.fillStyle = 'rgba(255,252,240,0.7)'; ctx.fill();
    ctx.strokeStyle = 'rgba(140,105,55,0.6)'; ctx.stroke();
    text(`${t} ×${counts[t] || 0}`, cx + 61, cy, 'bold 12px Georgia, serif', '#4a2f18', 'center');
  });
  const next = nextTown();
  if (next) {
    button(x + 60, y + h - 58, 230, 40, `▶ NEXT: ${SETS[next[0]].towns[next[1]].toUpperCase()}`,
      () => startTown(next[0], next[1]), { size: 13 });
  }
  button(x + (next ? 310 : 90), y + h - 58, 180, 40, '▦ ATLAS', () => { state.screen = 'atlas'; }, { size: 14 });
  button(x + (next ? 505 : 300), y + h - 58, next ? 90 : 230, 40, '⚖ ACCUSE',
    () => { state.screen = 'case'; }, { size: 13 });
}
function nextTown() {
  if (state.daily) return null;
  if (state.townIdx < 3) return [state.setIdx, state.townIdx + 1];
  if (state.setIdx < 5) return [state.setIdx + 1, 0];
  return null;
}

// ---------------------------------------------------------------- case file
function drawCase() {
  rr(ctx, 12, 10, W - 24, 78, 14);
  const g = ctx.createLinearGradient(0, 10, 0, 88);
  g.addColorStop(0, '#43331c'); g.addColorStop(1, '#2e2110');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2; ctx.stroke();
  text('THE CASE FILE — NAME THE FORGER', W / 2, 36, 'bold 32px Georgia, serif', '#fdf6dd', 'center');
  const types = evidenceTypes();
  text(`Six people held a key to the workshop. Each leaves a signature pair of slips.  Sealed evidence: ${types.length} slips, types only.`,
    W / 2, 66, 'italic 14.5px Georgia, serif', '#e8d9a8', 'center');
  button(24, 24, 110, 34, '◀ BACK', () => { state.screen = state.town ? 'play' : 'atlas'; sfxClick(); }, { size: 13 });
  button(1146, 24, 110, 34, '▦ ATLAS', () => { state.screen = 'atlas'; sfxClick(); }, { size: 13 });

  const scores = evidenceScores(types);
  const top = Math.max(...scores, 1);
  const cw = (W - 24 - 2 * 14) / 3, ch = 262;
  SUSPECTS.forEach((s, i) => {
    const x = 12 + (i % 3) * (cw + 14), y = 100 + Math.floor(i / 3) * (ch + 14);
    const selected = state.selectedSuspect === i;
    const lead = scores[i] === top && scores[i] > 0;
    parchment(x, y, cw, ch, 14);
    if (selected) {
      rr(ctx, x - 3, y - 3, cw + 6, ch + 6, 16);
      ctx.strokeStyle = '#d92b1f'; ctx.lineWidth = 3.4; ctx.stroke();
    }
    drawPortrait(x + 62, y + 66, 48, s);
    text(s.name, x + 126, y + 40, 'bold 21px Georgia, serif', '#3d2a14');
    text(s.role, x + 127, y + 64, 'italic 14px Georgia, serif', '#7a5c33');
    text(`“${s.tell}”`, x + 127, y + 88, 'italic 13px Georgia, serif', '#8e2323');
    // Signature types.
    s.types.forEach((t, ti) => {
      const tx = x + 126 + ti * 118;
      rr(ctx, tx, y + 104, 110, 26, 8);
      ctx.fillStyle = '#372a18'; ctx.fill();
      ctx.strokeStyle = '#c9a227'; ctx.stroke();
      text(t, tx + 55, y + 117.5, 'bold 13px Georgia, serif', '#f3e5bb', 'center');
    });
    text(TYPE_BLURB[s.types[0]] + '; ' + TYPE_BLURB[s.types[1]] + '.',
      x + 20, y + 152, '12.5px Georgia, serif', '#5a4020');
    // Evidence meter.
    text('SEALED EVIDENCE', x + 20, y + 182, 'bold 11px Georgia, serif', '#8e2323');
    text(`${scores[i]} matching slips`, x + cw - 20, y + 182, 'bold 12.5px Georgia, serif', '#4a2f18', 'right');
    rr(ctx, x + 20, y + 194, cw - 40, 16, 8);
    ctx.fillStyle = 'rgba(90,60,30,0.22)'; ctx.fill();
    if (scores[i] > 0) {
      rr(ctx, x + 20, y + 194, Math.max(16, (cw - 40) * scores[i] / top), 16, 8);
      ctx.fillStyle = lead ? '#c0392b' : '#a9823f'; ctx.fill();
    }
    if (lead) text('▲ STRONGEST MATCH', x + cw / 2, y + 226, 'bold 12px Georgia, serif', '#c0392b', 'center');
    button(x + 20, y + ch - 44, cw - 40, 34,
      selected ? '⚖ ACCUSE ' + s.name.split(' ')[0].toUpperCase() + '  [Enter]' : 'Select ' + s.name.split(' ')[0],
      () => {
        if (state.selectedSuspect === i) accuse(i);
        else { state.selectedSuspect = i; sfxClick(); }
      }, { active: selected, size: 13.5 });
  });

  parchment(12, 664, W - 24, 124, 12);
  text('HOW THE EVIDENCE READS', 32, 688, 'bold 14px Georgia, serif', '#8e2323');
  const lines = [
    'Every slip you find is sealed with its type alone — where it hid is not written down. The forger cannot help repeating her habits:',
    'her two signature types turn up far more often than anyone else’s. Deduce from types, watch the meters, then accuse — the seal breaks.',
    'A wrong accusation costs nothing but pride — the real forger keeps forging until you name her.  [1–6] select · [Enter] accuse · [Esc] back',
  ];
  lines.forEach((ln, i) => text(ln, 32, 712 + i * 24, '14.5px Georgia, serif', '#4a2f18'));
  drawWaxSeal(W - 70, 726, 34);

  if (state.accused !== null) drawVerdict();
}

function accuse(i) {
  state.accused = i;
  state.verdictAt = nowMs;
  sfxStamp();
  announce(i === CULPRIT ? 'Guilty. Case closed.' : 'Not the forger. Keep looking.');
}

// The seal breaks at the accusation: only now are the ledger sentences
// read aloud — real slips from real towns, the culprit's signature first.
function unsealedSentences() {
  const sig = SUSPECTS[CULPRIT].types;
  const mine = [], others = [];
  for (let si = 0; si < 6; si++) for (let ti = 0; ti < 4; ti++) {
    for (const sl of buildTown(si, ti).slips) {
      (sig.includes(sl.type) ? mine : others).push(sl);
    }
  }
  return mine.slice(0, 6).concat(others.slice(0, 2));
}

function drawVerdict() {
  const guilty = state.accused === CULPRIT;
  const s = SUSPECTS[state.accused];
  ctx.fillStyle = 'rgba(20,12,4,0.55)'; ctx.fillRect(0, 0, W, H);
  const x = 170, y = 104, w = 940, h = 572;
  parchment(x, y, w, h, 16);
  drawWaxSeal(x + w - 52, y + 50, 30);
  // Left: the accused, the story, the stamp.
  drawPortrait(x + 215, y + 92, 54, s);
  text(s.name.toUpperCase(), x + 215, y + 176, 'bold 30px Georgia, serif', '#3d2a14', 'center');
  text(s.role, x + 215, y + 200, 'italic 14px Georgia, serif', '#7a5c33', 'center');
  const body = guilty
    ? ['The seal breaks. Slip after slip bore', 'her signature — lamps left dark, roofs', 'repainted in the night. Petra Lindqvist,', 'the lamp-lighter, forged all twenty-four', 'towns to sell the originals across the river.']
    : [`The guild shakes its head. ${s.name.split(' ')[0]}’s`, 'signature does not match the sealed', 'evidence. The true forger is still at', 'work — clear more towns and read the', 'slip types again.'];
  body.forEach((ln, i) => text(ln, x + 215, y + 232 + i * 23, '15px Georgia, serif', '#4a2f18', 'center'));
  if (guilty) {
    const scores = evidenceScores(evidenceTypes());
    text(`Sealed ledger: ${evidenceTypes().length} slips · ${s.types.join(' + ')} · ${scores[state.accused]} matching`,
      x + 215, y + 362, 'bold 12.5px Georgia, serif', '#8e2323', 'center');
  }
  const age = FROZEN ? 9999 : nowMs - state.verdictAt;
  const slam = age < 260 ? 1.7 - (age / 260) * 0.7 : 1;
  ctx.save();
  ctx.translate(x + 215, y + 442);
  ctx.rotate(-0.13); ctx.scale(slam, slam);
  ctx.globalAlpha = age < 120 ? age / 120 : 1;
  rr(ctx, -185, -48, 370, 96, 12);
  ctx.strokeStyle = guilty ? '#b01e1e' : '#5d6d7e'; ctx.lineWidth = 7; ctx.stroke();
  rr(ctx, -173, -37, 346, 74, 9);
  ctx.strokeStyle = guilty ? 'rgba(176,30,30,0.7)' : 'rgba(93,109,126,0.7)';
  ctx.lineWidth = 2.4; ctx.stroke();
  text(guilty ? 'GUILTY' : 'NOT THE FORGER', 0, -13, 'bold 46px Georgia, serif',
    guilty ? '#b01e1e' : '#5d6d7e', 'center');
  text(guilty ? '★ CASE CLOSED ★' : 'THE CASE REMAINS OPEN', 0, 26,
    'bold 19px Georgia, serif', guilty ? '#b01e1e' : '#5d6d7e', 'center');
  ctx.restore();

  // Right: the unsealed ledger, read aloud at last.
  const lx = x + 452, lw = w - 452 - 28;
  ctx.strokeStyle = 'rgba(140,105,55,0.5)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x + 432, y + 28); ctx.lineTo(x + 432, y + h - 84); ctx.stroke();
  text('✒ THE LEDGER, UNSEALED', lx, y + 34, 'bold 16px Georgia, serif', '#8e2323');
  text('sealed during the hunt — read only now, at the accusation',
    lx, y + 56, 'italic 12px Georgia, serif', '#7a5c33');
  unsealedSentences().forEach((slip, i) => {
    const ey = y + 84 + i * 52;
    ctx.beginPath(); ctx.arc(lx + 10, ey + 6, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#c0392b'; ctx.fill();
    ctx.strokeStyle = '#fdf6dd'; ctx.lineWidth = 1.7; ctx.stroke();
    text(String(i + 1), lx + 10, ey + 6.5, 'bold 11.5px Georgia, serif', '#fff', 'center');
    wrap(slip.sentence, 52).slice(0, 2).forEach((ln, li) => {
      text(ln, lx + 26, ey + li * 15, '13px Georgia, serif', '#3d2a14');
    });
    text(slip.type, lx + lw - 4, ey, 'bold 9px Georgia, serif', '#a93226', 'right');
  });

  button(x + 60, y + h - 54, 260, 38, guilty ? '▦ BACK TO THE ATLAS' : '◀ RECONSIDER',
    () => { state.accused = null; if (guilty) state.screen = 'atlas'; }, { size: 13.5 });
  if (guilty) {
    button(x + w - 320, y + h - 54, 260, 38, '⚖ READ THE CASE FILE',
      () => { state.accused = null; }, { size: 13.5 });
  }
}

// ---------------------------------------------------------------- gameplay
function tryClick(mx, my) {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      if (b.hold === 'blink') { setBlink(true); return; }
      b.action(); return;
    }
  }
  if (state.screen !== 'play') return;
  const panel = inside({ x: mx, y: my }, PANEL_L) ? PANEL_L
    : inside({ x: mx, y: my }, PANEL_R) ? PANEL_R : null;
  if (!panel) return;
  // Nearest unfound slip within its click radius wins.
  let best = null, bestD = 1e9;
  for (const slip of state.town.slips) {
    if (state.found.has(slip.id)) continue;
    const p = slipPoint(slip, panel);
    const d = Math.hypot(mx - p.x, my - p.y);
    if (d < slip.r && d < bestD) { best = slip; bestD = d; }
  }
  if (best) {
    const order = state.found.size + 1;
    state.found.set(best.id, order);
    state.foundOrder.push(best.id);
    state.foundAt.set(best.id, nowMs);
    const quick = nowMs - state.lastFindAt < 6000;
    state.combo = quick ? Math.min(9, state.combo + 1) : 1;
    state.lastFindAt = nowMs;
    const gained = 400 * state.combo + Math.round(state.timeLeft);
    state.score += gained;
    for (const pn of [PANEL_L, PANEL_R]) {
      const p = slipPoint(best, pn);
      state.sparks.push({ x: p.x, y: p.y, at: nowMs, seed: Math.random() * 6 });
    }
    const p = slipPoint(best, panel);
    state.popups.push({ x: p.x, y: p.y - 34, text: `+${gained}`, at: nowMs, colour: '#ffd94d' });
    if (state.combo >= 3) {
      state.popups.push({ x: p.x, y: p.y - 62, text: `COMBO ×${state.combo}`, at: nowMs, colour: '#ff9d8a' });
    }
    // Enter the slip into the permanent ledger evidence.
    const key = state.daily ? 'daily-' + state.town.dailyDate : townKey(state.setIdx, state.townIdx);
    const ev = state.progress.evidence[key] || (state.progress.evidence[key] = []);
    if (ev.length < state.town.slips.length) ev.push(best.type);
    saveProgress();
    state.message = `Slip ${order} sealed — ${best.type}. Where it hid stays sealed until the accusation.`;
    state.messageAt = nowMs;
    announce(`Found and sealed. Type ${best.type}. ${state.town.slips.length - state.found.size} left.`);
    sfxFind(state.combo);
    if (state.hint && state.hint.slipId === best.id) state.hint = null;
    if (state.found.size === state.town.slips.length) townCleared();
  } else {
    state.mistakes++;
    state.combo = 0;
    state.timeLeft = Math.max(0, state.timeLeft - 10);
    state.wrongs.push({ x: mx, y: my, at: nowMs });
    state.popups.push({ x: mx, y: my - 26, text: '−10s', at: nowMs, colour: '#ff8a7a' });
    state.message = 'No slip there — the copy matches. Ten seconds for the false alarm.';
    state.messageAt = nowMs;
    sfxWrong();
  }
}

function townCleared() {
  const clicks = state.found.size + state.mistakes;
  const accuracy = Math.round((state.found.size / Math.max(1, clicks)) * 100);
  let stars = 1;
  if (accuracy >= 70 && state.hintsUsed <= 2) stars = 2;
  if (accuracy >= 88 && state.hintsUsed === 0 && state.timeLeft > 40) stars = 3;
  state.score += Math.round(state.timeLeft) * 5;
  state.clearInfo = { stars, accuracy };
  const key = state.daily ? 'daily-' + state.town.dailyDate : townKey(state.setIdx, state.townIdx);
  state.progress.cleared[key] = true;
  state.progress.stars[key] = Math.max(state.progress.stars[key] || 0, stars);
  saveProgress();
  state.screen = 'clear';
  sfxClear();
  announce(`${state.town.name} cleared with ${stars} stars.`);
}

// ---------------------------------------------------------------- input
function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (W / r.width),
    y: (e.clientY - r.top) * (H / r.height),
  };
}
canvas.addEventListener('pointermove', (e) => { state.mouse = toLogical(e); });
canvas.addEventListener('wheel', (e) => {
  if (state.screen !== 'play') return;
  e.preventDefault();
  state.mouse = toLogical(e);
  const i = ZOOM_LEVELS.indexOf(state.zoom);
  if (e.deltaY < 0) { state.loupe = true; state.zoom = ZOOM_LEVELS[Math.min(ZOOM_LEVELS.length - 1, i + 1)]; }
  else if (i > 0) state.zoom = ZOOM_LEVELS[i - 1];
  else state.loupe = false;
}, { passive: false });
canvas.addEventListener('pointerdown', (e) => {
  startMusicBox();
  state.mouse = toLogical(e);
  tryClick(state.mouse.x, state.mouse.y);
});
window.addEventListener('pointerup', () => setBlink(false));
window.addEventListener('blur', () => setBlink(false));
window.addEventListener('keydown', (e) => {
  startMusicBox();
  const k = e.key.toLowerCase();
  if ((k === ' ' || k === 'b') && state.screen === 'play') {
    e.preventDefault();
    if (!e.repeat) setBlink(true);
  }
  else if (k === 'l' && state.screen === 'play') toggleLoupe();
  else if (k === 'tab' && state.screen === 'play') {
    e.preventDefault();
    const ids = TABS.map((t) => t[0]);
    state.tab = ids[(ids.indexOf(state.tab) + 1) % ids.length];
  }
  else if (k === 'h' && state.screen === 'play') useHint();
  else if (k === 'r' && (state.screen === 'play' || state.screen === 'clear')) {
    if (state.daily) startDaily(); else startTown(state.setIdx, state.townIdx);
  }
  else if (k === 'c') { state.screen = 'case'; }
  else if (k === 'escape') {
    if (state.accused !== null) state.accused = null;
    else state.screen = 'atlas';
  } else if (k === 'enter' && state.screen === 'case' && state.accused === null) {
    accuse(state.selectedSuspect);
  } else if (['1', '2', '3', '4', '5', '6'].includes(k)) {
    if (state.screen === 'case') state.selectedSuspect = Number(k) - 1;
    else if (state.screen === 'atlas') startTown(Number(k) - 1, 0);
  } else if (k.startsWith('arrow') && state.screen === 'atlas') {
    const d = k === 'arrowright' ? 1 : k === 'arrowleft' ? -1 : 0;
    if (d) startTown((state.setIdx + d + 6) % 6, 0);
  }
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'b') setBlink(false);
});

// ---------------------------------------------------------------- shots
function setupShot() {
  if (SHOT === 'cover') {
    startTown(4, 3); // Windmill Height, sky gardens at dusk, 13 slips
    const ids = state.town.slips.slice(0, 10).map((s) => s.id);
    ids.forEach((id, i) => {
      state.found.set(id, i + 1); state.foundOrder.push(id); state.foundAt.set(id, -9999);
    });
    state.score = 12480; state.combo = 5; state.timeLeft = 133; state.elapsed = 212;
    state.hintsLeft = 2; state.mistakes = 1;
    state.message = '';
    state.messageAt = 0;
    seedEvidence(44);
  } else if (SHOT === 'loupe') {
    startTown(4, 2); // The Hanging Orchards, 12 slips
    state.town.slips.slice(0, 6).forEach((s, i) => {
      state.found.set(s.id, i + 1); state.foundOrder.push(s.id); state.foundAt.set(s.id, -9999);
    });
    state.score = 7240; state.combo = 4; state.timeLeft = 241; state.elapsed = 95;
    state.hintsLeft = 2;
    const unfound = state.town.slips.slice(6);
    const central = unfound.slice().sort((a, b) => {
      const pa = slipPoint(a, PANEL_L), pb = slipPoint(b, PANEL_L);
      const da = Math.hypot(pa.x - (PANEL_L.x + 300), pa.y - (PANEL_L.y + 275));
      const db = Math.hypot(pb.x - (PANEL_L.x + 300), pb.y - (PANEL_L.y + 275));
      return da - db;
    });
    state.mouse = { x: PANEL_L.x + 298, y: PANEL_L.y + 252 };
    state.loupe = true;
    // Hint ring on an unfound slip well away from the glass, inside the panel.
    const hintSlip = unfound.slice().sort((a, b) => {
      const score = (sl) => {
        const pt = slipPoint(sl, PANEL_L);
        const rx = pt.x - PANEL_L.x, ry = pt.y - PANEL_L.y;
        const inFrame = rx > 105 && rx < 520 && ry > 120 && ry < 430 ? 0 : -500;
        return inFrame + Math.hypot(rx - 298, ry - 282);
      };
      return score(b) - score(a);
    })[0];
    state.hint = { slipId: hintSlip.id, startedAt: -5100 };
    state.message = 'Twin loupe on. The hint ring narrows — it never points.';
    state.messageAt = 9000;
    seedEvidence(90);
  } else if (SHOT === 'atlas') {
    state.screen = 'atlas';
    const pattern = [3, 3, 2, 3, 3, 2, 3, 2, 3, 2, 2, 0, 3, 2, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0];
    pattern.forEach((stars, i) => {
      if (!stars) return;
      const s = Math.floor(i / 4), t = i % 4;
      state.progress.cleared[townKey(s, t)] = true;
      state.progress.stars[townKey(s, t)] = stars;
    });
    seedEvidence(150);
  } else if (SHOT === 'verdict') {
    state.screen = 'case';
    seedEvidence(TOTAL_SLIPS);
    state.selectedSuspect = CULPRIT;
    state.accused = CULPRIT;
    state.verdictAt = -9999;
  }
}

// Fill the evidence ledger with real slip types from real towns, so the
// suspect meters in screenshots reflect the actual generated case.
function seedEvidence(upTo) {
  state.progress.evidence = {};
  let n = 0;
  for (let s = 0; s < 6 && n < upTo; s++) {
    for (let t = 0; t < 4 && n < upTo; t++) {
      const town = buildTown(s, t);
      const types = town.slips.map((sl) => sl.type).slice(0, upTo - n);
      state.progress.evidence[townKey(s, t)] = types;
      n += types.length;
    }
  }
}

// ---------------------------------------------------------------- loop
let lastT = performance.now();
function frame(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000);
  lastT = t;
  nowMs = FROZEN ? 10000 : t;
  setSceneTime(FROZEN ? 4200 : t);
  if (!FROZEN && state.screen === 'play') {
    state.elapsed += dt;
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (nowMs - state.lastFindAt > 6000) state.combo = Math.min(state.combo, 1);
  }
  buttons = [];
  drawDesk();
  if (state.screen === 'atlas') drawAtlas();
  else if (state.screen === 'play') drawPlay();
  else if (state.screen === 'clear') drawClear();
  else if (state.screen === 'case') drawCase();
  requestAnimationFrame(frame);
}

if (SHOT) setupShot();
else state.screen = 'atlas';
requestAnimationFrame(frame);
