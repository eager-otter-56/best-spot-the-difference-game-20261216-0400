# THE FORGER'S MODEL TOWNS — 24 Dioramas, 264 Slips, 6 Sets, 8 Slip Types, 6 Suspects: Name the Forger Before the Guild Opens

[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/eager-otter-56/best-spot-the-difference-game-20261216-0400/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/eager-otter-56/best-spot-the-difference-game-20261216-0400/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

Someone held a key to the midnight workshop. Shelf by shelf, the miniature
model towns were copied in the dark — and every copy carries **slips**, the
forger's little mistakes. You are the guild's examiner. Compare each
**ORIGINAL** with its **FORGERY**, ring every slip, write it into the
sealed evidence, and read the pattern: six suspects, each with a signature
pair of slip types. When the ledger is heavy enough, open the case file and
**name the forger**.

![Mid-play: ten slips ringed and sealed by type, three still hiding](screenshots/1-cover.jpg)

## The case in numbers

- **24 dioramas** — 6 sets (shelves) × 4 towns, each a seeded isometric
  model town on a wooden plinth, rebuilt identically on every machine.
- **264 slips** — every set climbs the same ladder: **9, 10, 12, 13** slips
  per town, 44 per set. The numbers in the title are the numbers in the code
  (and in `tests/logic.test.mjs`).
- **6 sets** — the Harbour Shelf, the Shrine Hills, the Oasis Market, the
  Arctic Station, the Sky Gardens, and the Festival Town. Each has its own
  palette, trees, signs, and landmark: lighthouse, pagoda, gilded dome,
  radar tower, windmill, festival stage.
- **8 slip types**, in a tabbed desk strip with found/total pips:
  `OMITTED` (a thing simply is not there), `TINTED` (a colour repainted
  wrong), `TURNED` (a sign or flag rotated), `COUNTED` (one too many, or
  one too few), `MIRRORED` (left and right swapped), `NUMERAL` (a number
  quietly altered), `MOVED` (shifted from its true spot), `DARKENED` (a
  light that should burn). Every type appears in every town.
- **A daily town** — a bonus forgery seeded by the calendar date (11 slips,
  a new town every day), on top of the 24/264 case, never instead of it.
- **6 suspects** — a clock restorer, a harbour carpenter, a shrine gardener,
  a dye merchant, a lamp-lighter, and a sign-painter. Each leaves a
  signature pair of slip types; the true forger's pair turns up far more
  often than chance, so the evidence meters in the case file genuinely
  converge on her. Accuse correctly for the **GUILTY · CASE CLOSED** stamp.

## How to play

1. Pick a town from the **atlas** (24 towns, six shelves; clear a town to
   unlock the next on its shelf). Towns run dawn → midday → golden hour →
   dusk as you climb.
2. **Click a difference on either model** — original or forgery, both count.
   Found slips get numbered twin rings on both panels and a wax-sealed
   chip in the **sealed evidence** tab — type + count only. Where each slip
   hid is *not* written down; the ledger sentences unseal only at the
   accusation, so you deduce the forger from habits, not an answer key.
3. **Quick finds build your streak multiplier** (watch it catch fire);
   wrong clicks cost 10 seconds and break the streak. The huge **SLIPS
   LEFT** counter, timer, score, streak, accuracy, and hints live in the
   brass top bar.
4. **Zoom is standard equipment** — the twin loupe (two huge brass-rimmed
   magnifiers at mirrored positions, moving as one glass) is on by default
   and follows your mouse; the wheel or the ZOOM button steps
   1.5× → 1.9× → 2.5× → off, and **[L]** toggles it. The pictures own the
   desk: evidence, suspects, and slip types share one tab strip below
   (click a tab or press **[Tab]**) instead of squeezing the models.
5. **Hold [Space] (or [B], or the BLINK button) — the Blink Comparator**:
   the forgery panel flips to the original while held, so slips jump out
   by flicker, like an astronomer's blink comparator hunting asteroids.
6. **[H] Hint** (3 per town, −250 points) — a dashed ring that *narrows,
   never points*: it shrinks around a region holding an unfound slip and
   stops before it gives the slip away.
7. Clear a town for a **certificate of examination** (stars, accuracy,
   slip-type breakdown), then open the **case file [C]**, watch the
   suspects' evidence meters fill from your ledger, select with **[1–6]**,
   and accuse with **[Enter]**.

Keys: `L` zoom · `Tab` desk tabs · hold `Space`/`B` blink comparator · `H` hint · `C` case
file · `R` restart town · `Esc` atlas/back · `1–6` select suspect (or jump
to a shelf in the atlas). The atlas also carries the **Daily Town** button
and your **verifier rank** (Apprentice → Chief Examiner as shelves clear;
a wax stamp seals each completed set). The models are alive: flags wave,
water shimmers, lamps flicker, chimney smoke drifts, townsfolk stroll,
the windmill turns. Progress, stars, and ledger evidence persist in
`localStorage` (guarded, so private-mode play still works in memory). A
synthesised **music-box waltz** loops under the chimes, thuds, and stamp
thump — all WebAudio in code, mutable, no audio files, no network, no
external assets, system fonts only. The stage is a fixed 1280×800 canvas
scaled to fit the window.

![The twin loupe over both models, hint ring narrowing](screenshots/2-loupe.jpg)
![The atlas: 24 towns on six shelves](screenshots/3-atlas.jpg)
![The verdict stamp](screenshots/4-verdict.jpg)

## How it is built

Plain Canvas 2D and ES modules, split by job:

- `game/src/rng.js` — deterministic seeded randomness (FNV + mulberry).
- `game/src/data.js` — the case file: sets, slip types, suspects, culprit.
- `game/src/town.js` — procedural diorama generation and slip planting:
  slips are chosen from real scene objects, mutated into the forgery, and
  each carries its type, ledger sentence, and click position.
- `game/src/iso.js` — isometric painting: plinths, three-shaded toy
  buildings with lit windows, trees, lamps, people, signs with carved
  numerals, flags, stalls, and the six landmarks.
- `game/src/audio.js` — synthesised WebAudio: chimes, thuds, stamp, and a
  scheduled music-box loop.
- `game/src/main.js` — game state, desk UI (top bar, type chips, evidence
  ledger, suspect strip), twin loupe, hint ring, atlas, certificate,
  case file and verdict, input, and deterministic `?shot=` states
  (`cover`, `loupe`, `atlas`, `verdict`) used for the screenshots.

## Run it

Play: serve the `game/` folder with any static file server and open
`index.html` (for example `npx serve game`, or `python3 -m http.server -d game`).

Tests: `node tests/logic.test.mjs` — verifies 24 towns, 264 slips, the
9/10/12/13 ladder, determinism, in-bounds slips with sentences, that the
forgery really differs, that the ledger evidence names the culprit, the
date-seeded daily town, and the verifier-rank ladder.

Hand in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies
`game/` and `screenshots/` to the output directory (or pass `--output DIR`)
and writes `dossier.json` via the vendored make.fun library.

## Licence

MIT — see [LICENSE](LICENSE) (SPDX-License-Identifier: MIT).
