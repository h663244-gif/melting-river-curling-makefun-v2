// Rival shot planning: eight named styles, five shot families, one river.
//
// The planner reads the house the way a skip does — who is shot stone, where
// the guards sit, what the score and hammer demand — then picks a shot
// family from the style's weights, adjusted by the situation: trailing late
// makes a Gambler wilder and a Comeback skip suddenly precise; leading with
// the hammer makes a Guard-Wall build its wall higher. Every plan is then
// aimed off-line by the channel compensation the style can manage: a
// River-Reader lets the current carry the stone home, a Brawler barely
// reads the water at all and gets dragged sideways for his trouble.

import { SHEET, distToButton, inHouse, inFreeGuardZone, currentStrength } from './physics.js';
import { rng } from './data.js';

// Rank the stones that matter: in the house, guards in front of it, and the
// current shot-stone situation for both teams.
export function readHouse(stones) {
  const live = stones.filter((s) => !s.out);
  const ranked = live
    .filter((s) => inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  const guards = live.filter((s) => inFreeGuardZone(s));
  return {
    ranked,
    guards,
    shotStone: ranked[0] || null,
    yourBest: ranked.find((s) => s.team === 'you') || null,
    rivalBest: ranked.find((s) => s.team === 'rival') || null,
    yourGuards: guards.filter((s) => s.team === 'you'),
    rivalGuards: guards.filter((s) => s.team === 'rival'),
    counting: countStones(ranked),
  };
}

function countStones(ranked) {
  if (!ranked.length) return { team: null, points: 0 };
  const team = ranked[0].stone?.team || ranked[0].team;
  let points = 0;
  for (const s of ranked) {
    if (s.team !== team) break;
    points++;
  }
  return { team, points };
}

// Situation pressure 0..1: how desperate the rival is. Behind on the board,
// late in the match, or facing a big count against them all raise it; the
// style's comeback factor decides how much pressure sharpens (or wildens)
// the execution.
export function pressureOf(G) {
  const behind = Math.max(0, G.score.you - G.score.rival);
  const late = Math.max(0, (G.end - 7) / 5);
  const house = readHouse(G.stones);
  const facing = house.counting.team === 'you' ? house.counting.points : 0;
  return Math.min(1, behind * 0.14 + late * 0.45 + facing * 0.16);
}

// Choose a shot family from the style weights, bent by the situation.
// Returns one of draw | guard | takeout | freeze | raise.
export function chooseShotFamily(style, G, rand) {
  const house = readHouse(G.stones);
  const pressure = pressureOf(G);
  const w = {
    draw: style.draw, guard: style.guard, takeout: style.takeout,
    freeze: style.freeze, raise: style.raise,
  };
  // No target, no takeout/freeze: an empty house is a drawing contest.
  if (!house.yourBest) { w.takeout *= 0.15; w.freeze *= 0.2; w.draw *= 1.5; }
  // Your stone on the button demands an answer from aggressive styles.
  if (house.shotStone && house.shotStone.team === 'you') {
    w.takeout *= 1 + style.risk * 1.6;
    w.freeze *= 1 + (1 - style.risk) * 0.9;
  }
  // A rival guard already up invites the draw behind it; no guard invites
  // building one, especially for wall-builders holding a lead.
  if (house.rivalGuards.length) { w.draw *= 1.35; w.guard *= 0.45; }
  else if (G.score.rival >= G.score.you) w.guard *= 1.3;
  // Your guard in the free-guard zone early is protected: peel attempts are
  // pointless, so sensible styles draw or freeze instead.
  const totalThrown = G.thrown.you + G.thrown.rival;
  if (house.yourGuards.length && totalThrown < 5) { w.takeout *= 0.35; w.draw *= 1.2; }
  // A rival stone short of the house is raise bait for gamblers.
  const raiseBait = G.stones.some((s) => s.team === 'rival' && !s.out
    && !inHouse(s) && s.y > SHEET.houseY && s.y < SHEET.hogFarY);
  if (raiseBait) w.raise *= 1 + style.risk * 1.8; else w.raise *= 0.3;
  // Pressure: risk-takers swing bigger, technicians tighten up.
  w.takeout *= 1 + pressure * style.risk;
  w.raise *= 1 + pressure * style.risk * 0.8;
  w.draw *= 1 + pressure * (1 - style.risk) * 0.4;

  let total = 0;
  for (const k of Object.keys(w)) total += w[k];
  let roll = rand() * total;
  for (const k of Object.keys(w)) {
    roll -= w[k];
    if (roll <= 0) return k;
  }
  return 'draw';
}

// Where each shot family wants the stone to finish (before river
// compensation). Guards sit in the free-guard zone at the style's preferred
// depth; freezes snuggle against your best stone; raises strike a friendly
// stone square so it promotes into the rings.
export function shotTarget(family, style, G, rand) {
  const house = readHouse(G.stones);
  const jitter = (n) => (rand() - 0.5) * n;
  switch (family) {
    case 'guard': {
      const depth = 0.35 + style.guardDepth * 0.55; // 0 = hog line, 1 = house edge
      return {
        x: SHEET.houseX + jitter(90),
        y: SHEET.hogFarY - depth * (SHEET.hogFarY - (SHEET.houseY + SHEET.houseR)) + jitter(24),
        powerBoost: -0.13,
      };
    }
    case 'takeout': {
      const t = house.yourBest || house.shotStone || { x: SHEET.houseX, y: SHEET.houseY };
      return { x: t.x, y: t.y, powerBoost: 0.24 + style.risk * 0.08 };
    }
    case 'freeze': {
      const t = house.yourBest || { x: SHEET.houseX, y: SHEET.houseY };
      return { x: t.x + jitter(14), y: t.y + SHEET.stoneR * 1.9, powerBoost: 0.015 };
    }
    case 'raise': {
      const bait = G.stones
        .filter((s) => s.team === 'rival' && !s.out && !inHouse(s) && s.y > SHEET.houseY)
        .sort((a, b) => distToButton(a) - distToButton(b))[0];
      const t = bait || { x: SHEET.houseX, y: SHEET.houseY + 90 };
      return { x: t.x, y: t.y, powerBoost: 0.13 };
    }
    case 'draw':
    default: {
      // Draw to the button, or tuck behind a friendly guard when one stands.
      const guard = house.rivalGuards[0];
      if (guard && rand() < 0.55) {
        return { x: guard.x + jitter(30), y: guard.y - 78 + jitter(26), powerBoost: 0 };
      }
      return { x: SHEET.houseX + jitter(64), y: SHEET.houseY + jitter(64), powerBoost: 0 };
    }
  }
}

// Full plan: family, target, and the delivery (angle/power/curl) that aims
// at it after compensating for the river. Compensation is scaled by how
// well this skip reads channels, sharpened by comeback pressure for styles
// that thrive on it, and blurred by execution error from skill.
export function planShot(G, sheet, rival, style, weather) {
  const rand = rng(G.seed + G.end * 977 + G.thrown.rival * 131 + G.sheetIndex * 17
    + G.matchNumber * 7919);
  const pressure = pressureOf(G);
  const family = chooseShotFamily(style, G, rand);
  const target = shotTarget(family, style, G, rand);

  // The river's total sideways carry on a centre-line delivery, in pixels.
  // A perfect reader aims that far up-current; everyone else aims part-way
  // and watches the water finish the sentence.
  const carry = currentStrength(sheet, weather) * 118;
  const sense = Math.min(1, rival.channelSense
    * (1 + pressure * style.comeback * 0.35));
  const windCarry = weather ? weather.wind * 1.15 : 0;
  const compensatedX = target.x - (carry + windCarry) * sense;

  const dx = compensatedX - SHEET.houseX;
  const dy = SHEET.hackY - target.y;
  const skillErr = (100 - rival.skill) / 100;
  const sharp = 1 - pressure * style.comeback * 0.45; // comeback skips lock in
  const errScale = (0.35 + skillErr) * sharp;
  const angle = Math.atan2(dx, dy) + (rand() - 0.5) * 0.045 * errScale;
  const distFrac = Math.min(1, dy / (SHEET.hackY - SHEET.houseY + 130));
  let power = 0.15 + distFrac * 0.36 + target.powerBoost;
  // Weather weight: snowfall needs more arm, a deep freeze needs less.
  // Stopping distance scales with speed squared, so weight scales with
  // the square root of the friction multiplier.
  if (weather) power *= Math.sqrt(weather.friction);
  power *= Math.sqrt(sheet.friction); // fast tier ice needs less arm
  power += (rand() - 0.5) * 0.085 * errScale;
  power = Math.max(0.12, Math.min(1, power));
  // Turn chosen to bend back toward the target against the current.
  const curl = Math.max(-1, Math.min(1,
    -Math.sign(carry || 1) * (0.25 + rand() * 0.5) * sense + (rand() - 0.5) * 0.4));

  return { family, target, angle, power, curl, pressure, sense, carry };
}

// Human-readable call for the message bar, in the sport's own language.
export function shotCall(family, rival) {
  const calls = {
    draw: `${rival.name} (${rival.style}) draws for the button.`,
    guard: `${rival.name} (${rival.style}) builds a guard.`,
    takeout: `${rival.name} (${rival.style}) — takeout weight!`,
    freeze: `${rival.name} (${rival.style}) tries the freeze.`,
    raise: `${rival.name} (${rival.style}) goes for the raise!`,
  };
  return calls[family] || calls.draw;
}
