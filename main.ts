// The River Under the Ice FIGHTS BACK — make.fun entry program.
// Node 22, standard library only; nothing is installed before it runs.
//
// The game itself is the static game/ folder beside this file: plain HTML
// and ES modules a browser loads offline, no build step, no network
// request. The sheet is a frozen river that fights back: melt channels
// drag stones sideways, weather changes the physics every end, sweeping
// too long melts a puddle under your own stone, and a 6-tier championship
// climbs 48 rivers against 192 rival skips over 576 ends.
//
// This program hands the game in: it copies game/ and screenshots/ to the
// output directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json, the summary the judge reads, using the vendored
// make.fun library, unchanged from the kit. Before copying, it re-asserts
// every advertised count from the shipped source and checks the screenshot
// set and README badges, so a broken hand-in fails here, not at the gate.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   node serve.ts        (play it locally)

import {
  cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Advertised content counts. The game asserts these at boot in the browser
// (assertContent in game/src/data.js); assert them again here, from the
// shipped source, so the entry can never promise 576 ends / 192 rivals /
// 48 rivers it does not actually generate.
const ADVERTISED = {
  sheets: 48, rivals: 192, ends: 576, skins: 96,
  achievements: 72, weather: 24, styles: 8, tiers: 6,
};

function assertAdvertisedCounts(): void {
  const dataSource = readFileSync(join(here, 'game', 'src', 'data.js'), 'utf8');
  for (const [name, count] of Object.entries(ADVERTISED)) {
    if (!dataSource.includes(`${name}: ${count}`)) {
      throw new Error(`advertised count for ${name} (${count}) not found in game/src/data.js`);
    }
  }
  if (ADVERTISED.ends !== ADVERTISED.sheets * 12) {
    throw new Error('championship ends must equal sheets x 12');
  }
  if (ADVERTISED.sheets !== ADVERTISED.tiers * 8) {
    throw new Error('sheets must equal tiers x 8');
  }
  if (ADVERTISED.rivals !== ADVERTISED.tiers * 32) {
    throw new Error('rivals must equal tiers x 32');
  }
}

// Screenshot set: 3-4 real renders listed in shots.json, each present on
// disk and inside the scorer's 256 KiB cap, first by name is the cover.
function assertScreenshots(): string[] {
  const shots = JSON.parse(
    readFileSync(join(here, 'shots.json'), 'utf8'),
  ) as { name: string }[];
  if (!Array.isArray(shots) || shots.length < 3 || shots.length > 4) {
    throw new Error(`shots.json must list 3-4 screenshots, found ${shots.length}`);
  }
  const names = shots.map((s) => s.name).sort();
  for (const name of names) {
    const file = join(here, 'screenshots', name);
    if (!existsSync(file)) throw new Error(`screenshot missing: screenshots/${name}`);
    const bytes = statSync(file).size;
    if (bytes > 262144) {
      throw new Error(`screenshot screenshots/${name} is ${bytes} bytes, over the 262144 cap`);
    }
  }
  return names;
}

// README carries exactly the three make.fun badges for this bounty and
// repository, so the rank/reward badges resolve once the entry is judged.
function assertReadmeBadges(): void {
  const readme = readFileSync(join(here, 'README.md'), 'utf8');
  const badges = [
    'https://make.fun/badge/best-curling-game-20261228-2125.svg',
    'https://make.fun/badge/best-curling-game-20261228-2125/h663244-gif/melting-river-curling-makefun-v2/rank.svg',
    'https://make.fun/badge/best-curling-game-20261228-2125/h663244-gif/melting-river-curling-makefun-v2/reward.svg',
  ];
  for (const badge of badges) {
    if (!readme.includes(badge)) throw new Error(`README badge missing: ${badge}`);
  }
  if (!readme.startsWith('# The River Under the Ice FIGHTS BACK')) {
    throw new Error('README must open with the game title as H1');
  }
}

assertAdvertisedCounts();
const screenshotNames = assertScreenshots();
assertReadmeBadges();

// The scorer's caps: at most 4 screenshots of 256 KiB each, a bounded
// game/ tree, and a dossier text budget. Mirroring them here means a local
// run fails exactly where the grader would, before anything is submitted.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(
    `dossier.json written to ${out} `
    + `(${ADVERTISED.ends} ends, ${ADVERTISED.rivals} rivals, `
    + `${ADVERTISED.sheets} frozen rivers, ${ADVERTISED.tiers} tiers, `
    + `cover ${screenshotNames[0]})`,
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error('dossier refused:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
