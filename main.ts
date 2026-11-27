// Turkey Run — the entrypoint the grader runs (Node 22, standard library only).
// It hands the game in: copy this repository's game/ and screenshots/ into the
// output directory and write the dossier the judge reads, built by the vendored
// make.fun library from exactly those files. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(name) {
  const src = join(repoRoot, name);
  if (!existsSync(src)) return 0;
  cpSync(src, join(outDir, name), { recursive: true });
  return readdirSync(src).length;
}

mkdirSync(outDir, { recursive: true });
const gameEntries = copyTree('game');
const shotEntries = copyTree('screenshots');

if (gameEntries === 0) throw new Error('game/ is missing: nothing to hand in');
if (shotEntries === 0) throw new Error('screenshots/ is empty: the judge needs 3 or 4 renders');

// The gate's caps, mirrored here so a bad hand-in fails loudly at build time
// instead of silently at grade time.
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
