// Match flow, tournament career and rules for The River Under the Ice.
//
// You climb 6 tiers x 8 frozen-river sheets = 48 matches, 12 ends each,
// 576 championship ends against 192 rival skips. Win a match to advance
// along the tier; win the eighth sheet to be promoted. Career progress —
// tier, season points, wins, unlocked skins and achievements, lifetime
// stats — persists in localStorage between visits.
//
// Rules implemented, not just named: hammer passes to the team that did not
// score (blank ends keep it), a delivered stone that stops short of the far
// hog line without touching another stone is removed, guards in the
// free-guard zone are protected early in the end (knock one out and it is
// restored while your stone is removed), and sweeping has stamina and heat:
// brush too long and you melt a puddle that grabs your own stone.

import { buildContent, rng, weatherByName } from './data.js';
import {
  SHEET, makeStone, stepStones, anyMoving, scoreEnd,
  inFreeGuardZone, distToButton,
} from './physics.js';
import { planShot, shotCall } from './ai.js';
import * as sfx from './audio.js';

export const STONES_PER_END = 4;
export const ENDS_PER_MATCH = 12;
export const FGZ_PROTECTED_STONES = 5; // first five stones of the end

const CAREER_KEY = 'river-fights-back-career-v2';

function freshStats() {
  return {
    delivered: 0, sweptSeconds: 0, channelRides: 0, takeouts: 0,
    buttonStones: 0, hammerScores: 0, guardsPlaced: 0, freezes: 0,
    raises: 0, hogViolations: 0, puddlesMelted: 0, endsWon: 0,
    matchesWon: 0, matchesPlayed: 0, bestEnd: 0, promotions: 0,
  };
}

function freshCareer() {
  return {
    tier: 0, sheetInTier: 0, points: 0, wins: 0, losses: 0,
    skinsUnlocked: [0], achievementsUnlocked: [],
    stats: freshStats(), champion: false,
  };
}

export function loadCareer() {
  try {
    const raw = localStorage.getItem(CAREER_KEY);
    if (!raw) return freshCareer();
    const parsed = JSON.parse(raw);
    const career = { ...freshCareer(), ...parsed };
    career.stats = { ...freshStats(), ...(parsed.stats || {}) };
    return career;
  } catch {
    return freshCareer();
  }
}

export function saveCareer() {
  try { localStorage.setItem(CAREER_KEY, JSON.stringify(G.career)); } catch { /* private mode */ }
}

export const G = {
  content: buildContent(),
  career: loadCareer(),
  sheetIndex: 0,
  rivalIndex: 0,
  matchNumber: 1,
  end: 1,
  hammer: 'rival',
  score: { you: 0, rival: 0 },
  endScores: [],            // per-end points, for the scoreboard strip
  stones: [],
  thrown: { you: 0, rival: 0 },
  turn: 'you',
  phase: 'aim',             // aim | sliding | aiWait | endScore | matchEnd | ladder
  prevPhase: 'aim',
  aim: { angle: 0, power: 0.48, curl: 0.35 },
  activeId: -1,
  sweeping: false,
  sweep: { stamina: 1, heat: 0, puddleCooldown: 0 },
  puddles: [],
  wear: [],                 // polished wear-track points for this end
  weather: null,            // this end's weather state
  forecast: [],             // next three ends' weather names
  aiTimer: 0,
  message: '',
  lastEnd: null,
  lastShot: null,           // { family, team } of the stone in play
  protectedGuards: [],      // snapshot before delivery, for the FGZ rule
  particles: [],
  snow: [],
  time: 0,
  paused: false,
  help: false,
  shotMode: null,
  seed: 20270101,
  stats: freshStats(),
  unlockToast: '',
};

export function sheet() { return G.content.sheets[G.sheetIndex]; }
export function rival() { return G.content.rivals[G.rivalIndex]; }
export function rivalStyle() {
  return G.content.styles.find((s) => s.id === rival().styleId) || G.content.styles[0];
}
export function tier() { return G.content.tiers[G.career.tier]; }

// The rival defending the current sheet: drawn from the tier's 32 skips by
// sheet position, so every sheet has a named defender on the rival card.
export function defenderFor(sheetIndex) {
  const s = G.content.sheets[sheetIndex];
  return s.tier * 32 + ((sheetIndex % 8) * 4 + G.matchNumber) % 32;
}

// The sheet refreezes between ends: channels re-cut from a per-end seed, so
// the river you read last end is not the river you get this end. Depth and
// width scale with tier — higher rivers are cut deeper.
export function refreeze() {
  const rand = rng(G.seed + G.sheetIndex * 1009 + G.end * 77 + G.matchNumber * 131);
  const s = sheet();
  const count = s.tier >= 3 ? 4 : 3;
  s.channels = [];
  for (let i = 0; i < count; i++) {
    const baseY = count === 3
      ? 252 + i * 132 + Math.floor(rand() * 40) - 20
      : 228 + i * 104 + Math.floor(rand() * 32) - 16;
    s.channels.push({
      baseY,
      amp: 15 + rand() * 28,
      wave: 0.005 + rand() * 0.007,
      phase: rand() * Math.PI * 2,
      width: 34 + rand() * 24 + s.tier * 3,
      depth: 0.75 + rand() * 0.65 + s.tier * 0.09,
      flow: (i % 2 === 0 ? 1 : -1) * (G.sheetIndex % 2 === 0 ? 1 : -1)
        * (205 + rand() * 160 + s.tier * 24),
    });
  }
}

// Weather for an end comes from the championship table (sheet x end), so
// the forecast in the HUD is the real future, not a guess.
export function weatherForEnd(end) {
  // Ends past 12 forecast into the next sheet's match, so the three-end
  // forecast never repeats the same weather at the end of a match.
  const sheetIndex = (G.sheetIndex + Math.floor((end - 1) / 12)) % 48;
  const endInMatch = ((end - 1) % 12) + 1;
  const record = G.content.ends.find(
    (e) => e.sheet === sheetIndex && e.end === endInMatch);
  return weatherByName(G.content, record ? record.weather : 'Glass Calm');
}

export function startMatch(sheetIndex, rivalIndex) {
  G.sheetIndex = ((sheetIndex % 48) + 48) % 48;
  G.rivalIndex = rivalIndex === undefined
    ? defenderFor(G.sheetIndex)
    : ((rivalIndex % 192) + 192) % 192;
  G.end = 1;
  G.score = { you: 0, rival: 0 };
  G.endScores = [];
  G.hammer = 'rival';
  G.stats = freshStats();
  startEnd();
}

export function startCareerMatch() {
  const sheetIndex = G.career.tier * 8 + G.career.sheetInTier;
  startMatch(sheetIndex);
  G.message = `${tier().name}: ${sheet().name} vs ${rival().name} (${rival().style}). `
    + `Forecast: ${G.weather.name} — ${G.weather.label}.`;
}

export function startEnd() {
  G.stones = [];
  G.thrown = { you: 0, rival: 0 };
  G.activeId = -1;
  G.sweeping = false;
  G.sweep = { stamina: 1, heat: 0, puddleCooldown: 0 };
  G.puddles = [];
  G.wear = [];
  G.lastEnd = null;
  G.lastShot = null;
  refreeze();
  G.weather = weatherForEnd(G.end);
  G.forecast = [1, 2, 3].map((k) => weatherForEnd(G.end + k).name);
  G.turn = G.hammer === 'you' ? 'rival' : 'you';
  G.phase = G.turn === 'you' ? 'aim' : 'aiWait';
  G.aiTimer = 0.9;
  if (!G.shotMode) {
    G.message = `End ${G.end}/${ENDS_PER_MATCH} · ${sheet().name} · ${G.weather.name} `
      + `(${G.weather.label}) · hammer: ${G.hammer === 'you' ? 'YOU' : rival().name}.`;
  }
}

// Delivery velocity from the aim controls: angle off straight up-sheet,
// power 0..1 from a dying guard to full takeout weight.
export function deliveryVelocity(angle, power) {
  const speed = 195 + power * 285;
  return { vx: Math.sin(angle) * speed, vy: -Math.cos(angle) * speed };
}

export function deliver(team, angle, power, curl, family = 'draw') {
  // Snapshot protected guards before the stone moves (FGZ rule).
  const totalThrown = G.thrown.you + G.thrown.rival;
  G.protectedGuards = totalThrown < FGZ_PROTECTED_STONES
    ? G.stones
      .filter((s) => s.team !== team && inFreeGuardZone(s))
      .map((s) => ({ id: s.id, x: s.x, y: s.y, team: s.team }))
    : [];
  const stone = makeStone(team, SHEET.houseX, SHEET.hackY);
  const v = deliveryVelocity(angle, power);
  stone.vx = v.vx; stone.vy = v.vy; stone.spin = curl;
  stone.moving = true; stone.delivered = true;
  G.stones.push(stone);
  G.thrown[team]++;
  G.activeId = stone.id;
  G.phase = 'sliding';
  G.lastShot = { family, team };
  G.sweep.heat = 0;
  if (team === 'you') { G.stats.delivered++; G.career.stats.delivered++; }
  sfx.startRumble();
  return stone;
}

export function deliverPlayer() {
  if (G.phase !== 'aim' || G.turn !== 'you' || G.paused) return null;
  const family = G.aim.power > 0.72 ? 'takeout' : G.aim.power < 0.34 ? 'guard' : 'draw';
  return deliver('you', G.aim.angle, G.aim.power, G.aim.curl, family);
}

export function aiDeliver() {
  const plan = planShot(G, sheet(), rival(), rivalStyle(), G.weather);
  G.message = shotCall(plan.family, rival());
  return deliver('rival', plan.angle, plan.power, plan.curl, plan.family);
}

// Rules applied when every stone has come to rest after a delivery:
// hog-line removal, free-guard-zone restoration, guard bookkeeping.
export function settleShot() {
  const active = G.stones.find((s) => s.id === G.activeId);
  const notes = [];
  if (active && !active.out) {
    // Hog line: a delivered stone that never crossed the far hog line and
    // touched nothing is removed from play.
    if (!active.crossedHog && !active.touchedStone) {
      active.out = true;
      notes.push('short of the hog line — stone removed');
      if (active.team === 'you') {
        G.stats.hogViolations++; G.career.stats.hogViolations++;
      }
    }
    // Free-guard zone: knocking a protected guard out early restores the
    // guard and removes the delivered stone instead.
    for (const snap of G.protectedGuards) {
      const guard = G.stones.find((s) => s.id === snap.id);
      const gone = !guard || guard.out
        || Math.hypot(guard.x - snap.x, guard.y - snap.y) > SHEET.stoneR * 1.6;
      if (gone && active.touchedStone) {
        if (guard) {
          guard.out = false; guard.x = snap.x; guard.y = snap.y;
          guard.vx = 0; guard.vy = 0; guard.moving = false;
        }
        active.out = true;
        notes.push('free-guard zone: guard restored, stone removed');
        break;
      }
    }
    if (!active.out && inFreeGuardZone(active)) {
      active.guard = true;
      if (active.team === 'you') {
        G.stats.guardsPlaced++; G.career.stats.guardsPlaced++;
      }
    }
    if (!active.out && distToButton(active) < SHEET.stoneR * 1.15
      && active.team === 'you') {
      G.stats.buttonStones++; G.career.stats.buttonStones++;
    }
  }
  G.protectedGuards = [];
  G.stones = G.stones.filter((s) => !s.out);
  if (notes.length) G.message = `${G.message} (${notes.join('; ')})`;
  return notes;
}

function nextTurn() {
  const total = G.thrown.you + G.thrown.rival;
  if (total >= STONES_PER_END * 2) return finishEnd();
  G.turn = G.turn === 'you' ? 'rival' : 'you';
  if (G.thrown[G.turn] >= STONES_PER_END) G.turn = G.turn === 'you' ? 'rival' : 'you';
  G.phase = G.turn === 'you' ? 'aim' : 'aiWait';
  G.aiTimer = 1.0;
  G.message = G.turn === 'you'
    ? `Your stone ${G.thrown.you + 1}/${STONES_PER_END}. ${G.weather.name}: ${G.weather.label}. Read the river.`
    : `${rival().name} to throw.`;
}

export function finishEnd() {
  const result = scoreEnd(G.stones);
  G.lastEnd = result;
  G.endScores.push(result.team === 'you' ? result.points
    : result.team === 'rival' ? -result.points : 0);
  if (result.team) {
    G.score[result.team] += result.points;
    if (result.team === 'you') {
      G.stats.endsWon++; G.career.stats.endsWon++;
      G.stats.bestEnd = Math.max(G.stats.bestEnd, result.points);
      if (G.hammer === 'you') { G.stats.hammerScores++; G.career.stats.hammerScores++; }
      sfx.cheer(result.points >= 3);
    } else {
      sfx.groan();
    }
    // Hammer passes to the team that did not score.
    G.hammer = result.team === 'you' ? 'rival' : 'you';
    G.message = result.team === 'you'
      ? `You score ${result.points}! The river carried you home.`
      : `${rival().name} scores ${result.points}. Hammer comes to you.`;
  } else {
    G.message = 'Blank end — nobody in the house. Hammer stays put.';
  }
  checkUnlocks();
  G.phase = G.end >= ENDS_PER_MATCH ? 'matchEnd' : 'endScore';
  if (G.phase === 'matchEnd') settleMatch();
}

// Match settlement: season points, promotion along the tier (or up a tier),
// skin unlocks by career wins, and the champion flag at the summit.
export function settleMatch() {
  const won = G.score.you > G.score.rival;
  const tied = G.score.you === G.score.rival;
  G.career.stats.matchesPlayed++;
  G.stats.matchesPlayed++;
  const points = won ? 3 : tied ? 1 : 0;
  G.career.points += points;
  G.matchResult = { won, tied, points, promoted: false, tierUp: false };
  if (won) {
    G.career.wins++;
    G.career.stats.matchesWon++;
    G.stats.matchesWon++;
    sfx.cheer(true);
    if (G.career.sheetInTier < 7) {
      G.career.sheetInTier++;
      G.matchResult.promoted = true;
    } else if (G.career.tier < 5) {
      G.career.tier++;
      G.career.sheetInTier = 0;
      G.career.stats.promotions++;
      G.matchResult.promoted = true;
      G.matchResult.tierUp = true;
    } else {
      G.career.champion = true;
    }
  } else if (!tied) {
    G.career.losses++;
  }
  // Skins unlock by career wins; announce the newest.
  for (const skin of G.content.skins) {
    if (skin.unlockAt <= G.career.wins
      && !G.career.skinsUnlocked.includes(skin.index)) {
      G.career.skinsUnlocked.push(skin.index);
      G.unlockToast = `Skin unlocked: ${skin.name}`;
    }
  }
  checkUnlocks();
  saveCareer();
  return G.matchResult;
}

// Achievements check lifetime stats against every threshold; unlocks toast.
export function checkUnlocks() {
  for (const ach of G.content.achievements) {
    if (G.career.achievementsUnlocked.includes(ach.index)) continue;
    if ((G.career.stats[ach.stat] || 0) >= ach.threshold) {
      G.career.achievementsUnlocked.push(ach.index);
      G.unlockToast = `Achievement: ${ach.name}`;
      sfx.blip(true);
    }
  }
  saveCareer();
}

export function advanceAfterEnd() {
  if (G.phase === 'endScore') {
    G.end++;
    startEnd();
  } else if (G.phase === 'matchEnd') {
    G.matchNumber++;
    startCareerMatch();
  } else if (G.phase === 'ladder') {
    G.phase = G.prevPhase === 'ladder' ? 'aim' : G.prevPhase;
  }
}

export function toggleLadder() {
  if (G.phase === 'ladder') {
    G.phase = G.prevPhase === 'ladder' ? 'aim' : G.prevPhase;
  } else {
    G.prevPhase = G.phase;
    G.phase = 'ladder';
  }
}

// Sweep model: stamina drains while brushing and refills between stones;
// heat builds the longer one stone is swept. Fresh brush (heat < 0.65) is
// strong; past that the ice puddles — a standing-water patch drops in front
// of the stone, stamina crashes, and the puddle grabs whatever crosses it.
export function updateSweep(dt) {
  const active = G.stones.find((s) => s.id === G.activeId && s.moving);
  const brushing = G.sweeping && G.phase === 'sliding' && active
    && active.team === 'you';
  if (brushing) {
    G.sweep.stamina = Math.max(0, G.sweep.stamina - dt * 0.34);
    G.sweep.heat = Math.min(1.25, G.sweep.heat + dt * 0.42);
    G.stats.sweptSeconds += dt;
    G.career.stats.sweptSeconds += dt;
    if (G.sweep.heat >= 1 && G.sweep.puddleCooldown <= 0) {
      G.puddles.push({ x: active.x, y: active.y - 30, r: 44, life: 14 });
      G.sweep.puddleCooldown = 2.5;
      G.sweep.stamina = Math.max(0, G.sweep.stamina - 0.35);
      G.stats.puddlesMelted++; G.career.stats.puddlesMelted++;
      G.message = 'Over-swept! A puddle melts in front of your stone.';
      sfx.puddleThud();
    }
  } else {
    G.sweep.stamina = Math.min(1, G.sweep.stamina + dt * 0.22);
    G.sweep.heat = Math.max(0, G.sweep.heat - dt * 0.8);
  }
  G.sweep.puddleCooldown = Math.max(0, G.sweep.puddleCooldown - dt);
  for (const p of G.puddles) p.life -= dt;
  G.puddles = G.puddles.filter((p) => p.life > 0);
  sfx.setBrush(!!brushing, G.sweep.heat);
  return brushing;
}

// Effective brush strength 0..1 after stamina and heat: strong zones early,
// fading as the brush overheats. Physics reads this single number.
export function sweepPower() {
  const staminaFactor = 0.35 + 0.65 * G.sweep.stamina;
  const heatFactor = G.sweep.heat < 0.65 ? 1 : Math.max(0.1, 1.65 - G.sweep.heat);
  return Math.max(0, Math.min(1, staminaFactor * heatFactor));
}

// Fixed-step update driven by the render loop (and directly by the playtest).
export function update(dt) {
  if (G.paused) return;
  G.time += dt;
  updateSnow(dt);
  if (G.phase === 'aiWait') {
    G.aiTimer -= dt;
    if (G.aiTimer <= 0) aiDeliver();
  }
  const brushing = updateSweep(dt);
  if (G.phase === 'sliding') {
    const events = stepStones(G.stones, sheet(), dt, {
      sweeping: brushing,
      sweepPower: sweepPower(),
      activeId: G.activeId,
      weather: G.weather,
      puddles: G.puddles,
      wear: G.wear,
    });
    for (const ev of events) {
      if (ev.type === 'hit' || ev.type === 'freeze' || ev.type === 'raise') {
        sfx.clack(ev.power);
        const striker = G.stones.find((s) => s.id === ev.striker);
        if (ev.power > 135 && striker && striker.team === 'you') {
          G.stats.takeouts++; G.career.stats.takeouts++;
        }
        if (ev.type === 'freeze' && striker && striker.team === 'you') {
          G.stats.freezes++; G.career.stats.freezes++;
          G.message = 'Frozen on! Your stone sits against theirs.';
        }
        if (ev.type === 'raise' && striker && striker.team === 'you') {
          G.stats.raises++; G.career.stats.raises++;
          G.message = 'Raised into the house!';
        }
      }
    }
    const active = G.stones.find((s) => s.id === G.activeId);
    if (active && active.moving) {
      sfx.setRumbleSpeed(Math.hypot(active.vx, active.vy));
      if (active.inChannel > 0.4 && Math.abs(active.channelDrag) > 60) {
        G.stats.channelRides += dt * 2;
        G.career.stats.channelRides += dt * 2;
      }
      // Burn the wear track this stone is polishing into the pebble.
      if (G.time * 60 % 6 < 1) G.wear.push({ x: active.x, y: active.y });
      if (G.wear.length > 260) G.wear.splice(0, G.wear.length - 260);
    }
    spawnSpray(dt, brushing);
    if (!anyMoving(G.stones)) {
      sfx.stopRumble();
      sfx.setBrush(false);
      settleShot();
      checkUnlocks();
      nextTurn();
    }
  }
  for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  G.particles = G.particles.filter((p) => p.life > 0);
}

// Ambient snowfall over the whole frame; density follows the weather kind.
function updateSnow(dt) {
  const kind = G.weather ? G.weather.kind : 'calm';
  const target = kind === 'snowfall' || kind === 'storm' ? 150
    : kind === 'fog' ? 40 : 70;
  while (G.snow.length < target) {
    G.snow.push({
      x: Math.random() * 1280, y: Math.random() * 720,
      vy: 26 + Math.random() * 46, vx: -12 + Math.random() * 24,
      r: 1 + Math.random() * 2.6, sway: Math.random() * 7,
    });
  }
  if (G.snow.length > target) G.snow.length = target;
  for (const f of G.snow) {
    f.y += f.vy * dt;
    f.x += (f.vx + Math.sin(G.time * 1.4 + f.sway) * 14) * dt;
    if (f.y > 726) { f.y = -6; f.x = Math.random() * 1280; }
    if (f.x < -6) f.x = 1286;
    if (f.x > 1286) f.x = -6;
  }
}

function spawnSpray(dt, brushing) {
  const active = G.stones.find((s) => s.id === G.activeId && s.moving);
  if (!active) return;
  const n = brushing ? 6 : 2;
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x: active.x + (Math.random() - 0.5) * 36,
      y: active.y + 15 + Math.random() * 14,
      vx: (Math.random() - 0.5) * 70 - active.vx * 0.16,
      vy: 42 + Math.random() * 86,
      life: 0.35 + Math.random() * 0.45,
      r: 1.5 + Math.random() * 3.2,
      swept: brushing,
    });
  }
  if (G.particles.length > 460) G.particles.splice(0, G.particles.length - 460);
  void dt;
}
