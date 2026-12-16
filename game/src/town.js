// Procedural model towns. One seed per town grows a dense little diorama
// of buildings, trees, lamps, people, signs and crates; then the forger's
// slips are chosen from real objects and applied to a copy, each slip
// carrying its type, a ledger sentence, and a click position.
import { makeRng, hashSeed } from './rng.js';
import { SETS, SLIPS_PER_TOWN, SLIP_TYPES, SUSPECTS, CULPRIT, TIMES_OF_DAY } from './data.js';

export const GRID_W = 10;
export const GRID_H = 8;
export const TILE_W = 66;
export const TILE_H = 33;

// Isometric projection shared by drawing, clicking, loupe and tests.
// (gx, gy) are grid coordinates; (ox, oy) is where cell (0,0) lands.
export function project(gx, gy, ox, oy) {
  return {
    x: ox + (gx - gy) * (TILE_W / 2),
    y: oy + (gx + gy) * (TILE_H / 2),
  };
}

const BUILDING_NAMES = [
  'the bakery', 'the tea house', 'the chandlery', 'the inn', 'the bookbinder',
  'the clock shop', 'the sail loft', 'the apothecary', 'the toy shop',
  'the post office', 'the noodle stall house', 'the map shop', 'the bakery annex',
  'the cooperage', 'the lantern shop', 'the schoolhouse', 'the customs hut',
];
const PERSON_NAMES = [
  'the fisherwoman', 'the postman', 'the drummer', 'the kite seller',
  'the old ferryman', 'the bell ringer', 'the flower girl', 'the night watchman',
  'the apprentice', 'the widow with the basket',
];
const TREE_NAMES = ['the pine', 'the cherry tree', 'the palm', 'the plane tree', 'the juniper', 'the blossom tree'];
const COLOUR_NAMES = {
  '#c0392b': 'vermilion', '#2874a6': 'harbour blue', '#b9770e': 'ochre',
  '#7d3c98': 'plum', '#148f77': 'teal', '#ca6f1e': 'burnt orange',
  '#922b21': 'oxblood', '#6c3483': 'violet', '#1a5276': 'ink blue',
  '#935116': 'saddle brown', '#145a32': 'forest green', '#7e5109': 'old gold',
  '#a93226': 'brick red', '#117a65': 'jade', '#b7950b': 'mustard',
  '#1f618d': 'steel blue', '#2471a3': 'fjord blue', '#d35400': 'pumpkin',
  '#2e4053': 'slate', '#e67e22': 'marigold', '#8e44ad': 'amethyst',
  '#16a085': 'sea green', '#2e86c1': 'sky blue', '#d32f2f': 'festival red',
  '#7b1fa2': 'royal purple', '#0288d1': 'lagoon', '#f57c00': 'tangerine',
  '#388e3c': 'leaf green', '#c2185b': 'magenta',
};
const colourName = (hex) => COLOUR_NAMES[hex] || 'a new colour';

function compass(gx, gy) {
  const ns = gy < 2.6 ? 'north' : gy > 5.2 ? 'south' : 'middle';
  const ew = gx < 3.2 ? 'west' : gx > 6.6 ? 'east' : '';
  return (ns + (ew ? '-' + ew : '')).replace('middle-', '');
}

export function townSeed(setIdx, townIdx) {
  return `forgers-model-towns/${SETS[setIdx].id}/${townIdx}`;
}

export function buildTown(setIdx, townIdx, opts = {}) {
  const theme = SETS[setIdx];
  const rng = makeRng(opts.seed || townSeed(setIdx, townIdx));
  const slipCount = opts.slips || SLIPS_PER_TOWN[townIdx];
  const timeOfDay = opts.timeOfDay || TIMES_OF_DAY[(setIdx + townIdx) % 4];

  // --- lay out the diorama -------------------------------------------------
  const pathCells = new Set();
  for (let x = 0; x < GRID_W; x++) pathCells.add(x + ',4');
  for (let y = 0; y < GRID_H; y++) pathCells.add('5,' + y);
  const reserved = new Set(['1,1', '0,1', '1,0', '0,0', '2,1', '1,2']);
  const free = [];
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    const k = x + ',' + y;
    if (!pathCells.has(k) && !reserved.has(k)) free.push([x, y]);
  }
  const cells = rng.shuffle(free);
  let cursor = 0;
  const take = () => cells[cursor++];

  const objects = [];
  let oid = 0;
  const add = (o) => { o.id = oid++; objects.push(o); return o; };

  add({
    kind: 'landmark', gx: 1, gy: 1, name: theme.landmarkName,
    lit: true, num: rng.int(2, 9), flip: false, dir: 1,
    colour: rng.pick(theme.roofs), winSeed: rng.int(1, 99999),
  });

  const buildingNames = rng.shuffle(BUILDING_NAMES);
  for (let i = 0; i < 16; i++) {
    const [gx, gy] = take();
    add({
      kind: 'building', gx, gy, name: buildingNames[i % buildingNames.length],
      wall: rng.pick(theme.walls), roof: rng.pick(theme.roofs),
      h: rng.int(34, 74), floors: rng.int(1, 3),
      lit: rng.chance(0.75), winSeed: rng.int(1, 99999),
      awning: rng.chance(0.55), chimney: rng.chance(0.6),
      dormer: rng.chance(0.5), balcony: rng.chance(0.45),
      flowers: rng.chance(0.6), finial: rng.chance(0.4),
      signWord: rng.chance(0.5) ? rng.pick(theme.signWords) : null,
    });
  }
  for (let i = 0; i < 11; i++) {
    const [gx, gy] = take();
    add({
      kind: 'tree', gx, gy, name: rng.pick(TREE_NAMES),
      colour: rng.pick(theme.treeCol), size: rng.range(0.85, 1.3),
      fruit: rng.chance(0.4), winSeed: rng.int(1, 9999),
    });
  }
  for (let i = 0; i < 6; i++) {
    const [gx, gy] = take();
    add({ kind: 'lamp', gx, gy, name: 'the street lamp', lit: true, colour: '#f7c948' });
  }
  for (let i = 0; i < 6; i++) {
    const [gx, gy] = take();
    add({
      kind: 'crate', gx, gy, name: rng.pick(['the crate stack', 'the barrel pile', 'the fish boxes', 'the tea chests']),
      count: rng.int(2, 4), colour: rng.pick(['#b07a45', '#96613a', '#c08b52']),
    });
  }
  for (let i = 0; i < 4; i++) {
    const [gx, gy] = take();
    add({
      kind: 'sign', gx, gy, name: 'the signpost',
      word: rng.pick(theme.signWords), num: rng.int(2, 9), dir: rng.chance(0.5) ? 1 : -1,
      flip: false, colour: rng.pick(theme.roofs),
    });
  }
  for (let i = 0; i < 5; i++) {
    const [gx, gy] = take();
    add({
      kind: 'flag', gx, gy, name: rng.pick(['the banner', 'the pennant', 'the festival flag']),
      colour: rng.pick(theme.roofs), colour2: rng.pick(theme.walls),
      dir: rng.chance(0.5) ? 1 : -1, flip: false, pattern: rng.int(0, 2),
    });
  }
  for (let i = 0; i < 4; i++) {
    const [gx, gy] = take();
    add({
      kind: 'stall', gx, gy, name: rng.pick(['the market stall', 'the cake stall', 'the ribbon stall']),
      roof: rng.pick(theme.roofs), wall: rng.pick(theme.walls),
      word: rng.pick(theme.signWords), winSeed: rng.int(1, 9999),
    });
  }
  // People stroll the two paths, so they never hide inside a building.
  const personNames = rng.shuffle(PERSON_NAMES);
  const coats = ['#c0392b', '#2874a6', '#148f77', '#b7950b', '#7d3c98', '#ca6f1e', '#2e4053'];
  for (let i = 0; i < 11; i++) {
    const onRow = rng.chance(0.55);
    const gx = onRow ? rng.range(0.4, 9.4) : 5 + rng.range(-0.25, 0.25);
    const gy = onRow ? 4 + rng.range(-0.25, 0.25) : rng.range(0.4, 7.4);
    add({
      kind: 'person', gx, gy, name: personNames[i % personNames.length],
      colour: rng.pick(coats), hat: rng.pick(coats), dir: rng.chance(0.5) ? 1 : -1,
      basket: rng.chance(0.4),
    });
  }

  // Decorative scatter: flowers, stones, tufts — texture, never slips.
  const decor = [];
  for (let i = 0; i < 175; i++) {
    decor.push({
      gx: rng.range(0, GRID_W - 0.2), gy: rng.range(0, GRID_H - 0.2),
      kind: rng.int(0, 3),
      colour: rng.pick(['#ffffff', '#f7c948', '#ef9a9a', '#a5d6a7', '#90caf9', '#ce93d8', '#ffab91']),
    });
  }
  const birds = [];
  for (let i = 0; i < 7; i++) birds.push({ x: rng.range(0.05, 0.95), y: rng.range(0.04, 0.3), s: rng.range(0.7, 1.3) });

  // --- choose the forger's slips -------------------------------------------
  // Every type appears at least once (the chips row must tell the truth);
  // the remaining slips lean hard on the culprit's signature pair.
  const culpritTypes = SUSPECTS[CULPRIT].types;
  const typePlan = rng.shuffle(SLIP_TYPES.slice());
  let extra = slipCount - SLIP_TYPES.length;
  let lean = Math.ceil(extra * 0.65);
  while (extra > 0) {
    if (lean > 0) { typePlan.push(culpritTypes[extra % 2]); lean--; }
    else typePlan.push(rng.pick(SLIP_TYPES));
    extra--;
  }

  const pools = {
    OMITTED: objects.filter((o) => ['tree', 'crate', 'stall', 'flag'].includes(o.kind)),
    TINTED: objects.filter((o) => ['building', 'stall', 'flag'].includes(o.kind)),
    TURNED: objects.filter((o) => ['sign', 'flag'].includes(o.kind)),
    COUNTED: objects.filter((o) => o.kind === 'crate'),
    MIRRORED: objects.filter((o) => ['flag', 'sign'].includes(o.kind)),
    NUMERAL: objects.filter((o) => ['sign', 'landmark'].includes(o.kind)),
    MOVED: objects.filter((o) => ['person', 'crate', 'tree'].includes(o.kind)),
    DARKENED: objects.filter((o) => (o.kind === 'lamp' || o.kind === 'landmark') || (o.kind === 'building' && o.lit)),
  };

  const used = new Set();
  const slips = [];
  const forged = objects.map((o) => ({ ...o }));
  const forgedById = new Map(forged.map((o) => [o.id, o]));
  const removed = new Set();

  const pickTarget = (type) => {
    const cands = rng.shuffle(pools[type].filter((o) => !used.has(o.id)));
    // Prefer targets spread away from slips already planted.
    let best = null, bestScore = -1;
    for (const c of cands.slice(0, 8)) {
      let minD = 99;
      for (const s of slips) minD = Math.min(minD, Math.hypot(c.gx - s.gx, c.gy - s.gy));
      const score = Math.min(minD, 4) + rng.next() * 0.6;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    return best;
  };

  for (const type of typePlan) {
    const target = pickTarget(type);
    if (!target) continue;
    used.add(target.id);
    const f = forgedById.get(target.id);
    const where = compass(target.gx, target.gy);
    let sentence = '';
    let dy = -26;
    if (type === 'OMITTED') {
      removed.add(target.id);
      sentence = `${cap(target.name)} in the ${where} quarter was left out entirely`;
      dy = target.kind === 'tree' ? -34 : -20;
    } else if (type === 'TINTED') {
      const before = target.kind === 'flag' ? target.colour : target.roof;
      let after = rng.pick(theme.roofs);
      if (after === before) after = theme.roofs[(theme.roofs.indexOf(before) + 2) % theme.roofs.length];
      if (target.kind === 'flag') f.colour = after; else f.roof = after;
      sentence = target.kind === 'building'
        ? `${cap(target.name)} roof was repainted ${colourName(after)}, not ${colourName(before)}`
        : `${cap(target.name)} was dyed ${colourName(after)} instead of ${colourName(before)}`;
      dy = target.kind === 'building' ? -(target.h + 14) : -30;
    } else if (type === 'TURNED') {
      f.dir = -target.dir;
      sentence = target.kind === 'sign'
        ? `the “${target.word}” signpost was turned to point the wrong way`
        : `${cap(target.name)} flies toward the ${target.dir > 0 ? 'west' : 'east'} now`;
      dy = -38;
    } else if (type === 'COUNTED') {
      const delta = target.count >= 4 ? -1 : rng.chance(0.5) ? 1 : -1;
      f.count = Math.max(1, target.count + delta);
      sentence = `${cap(target.name)} holds ${f.count} where the original stacked ${target.count}`;
      dy = -22;
    } else if (type === 'MIRRORED') {
      f.flip = true;
      sentence = target.kind === 'flag'
        ? `${cap(target.name)} was sewn mirror-wise, stripe and all`
        : `the “${target.word}” board reads backwards, letter for letter`;
      dy = -38;
    } else if (type === 'NUMERAL') {
      let n = rng.int(2, 9);
      if (n === target.num) n = (n % 9) + 1;
      f.num = n;
      sentence = target.kind === 'landmark'
        ? `${cap(target.name)} clock-face numeral ${target.num} became a ${n}`
        : `the “${target.word}” sign reads ${n} where the original carved ${target.num}`;
      dy = target.kind === 'landmark' ? -92 : -40;
    } else if (type === 'MOVED') {
      const dx = target.gx > 5 ? -0.85 : 0.85;
      f.gx = target.gx + dx;
      f.gy = target.gy + (target.gy > 4 ? -0.35 : 0.35);
      sentence = `${cap(target.name)} stands a full pace from ${target.kind === 'person' ? 'her' : 'its'} true spot`;
      dy = target.kind === 'person' ? -24 : -20;
    } else if (type === 'DARKENED') {
      f.lit = false;
      sentence = target.kind === 'lamp'
        ? `the ${where} street lamp went dark in the copy`
        : target.kind === 'landmark'
          ? `${cap(target.name)} lamp was never lit in the forgery`
          : `every window of ${target.name} went dark`;
      dy = target.kind === 'lamp' ? -44 : target.kind === 'landmark' ? -108 : -target.h * 0.55;
    }
    slips.push({
      id: slips.length, type, objId: target.id,
      gx: target.gx, gy: target.gy, dy, r: 36, sentence,
    });
  }

  const forgedObjects = forged.filter((o) => !removed.has(o.id));

  return {
    setIdx, townIdx, theme,
    name: opts.name || theme.towns[townIdx],
    dailyDate: opts.dailyDate || null,
    timeOfDay,
    objects, forgedObjects, slips, decor, birds,
    pathCells,
  };
}

function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

export function allTownMeta() {
  const out = [];
  for (let s = 0; s < SETS.length; s++) {
    for (let t = 0; t < 4; t++) {
      out.push({
        setIdx: s, townIdx: t, name: SETS[s].towns[t],
        setName: SETS[s].name, slips: SLIPS_PER_TOWN[t],
      });
    }
  }
  return out;
}

// The Daily Town: a bonus forgery seeded by the calendar date — a new
// town every day, 11 slips, on top of (never instead of) the 24/264 case.
export const DAILY_SLIPS = 11;

export function dailyTownMeta(dateStr) {
  const h = hashSeed('forgers-model-towns/daily/' + dateStr);
  const setIdx = h % SETS.length;
  return {
    date: dateStr, setIdx, slips: DAILY_SLIPS,
    setName: SETS[setIdx].name, short: SETS[setIdx].short,
    timeOfDay: TIMES_OF_DAY[(h >>> 3) % 4],
  };
}

export function buildDailyTown(dateStr) {
  const meta = dailyTownMeta(dateStr);
  return buildTown(meta.setIdx, 2, {
    seed: 'forgers-model-towns/daily/' + dateStr,
    slips: DAILY_SLIPS,
    name: 'The Daily Forgery',
    timeOfDay: meta.timeOfDay,
    dailyDate: dateStr,
  });
}
