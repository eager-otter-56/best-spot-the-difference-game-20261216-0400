// Logic tests for THE FORGER'S MODEL TOWNS.
// Run: node tests/logic.test.mjs   (exit code 0 = all green)
import assert from 'node:assert/strict';
import { SETS, SUSPECTS, SLIP_TYPES, SLIPS_PER_TOWN, CULPRIT, evidenceScores, verifierRank } from '../game/src/data.js';
import { buildTown, buildDailyTown, dailyTownMeta, allTownMeta, project, GRID_W, GRID_H } from '../game/src/town.js';
import { sceneScale, mapScenePoint } from '../game/src/iso.js';

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('ok -', name); };

check('there are 6 sets of 4 towns = 24 dioramas', () => {
  assert.equal(SETS.length, 6);
  assert.equal(allTownMeta().length, 24);
  for (const set of SETS) assert.equal(set.towns.length, 4);
});

check('slip ladder is 9/10/12/13 per set, 264 in total', () => {
  assert.deepEqual(SLIPS_PER_TOWN, [9, 10, 12, 13]);
  let total = 0;
  for (let s = 0; s < 6; s++) {
    let setTotal = 0;
    for (let t = 0; t < 4; t++) {
      const town = buildTown(s, t);
      assert.equal(town.slips.length, SLIPS_PER_TOWN[t], `${town.name} slip count`);
      setTotal += town.slips.length;
    }
    assert.equal(setTotal, 44);
    total += setTotal;
  }
  assert.equal(total, 264);
});

check('generation is deterministic: same seed, same town, same slips', () => {
  for (const [s, t] of [[0, 3], [2, 1], [5, 2]]) {
    const a = buildTown(s, t);
    const b = buildTown(s, t);
    assert.deepEqual(
      a.slips.map((x) => [x.type, x.objId, x.sentence]),
      b.slips.map((x) => [x.type, x.objId, x.sentence]),
    );
    assert.deepEqual(
      a.objects.map((o) => [o.kind, o.gx, o.gy]),
      b.objects.map((o) => [o.kind, o.gx, o.gy]),
    );
  }
});

check('different towns are genuinely different dioramas', () => {
  const layouts = new Set();
  for (let s = 0; s < 6; s++) for (let t = 0; t < 4; t++) {
    const town = buildTown(s, t);
    layouts.add(town.objects.map((o) => o.kind[0] + o.gx + ',' + o.gy).join('|'));
  }
  assert.equal(layouts.size, 24);
});

check('every slip has a type, a ledger sentence, and an in-bounds position', () => {
  for (let s = 0; s < 6; s++) for (let t = 0; t < 4; t++) {
    const town = buildTown(s, t);
    const ids = new Set();
    for (const slip of town.slips) {
      assert.ok(SLIP_TYPES.includes(slip.type), `type ${slip.type}`);
      assert.ok(slip.sentence.length > 18, `sentence: ${slip.sentence}`);
      assert.ok(slip.gx >= -0.5 && slip.gx < GRID_W && slip.gy >= -0.5 && slip.gy < GRID_H);
      assert.ok(slip.r >= 28 && slip.r <= 48, 'click radius');
      assert.ok(!ids.has(slip.objId), 'no object carries two slips');
      ids.add(slip.objId);
      const p = project(slip.gx, slip.gy, 300, 90);
      assert.ok(p.x > -60 && p.x < 680 && p.y + slip.dy > -40 && p.y < 460);
    }
    // Every one of the eight types appears in every town (chips tell truth).
    const present = new Set(town.slips.map((x) => x.type));
    assert.equal(present.size, 8, `${town.name} covers all 8 types`);
  }
});

check('the forgery really differs: omitted objects vanish, others mutate', () => {
  for (let s = 0; s < 6; s++) for (let t = 0; t < 4; t++) {
    const town = buildTown(s, t);
    const omitted = town.slips.filter((x) => x.type === 'OMITTED').length;
    assert.equal(town.forgedObjects.length, town.objects.length - omitted);
    const origById = new Map(town.objects.map((o) => [o.id, o]));
    for (const slip of town.slips) {
      if (slip.type === 'OMITTED') continue;
      const orig = origById.get(slip.objId);
      const forged = town.forgedObjects.find((o) => o.id === slip.objId);
      assert.ok(forged, 'forged object exists');
      assert.notDeepEqual(
        [forged.roof, forged.colour, forged.dir, forged.count, forged.flip, forged.num, forged.gx, forged.lit],
        [orig.roof, orig.colour, orig.dir, orig.count, orig.flip, orig.num, orig.gx, orig.lit],
        `${town.name}: ${slip.type} slip must change something visible`,
      );
    }
  }
});

check('towns are dense: 60+ objects each', () => {
  for (let s = 0; s < 6; s++) for (let t = 0; t < 4; t++) {
    assert.ok(buildTown(s, t).objects.length >= 60);
  }
});

check('the evidence names the culprit: her signature leads the ledger', () => {
  const allTypes = [];
  for (let s = 0; s < 6; s++) for (let t = 0; t < 4; t++) {
    allTypes.push(...buildTown(s, t).slips.map((x) => x.type));
  }
  assert.equal(allTypes.length, 264);
  const scores = evidenceScores(allTypes);
  const best = scores.indexOf(Math.max(...scores));
  assert.equal(best, CULPRIT, `scores ${scores} should peak at the culprit`);
  // And she already leads after the first shelf is cleared.
  const firstShelf = [];
  for (let t = 0; t < 4; t++) firstShelf.push(...buildTown(0, t).slips.map((x) => x.type));
  const shelfScores = evidenceScores(firstShelf);
  assert.equal(shelfScores.indexOf(Math.max(...shelfScores)), CULPRIT);
  console.log('   evidence over 264 slips:', SUSPECTS.map((s, i) => `${s.name.split(' ')[0]}=${scores[i]}`).join(' '));
});

check('six suspects, each with a distinct signature pair', () => {
  assert.equal(SUSPECTS.length, 6);
  const pairs = new Set(SUSPECTS.map((s) => s.types.slice().sort().join('+')));
  assert.equal(pairs.size, 6);
  for (const s of SUSPECTS) for (const t of s.types) assert.ok(SLIP_TYPES.includes(t));
});

check('daily town: date-seeded bonus, 11 slips, all types, deterministic', () => {
  const a = buildDailyTown('2026-12-16');
  const b = buildDailyTown('2026-12-16');
  const c = buildDailyTown('2026-12-17');
  assert.equal(a.slips.length, 11);
  assert.equal(a.dailyDate, '2026-12-16');
  assert.equal(new Set(a.slips.map((x) => x.type)).size, 8);
  assert.deepEqual(a.slips.map((x) => x.sentence), b.slips.map((x) => x.sentence));
  assert.notDeepEqual(a.slips.map((x) => x.sentence), c.slips.map((x) => x.sentence));
  const meta = dailyTownMeta('2026-12-16');
  assert.equal(meta.slips, 11);
  assert.ok(meta.short && meta.timeOfDay, 'daily meta names shelf and time');
  // The bonus never inflates the case numbers.
  assert.equal(allTownMeta().length, 24);
});

check('verifier rank climbs with cleared towns', () => {
  assert.match(verifierRank(0), /Apprentice/);
  assert.match(verifierRank(4), /Journeyman/);
  assert.match(verifierRank(14), /Master Verifier/);
  assert.match(verifierRank(24), /Chief Examiner/);
});

check('sealed evidence: types during play, sentences exist to unseal', () => {
  // During play the UI shows type + count only; the accusation unseals
  // real ledger sentences, culprit signature first. Both must exist.
  const sig = SUSPECTS[CULPRIT].types;
  let sealed = 0, unsealable = 0;
  for (let si = 0; si < 6; si++) for (let ti = 0; ti < 4; ti++) {
    for (const sl of buildTown(si, ti).slips) {
      assert.ok(SLIP_TYPES.includes(sl.type));
      sealed++;
      if (sig.includes(sl.type) && sl.sentence.length > 12) unsealable++;
    }
  }
  assert.equal(sealed, 264);
  assert.ok(unsealable >= 100, `signature sentences to unseal: ${unsealable}`);
});

check('bigger play panels: every slip maps inside the panel', () => {
  const panel = { x: 10, y: 70, w: 624, h: 458 };
  assert.ok(sceneScale(panel) > 1, 'play scene paints larger than the virtual card');
  assert.equal(sceneScale({ x: 0, y: 0, w: 618, h: 402 }), 1, 'thumbnails stay 1:1');
  for (let si = 0; si < 6; si++) for (let ti = 0; ti < 4; ti++) {
    for (const sl of buildTown(si, ti).slips) {
      const v = project(sl.gx, sl.gy, 276, 84);
      const m = mapScenePoint(panel, v.x, v.y + sl.dy);
      assert.ok(m.x > panel.x && m.x < panel.x + panel.w, `slip x in panel: ${m.x}`);
      assert.ok(m.y > panel.y && m.y < panel.y + panel.h, `slip y in panel: ${m.y}`);
    }
  }
});

console.log(`\n${passed} checks passed.`);
