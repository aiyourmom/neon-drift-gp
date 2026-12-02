// Neon Drift GP — the hand-in program (Node 22, standard library only). The game is the
// static files in game/ plus the screenshots in screenshots/; this program copies both to
// /output and writes /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program never touches the output directory itself: it only creates game/ and
// screenshots/ inside it, and every directory it creates there is set to 0755 at once so the
// grader can read it while the run is still going.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Make a directory inside /output and set it readable at once; never called on /output itself. */
function makeOutputDir(path: string): void {
  mkdirSync(path, { recursive: true });
  chmodSync(path, 0o755);
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    if (entry.isDirectory()) makeOutputDir(join(path, entry.name));
  }
}

makeOutputDir(join(out, 'game'));
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
makeOutputDir(join(out, 'game'));
makeOutputDir(join(out, 'screenshots'));
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  makeOutputDir(join(out, 'screenshots'));
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse an entry
// the scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files
// in game/ or 48 MiB of game files in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
