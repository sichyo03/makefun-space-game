// Entry point for the make.fun program/v1 hand-in: run it with plain Node
// (`node main.ts`) and it assembles the submission dossier — the game
// folder, the screenshot set, and a dossier.json describing them — into
// the output directory the grader mounts. Everything written is derived
// from repository files alone, so repeated runs agree byte for byte.
// Amber Reach hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library,
// no network request). This program copies game/ and screenshots/ to
// /output and writes /output/dossier.json with the vendored make.fun
// library, exactly as the kit requires. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
// Copy exactly the screenshots shots.json declares (the set the ?shot=
// scenes render), not whatever the folder happens to hold: a repository
// can accumulate stale renders from earlier sets, and buildDossier
// refuses more than 4 screenshots outright — the hand-in must not depend
// on the folder holding nothing else. With no usable declaration, copy
// the folder whole, as the kit template does.
const declaredShots = (): string[] | null => {
  try {
    const parsed: unknown = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
    if (!Array.isArray(parsed)) return null;
    const names = parsed
      .map((shot) => (shot as { name?: unknown } | null)?.name)
      .filter((name): name is string => typeof name === 'string' && name.length > 0);
    return names.length > 0 ? names : null;
  } catch {
    return null;
  }
};
const shotsToCopy = declaredShots();
if (shotsToCopy !== null && existsSync(join(here, 'screenshots'))) {
  for (const name of shotsToCopy) {
    const from = join(here, 'screenshots', name);
    if (existsSync(from)) cpSync(from, join(out, 'screenshots', name));
  }
} else if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// The program runs twice in the grader and both runs must write the same
// bytes: nothing here reads the clock or a random source, and the dossier
// is built purely from the copied files, so the two runs agree.
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
