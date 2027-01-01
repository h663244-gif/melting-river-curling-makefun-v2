// Deterministic screenshot poses (?shot=cover|aim|sweep|ladder&seed=N).
//
// Every pose shows the competition's hard requirements on one frame: a sheet
// seen from above with the house, stones from both teams, a brush trail,
// and the end, hammer and score on screen. Poses freeze the clock so
// captures are reproducible, and each pose stages a different system:
// cover = mechanism mid-action with the oversized anchor stone, aim =
// weather forecast + aim guide bending through channels, sweep = brush
// heat/stamina mid-rescue inside a channel, ladder = the 576-end
// championship with tiers, collection and the next rival card.

import { G, startMatch } from './game.js';
import { SHEET, makeStone } from './physics.js';
import { rng, weatherByName } from './data.js';

function placed(team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  s.crossedHog = true;
  return s;
}

function trailFor(s, fromX, fromY, swept = true) {
  s.trail = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    s.trail.push({
      x: fromX + (s.x - fromX) * t + Math.sin(t * 5.2) * 9,
      y: fromY + (s.y - fromY) * t,
      swept: swept && t > 0.32,
      channel: t > 0.42 && t < 0.82 ? 0.85 : 0,
    });
  }
  // Wear track along the same line, as a real delivery would polish in.
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    G.wear.push({
      x: fromX + (s.x - fromX) * t + Math.sin(t * 5.2) * 9,
      y: fromY + (s.y - fromY) * t,
    });
  }
}

function houseStones() {
  // A contested house: your teal stones on the button, rival orange guards,
  // one of yours frozen against theirs, one guard standing in the FGZ.
  const stones = [
    placed('you', SHEET.houseX - 26, SHEET.houseY + 12, 0.7),
    placed('you', SHEET.houseX + 58, SHEET.houseY - 44, -0.4),
    placed('rival', SHEET.houseX + 18, SHEET.houseY + 66, 1.1),
    placed('rival', SHEET.houseX - 94, SHEET.houseY - 56, 0.2),
    placed('rival', SHEET.houseX + 106, SHEET.houseY + 38, -0.9),
    placed('you', SHEET.houseX - 58, SHEET.houseY + 132, 0.3),
  ];
  stones[5].guard = true;
  trailFor(stones[0], SHEET.houseX - 132, 648);
  trailFor(stones[2], SHEET.houseX + 92, 652, false);
  trailFor(stones[5], SHEET.houseX - 20, 656);
  return stones;
}

function sprayAround(x, y, n, seed) {
  const rand = rng(seed);
  G.particles = [];
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x: x + (rand() - 0.5) * 160, y: y + rand() * 76,
      vx: 0, vy: 0, life: 9, r: 1.6 + rand() * 3.8, swept: rand() > 0.4,
    });
  }
}

function freezeSnow(seed, n = 90) {
  const rand = rng(seed);
  G.snow = [];
  for (let i = 0; i < n; i++) {
    G.snow.push({
      x: rand() * 1280, y: rand() * 720, vy: 30, vx: 0,
      r: 1 + rand() * 2.6, sway: rand() * 7,
    });
  }
}

export function applyShot(name, seed) {
  G.shotMode = name;
  G.seed = seed;
  // A mid-ladder Rapids Masters sheet (tier 4) and a strong rival, so the
  // HUD shows real depth: four channels, a named style, a rating.
  startMatch(26, 112);
  G.career = {
    ...G.career, tier: 3, sheetInTier: 2, points: 41, wins: 17, losses: 6,
    skinsUnlocked: Array.from({ length: 34 }, (_, i) => i),
    achievementsUnlocked: Array.from({ length: 19 }, (_, i) => i),
  };
  G.end = 9;
  G.score = { you: 7, rival: 6 };
  G.endScores = [2, -1, 0, 1, -2, 2, 1, -1];
  G.hammer = 'you';
  G.time = 3.25; // frozen clock: chevrons sit mid-march
  freezeSnow(seed + 11);

  if (name === 'cover') {
    // Mechanism mid-action: house contested, a stone being dragged sideways
    // through a channel under the brush, plus the renderer's oversized
    // foreground anchor. Thaw weather: the drag is at its worst.
    G.weather = weatherByName(G.content, 'Thaw Surge');
    G.forecast = ['Crosswind East', 'Deep Freeze', 'River Mist'];
    G.stones = houseStones();
    const rider = placed('you', SHEET.houseX + 152, 428, 0.9);
    rider.moving = true; rider.vx = 88; rider.vy = -150; rider.inChannel = 0.92;
    trailFor(rider, SHEET.houseX - 8, SHEET.hackY);
    G.stones.push(rider);
    G.activeId = rider.id;
    G.sweeping = true;
    G.sweep = { stamina: 0.72, heat: 0.55, puddleCooldown: 0 };
    G.thrown = { you: 3, rival: 3 };
    G.phase = 'sliding'; G.turn = 'you';
    G.message = 'Thaw Surge: the channel is dragging it sideways — SWEEP!';
    sprayAround(rider.x, rider.y, 52, seed);
  } else if (name === 'aim') {
    // Forecast + aim guide: dots bend and turn orange through the channels,
    // crosswind in the forecast, guard already standing.
    G.weather = weatherByName(G.content, 'Crosswind East');
    G.forecast = ['Snowfall Heavy', 'Glass Calm', 'Thaw Surge'];
    G.stones = houseStones();
    G.thrown = { you: 2, rival: 3 };
    G.phase = 'aim'; G.turn = 'you';
    G.aim = { angle: -0.085, power: 0.45, curl: 0.45 };
    G.sweep = { stamina: 1, heat: 0, puddleCooldown: 0 };
    G.message = 'Aim dots turn orange where the river grabs your stone.';
    sprayAround(SHEET.houseX, SHEET.hackY - 30, 18, seed + 1);
  } else if (name === 'sweep') {
    // The rescue: brush down inside a channel, stamina draining, heat
    // climbing toward the puddle line, an old puddle standing nearby.
    G.weather = weatherByName(G.content, 'Melt Drizzle');
    G.forecast = ['River Mist', 'Crosswind West', 'Deep Freeze'];
    G.stones = houseStones();
    const rider = placed('you', SHEET.houseX - 104, 486, -0.6);
    rider.moving = true; rider.vx = -72; rider.vy = -168; rider.inChannel = 0.88;
    trailFor(rider, SHEET.houseX + 4, SHEET.hackY);
    G.stones.push(rider);
    G.activeId = rider.id;
    G.sweeping = true;
    G.sweep = { stamina: 0.46, heat: 0.78, puddleCooldown: 0 };
    G.puddles = [{ x: SHEET.houseX + 128, y: 540, r: 42, life: 9 }];
    G.thrown = { you: 4, rival: 3 };
    G.phase = 'sliding'; G.turn = 'you';
    G.message = 'SWEEPING! Fresh brush fights the current — but heat is climbing.';
    sprayAround(rider.x, rider.y, 66, seed + 2);
  } else if (name === 'ladder') {
    // The championship: 6 tiers x 8 rivers, collection pips, next rival.
    G.weather = weatherByName(G.content, 'Still Aurora Night');
    G.forecast = ['Thaw Surge', 'Crosswind East', 'Snowfall Heavy'];
    G.stones = houseStones();
    G.thrown = { you: 4, rival: 4 };
    G.phase = 'ladder'; G.prevPhase = 'aim'; G.turn = 'you';
    G.message = 'End 9 next — you lead 7-6 with the hammer.';
    sprayAround(SHEET.houseX, SHEET.houseY + 96, 22, seed + 3);
  }
  return G;
}
