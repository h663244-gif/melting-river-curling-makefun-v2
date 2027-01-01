// Stone physics on a river that fights back.
//
// The sheet is drawn vertically: hack at the bottom, house near the top. A
// delivered stone slides up-sheet, curls from its spin (spin decays as it
// travels, so the bend comes late, as on real ice), loses speed to pebbled
// friction, and gets dragged sideways whenever it crosses a melt channel —
// harder the deeper it sits in the band, harder still in thaw weather.
//
// Sweeping is a strategy, not a button: a fresh brush melts a water film
// that cuts friction and weakens the channel's grip, but sweeping too long
// overheats the ice and leaves a puddle that grabs the stone and kills its
// run. Stones also polish wear tracks into the sheet; later stones run
// faster along a track someone else already burned in.
//
// Weather is real: thaw strengthens channel drag, snowfall raises friction,
// crosswind adds constant lateral drift, a deep freeze speeds everything.

export const SHEET = {
  left: 430, right: 850, top: 150, bottom: 700,
  houseX: 640, houseY: 300, houseR: 146,
  hackY: 662, stoneR: 23,
  hogFarY: 492,        // far hog line: delivered stone must cross it
  hogNearY: 622,       // near hog line by the hack
  backY: 168,          // back line behind the house
  teeY: 300,
};

// Y of a channel's centre line at a given x (the band waves across the sheet).
export function channelY(channel, x) {
  return channel.baseY + Math.sin(x * channel.wave + channel.phase) * channel.amp;
}

// Which channel holds a point, and how deep inside it is. Depth is the
// gradient that matters: 0 at the bank, 1 at the centre line, then scaled
// by the channel's own cut depth, so a deep tier channel drags far harder
// than a shallow pond-league trickle at the same spot.
export function channelAt(channels, x, y) {
  let best = null;
  for (const ch of channels) {
    const d = Math.abs(y - channelY(ch, x));
    const depth = 1 - d / (ch.width / 2);
    if (depth > 0 && (!best || depth > best.depth)) {
      best = { channel: ch, depth, grip: Math.pow(depth, 1.5) * ch.depth };
    }
  }
  return best;
}

// Total sideways drag a sheet's channels will apply to a stone travelling
// the centre line, roughly integrated. The HUD shows this as the current
// strength and the AI uses it to decide how far to aim off-line.
export function currentStrength(sheet, weather) {
  let sum = 0;
  for (const ch of sheet.channels) sum += ch.flow * ch.depth;
  return sum * sheet.melt * (weather ? weather.flow : 1) * 0.0016;
}

let nextStoneId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y,
    vx: 0, vy: 0, spin: 0, angle: 0,
    moving: false, out: false,
    swept: 0, inChannel: 0, channelDrag: 0,
    crossedHog: false, touchedStone: false, delivered: false,
    guard: false, frozenOn: -1, raised: false,
    trail: [],
  };
}

// Is a point inside a sweep puddle? Puddles are the price of over-sweeping:
// standing water that grabs a stone and scrubs its speed.
export function puddleAt(puddles, x, y) {
  if (!puddles) return null;
  for (const p of puddles) {
    if (Math.hypot(x - p.x, y - p.y) < p.r) return p;
  }
  return null;
}

// Wear tracks: polished lines earlier stones burned into the pebble. A stone
// running along a track meets less friction and holds its line better.
export function wearAt(wear, x, y) {
  if (!wear || !wear.length) return 0;
  let best = 0;
  for (const w of wear) {
    const d = Math.hypot(x - w.x, y - w.y);
    if (d < 26) best = Math.max(best, 1 - d / 26);
  }
  return best;
}

// Advance every moving stone by dt seconds.
// opts: {
//   sweeping: player holds the brush on the active stone,
//   sweepPower: 0..1 effective brush strength after stamina/heat,
//   activeId, weather: weather state object (physics multipliers),
//   puddles: [{x,y,r}], wear: [{x,y}] polished track points,
// }
export function stepStones(stones, sheet, dt, opts = {}) {
  const events = [];
  const weather = opts.weather || { friction: 1, flow: 1, wind: 0, fog: 0 };
  const sweepPower = opts.sweepPower ?? 1;

  for (const s of stones) {
    if (!s.moving || s.out) continue;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < 4) {
      s.moving = false; s.vx = 0; s.vy = 0;
      events.push({ type: 'stop', id: s.id });
      continue;
    }

    const isSwept = !!opts.sweeping && s.id === opts.activeId && sweepPower > 0.05;
    if (isSwept) s.swept += dt * sweepPower;

    // Spin decays as the stone travels: the curl is gentle early and bites
    // late, which is why draw weight and turn must be chosen together.
    s.spin *= Math.max(0, 1 - 0.16 * dt);

    const hit = channelAt(sheet.channels, s.x, s.y);
    s.inChannel = hit ? hit.depth : 0;

    // Friction stack: sheet ice x weather, eased inside meltwater, eased
    // along wear tracks, cut hard by a fresh brush, and spiked by puddles.
    let friction = 138 * sheet.friction * weather.friction;
    if (hit) friction *= 0.82;
    const wear = wearAt(opts.wear, s.x, s.y);
    if (wear > 0) friction *= 1 - 0.22 * wear;
    if (isSwept) friction *= 1 - 0.48 * sweepPower;
    const puddle = puddleAt(opts.puddles, s.x, s.y);
    if (puddle) friction *= 2.1;
    const decel = Math.min(speed, friction * dt);
    s.vx -= (s.vx / speed) * decel;
    s.vy -= (s.vy / speed) * decel;

    // Curl from spin. Sweeping straightens the line (the film lets the
    // stone run true); a puddle kills the turn entirely.
    const curlAccel = s.spin * 30 * (1.3 - Math.min(1, speed / 430));
    const curlScale = puddle ? 0.1 : isSwept ? 1 - 0.65 * sweepPower : 1;
    s.vx += curlAccel * dt * curlScale;

    // Crosswind: a constant sideways drift over the whole sheet.
    if (weather.wind) s.vx += weather.wind * dt * (isSwept ? 0.7 : 1);

    // THE RIVER. Meltwater drags the stone sideways toward the current's
    // own speed, scaled by the depth gradient (grip), the sheet's melt and
    // the weather's flow multiplier. Modelling it as an approach to the
    // current velocity (not unbounded acceleration) means a slow stone in
    // the band gets carried firmly but never launched off the sheet.
    // A fresh brush fights the current; an overheated one cannot.
    s.channelDrag = 0;
    if (hit) {
      const currentSpeed = Math.sign(hit.channel.flow)
        * Math.min(105, Math.abs(hit.channel.flow) * 0.34)
        * sheet.melt * weather.flow;
      const resist = isSwept ? 1 - 0.55 * sweepPower : 1;
      const rate = 2.0 * hit.grip * resist;
      const dvx = (currentSpeed - s.vx) * Math.min(1, rate * dt);
      s.vx += dvx;
      s.channelDrag = dvx / dt;
    }

    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.7;
    if (s.y < SHEET.hogFarY) s.crossedHog = true;

    // Trail for the brush streaks and the polished wear the renderer paints.
    s.trail.push({ x: s.x, y: s.y, swept: isSwept, channel: s.inChannel });
    if (s.trail.length > 110) s.trail.shift();

    // Out of play: through the side boards or past the back line.
    if (s.x < SHEET.left - 24 || s.x > SHEET.right + 24 || s.y < SHEET.top - 26) {
      s.moving = false; s.out = true;
      events.push({ type: 'out', id: s.id, team: s.team });
    }
  }

  // Stone-on-stone collisions: equal-mass exchange along the contact normal
  // with a little energy loss, so takeouts feel heavy. We classify the
  // outcome as it happens: a freeze (delivered stone stops touching its
  // target), a raise (a stone is promoted into the house), a plain hit.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = SHEET.stoneR * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist;
      const overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const wasInHouse = (s) =>
        Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) <= SHEET.houseR;
      const aWas = wasInHouse(a), bWas = wasInHouse(b);
      const impulse = rel * 0.92;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A struck stone picks up a whisper of the striker's turn.
      b.spin += a.spin * 0.18; a.spin *= 0.82;
      a.moving = Math.hypot(a.vx, a.vy) >= 4;
      b.moving = Math.hypot(b.vx, b.vy) >= 4;
      a.touchedStone = true; b.touchedStone = true;
      const striker = Math.hypot(a.vx, a.vy) < Math.hypot(b.vx, b.vy) ? a : b;
      const struck = striker === a ? b : a;
      const freeze = rel < 150 && Math.hypot(striker.vx, striker.vy) < 42;
      if (freeze) striker.frozenOn = struck.id;
      const raise = (!aWas && wasInHouse(a)) || (!bWas && wasInHouse(b));
      if (raise) { if (!aWas && wasInHouse(a)) a.raised = true; if (!bWas && wasInHouse(b)) b.raised = true; }
      events.push({
        type: freeze ? 'freeze' : raise ? 'raise' : 'hit',
        a: a.id, b: b.id, power: rel, striker: striker.id, struck: struck.id,
      });
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.out);
}

// Distance from the button (house centre); the only number scoring reads.
export function distToButton(s) {
  return Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
}

export function inHouse(s) {
  return !s.out && distToButton(s) <= SHEET.houseR + SHEET.stoneR * 0.4;
}

// Free-guard zone: between the far hog line and the house, outside the
// rings. Early in an end, guards here are protected (see game.js).
export function inFreeGuardZone(s) {
  return !s.out && s.y < SHEET.hogFarY && s.y > SHEET.houseY - SHEET.houseR
    && distToButton(s) > SHEET.houseR + SHEET.stoneR * 0.4;
}

// Curling scoring: only stones in the house count. The team closest to the
// button scores one for each of its stones beating the opponent's closest.
// A blank end (nobody home) scores nothing and keeps the hammer put.
export function scoreEnd(stones) {
  const ranked = stones
    .filter((s) => inHouse(s))
    .map((s) => ({ stone: s, dist: distToButton(s) }))
    .sort((p, q) => p.dist - q.dist);
  if (!ranked.length) return { team: null, points: 0, ranked };
  const winner = ranked[0].stone.team;
  let points = 0;
  for (const entry of ranked) {
    if (entry.stone.team !== winner) break;
    points++;
  }
  return { team: winner, points, ranked };
}

// Predict a delivery by simulating a ghost stone with the exact same rules
// (no collisions, no sweeping), so the aim guide honestly shows the river's
// drag and the weather's drift. Fog truncates the guide: you aim into the
// murk and trust your read. Dots carry their channel depth so the renderer
// can turn them orange where the river takes over.
export function predictPath(sheet, x, y, vx, vy, spin, opts = {}) {
  const ghost = makeStone('you', x, y);
  ghost.vx = vx; ghost.vy = vy; ghost.spin = spin; ghost.moving = true;
  const points = [];
  const dt = 1 / 60;
  const fog = opts.weather ? opts.weather.fog : 0;
  const maxSteps = Math.floor(60 * 9 * (1 - 0.62 * fog));
  for (let i = 0; i < maxSteps && ghost.moving && !ghost.out; i++) {
    stepStones([ghost], sheet, dt, {
      weather: opts.weather, puddles: opts.puddles, wear: opts.wear,
    });
    if (i % 5 === 0) {
      points.push({ x: ghost.x, y: ghost.y, channel: ghost.inChannel, drag: ghost.channelDrag });
    }
  }
  points.push({
    x: ghost.x, y: ghost.y, channel: ghost.inChannel,
    drag: ghost.channelDrag, fogCut: fog > 0.2 && ghost.moving,
  });
  return points;
}

// Sanity helper used by the playtest: deliver the same stone on a sheet
// with channels and on a channel-free copy, and report how far sideways
// the river dragged it. If this ever returns ~0, the mechanic is broken.
export function channelDragDemo(sheet, weather) {
  const run = (channels) => {
    const s = makeStone('you', SHEET.houseX, SHEET.hackY);
    s.vx = 0; s.vy = -320; s.spin = 0; s.moving = true;
    const copy = { ...sheet, channels };
    let maxDeviation = 0;
    for (let i = 0; i < 60 * 8 && s.moving && !s.out; i++) {
      stepStones([s], copy, 1 / 60, { weather });
      maxDeviation = Math.max(maxDeviation, Math.abs(s.x - SHEET.houseX));
    }
    return { x: s.x, y: s.y, maxDeviation };
  };
  const withRiver = run(sheet.channels);
  const noRiver = run([]);
  // Channels alternate direction, so the net finish can re-centre even
  // though the river shoved the stone hard mid-slide; maxDeviation is the
  // honest measure of the drag, sideways the net finish offset.
  return {
    withRiver, noRiver,
    sideways: withRiver.x - noRiver.x,
    maxDeviation: withRiver.maxDeviation,
    drifted: withRiver.maxDeviation > 18 && noRiver.maxDeviation < 1,
  };
}
