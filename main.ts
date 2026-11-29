// main.ts — entrypoint EMBER & FROST (best-two-player-fighting-game-20261129-1200).
// Ditulis dari nol untuk bounty ini: menyalin game/ + screenshots/ dari samping
// file ini ke MAKEFUN_OUTPUT_DIR, lalu menulis dossier.json lewat buildDossier
// dari vendor kit (salinan kit, tidak diubah). Node 22 stdlib saja.
// Varian yang dikirim: GLACIER (pemenang tangga duel A-vs-B di sesi ini).
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Deterministik: salinan file + dossier sama di setiap run (tidak ada timestamp,
// tidak ada angka acak — urutan file mengikuti urutan direktori yang stabil).

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Root repo absolut dari lokasi file ini — tidak pernah hardcode /output.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps penilai (reference/gate.json): teks source maks 160 KiB, maks 4 screenshot
// @ 256 KiB, game/ maks 993 entri / 48 MiB, path maks 1000 byte.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log('EMBER & FROST handed in: dossier.json written to ' + outDir);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: dossier ditolak: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
