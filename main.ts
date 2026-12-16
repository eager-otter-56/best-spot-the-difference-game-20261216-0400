// THE FORGER'S MODEL TOWNS — 24 dioramas, 264 slips, 6 sets: name the forger.
//
// Hand-in program (Node 22, standard library only, no build step). The game
// is the static site in game/ beside this file; this program copies game/
// and screenshots/ into the output directory (MAKEFUN_OUTPUT_DIR, --output,
// or /output by default) in deterministic sorted order and writes
// dossier.json with the vendored make.fun library. It never deletes the
// output directory.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: serve game/ with any static file server and open index.html.

import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

function outputDir(): string {
  const flag = process.argv.indexOf('--output');
  if (flag >= 0 && process.argv[flag + 1]) return process.argv[flag + 1]!;
  return process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
}

/** Copy a directory tree file by file, entries in sorted name order. */
function copyTreeSorted(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  const entries = readdirSync(src, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const from = join(src, entry.name);
    const to = join(dst, entry.name);
    if (entry.isDirectory()) copyTreeSorted(from, to);
    else if (entry.isFile()) {
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(from, to);
    }
  }
}

const out = outputDir();
mkdirSync(out, { recursive: true });
copyTreeSorted(join(here, 'game'), join(out, 'game'));
if (existsSync(join(here, 'screenshots'))) {
  copyTreeSorted(join(here, 'screenshots'), join(out, 'screenshots'));
} else {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: dossier text budget, at most 4 screenshots of 256 KiB,
// and the game/ tree limits (993 entries, 48 MiB, 1000-byte paths).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`main.ts: wrote ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
