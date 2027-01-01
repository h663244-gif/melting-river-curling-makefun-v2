// Rendering: an aurora rink with a river running under it.
//
// Scene layers, back to front: aurora sky with stars, pine-forest
// silhouette, floodlight cones, crowd stands with flags and banners on both
// sides of the sheet, falling snow, then the ice itself — cracks, pebbled
// texture, polished wear tracks where stones have slid, glowing house
// rings, melt channels with animated flow chevrons showing direction and
// strength, sweep puddles, brush trails, stones with reflections and
// shadows, and HUD panels in every corner.
//
// The palette is a two-colour high-saturation fight: teal ice against
// orange/red accents, re-skinned per sheet. The cover composition follows
// the winner-cover rules: mechanism mid-action, one oversized anchor stone,
// a slogan across the top, big numbers as visual elements, no empty space.

import { G, sheet, rival, rivalStyle, tier, STONES_PER_END, ENDS_PER_MATCH } from './game.js';
import { SHEET, channelY, predictPath, currentStrength } from './physics.js';
import { deliveryVelocity, sweepPower } from './game.js';
import { rng } from './data.js';

export const W = 1280, H = 720;
const TEAL = '#0e7c86', TEAL_DARK = '#073b4c', ORANGE = '#ff7a1a', ORANGE_HOT = '#ff4d2e';
const INK = '#0a2e3a', PAPER = '#f4fbff', GOLD = '#ffd23f';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.shadowColor = 'rgba(4,40,54,.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, 16); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 16);
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight) {
  ctx.font = `700 ${size}px Arial, sans-serif`;
  const words = String(str).split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      text(ctx, line, x, yy, size, color, 'left', 700);
      line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', 700);
  return yy;
}

// --- Sky, aurora, forest, floodlights -------------------------------------

function drawSky(ctx) {
  const aurora = sheet() ? sheet().aurora : 0.5;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#062f45');
  g.addColorStop(0.28, '#0a5e73');
  g.addColorStop(0.62, '#bfeef7');
  g.addColorStop(1, '#e8fbff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // Stars in the dark band above the slogan.
  const rand = rng(2027);
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  for (let i = 0; i < 110; i++) {
    const x = rand() * W, y = rand() * 150;
    ctx.globalAlpha = 0.35 + rand() * 0.65;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Aurora curtains: layered sine ribbons, brighter on higher tiers and
  // slowly breathing with the clock (frozen in screenshot poses).
  const ribbons = [
    ['rgba(46,230,168,', 0.50], ['rgba(25,194,194,', 0.38], ['rgba(138,43,226,', 0.26],
  ];
  ribbons.forEach(([color, alpha], k) => {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = 26 + k * 30
        + Math.sin(x * 0.004 + G.time * 0.35 + k * 1.7) * 22
        + Math.sin(x * 0.011 - G.time * 0.2) * 9;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = W; x >= 0; x -= 16) {
      const y = 96 + k * 34
        + Math.sin(x * 0.004 + G.time * 0.35 + k * 1.7) * 22;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = `${color}${(alpha * aurora).toFixed(3)})`;
    ctx.fill();
  });

  // Pine-forest silhouette along the horizon behind the panels.
  drawForest(ctx, 706, '#073b4c', 1);
  drawForest(ctx, 718, '#0a4a5e', 0.72);
}

function drawForest(ctx, baseY, color, scale) {
  const rand = rng(baseY);
  ctx.fillStyle = color;
  for (let x = -10; x < W + 20; x += 26) {
    const h = (44 + rand() * 58) * scale;
    const wHalf = (13 + rand() * 8) * scale;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x + wHalf, baseY - h);
    ctx.lineTo(x + wHalf * 2, baseY);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(x + wHalf - 2, baseY - 8, 4, 10);
  }
}

function drawFloodlights(ctx) {
  // Two light towers washing the sheet; cones are translucent so the ice
  // stays readable, and the lamp heads glow.
  for (const [lx, tx] of [[96, 520], [1184, 760]]) {
    const grad = ctx.createLinearGradient(lx, 128, tx, 560);
    grad.addColorStop(0, 'rgba(255,244,190,.34)');
    grad.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(lx, 128);
    ctx.lineTo(tx - 170, 580);
    ctx.lineTo(tx + 170, 580);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = TEAL_DARK;
    ctx.fillRect(lx - 4, 128, 8, 66);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(lx + i * 17, 122, 10, 0, 7);
      ctx.fillStyle = '#fff7cc'; ctx.fill();
      ctx.strokeStyle = TEAL_DARK; ctx.lineWidth = 2.5; ctx.stroke();
    }
  }
}

// Crowd stands flanking the sheet: tiered rows of heads in team colours,
// flags on poles, and a banner naming the tier. The crowd grows with the
// sheet's attendance figure as you climb.
function drawCrowd(ctx) {
  const s = sheet();
  const density = Math.min(1, 0.35 + s.crowd / 9000);
  for (const sideX of [386, 854]) {
    ctx.fillStyle = 'rgba(7,59,76,.88)';
    rr(ctx, sideX, 150, 40, 550, 10); ctx.fill();
    const rand = rng(sideX * 3 + G.sheetIndex);
    for (let row = 0; row < 34; row++) {
      for (let col = 0; col < 3; col++) {
        if (rand() > density) continue;
        const x = sideX + 8 + col * 12 + (rand() - 0.5) * 3;
        const y = 166 + row * 15.4 + Math.sin(G.time * 3 + row) * 1.1;
        ctx.beginPath(); ctx.arc(x, y, 4.1, 0, 7);
        ctx.fillStyle = [s.palette[0], s.palette[1], '#ffffff', GOLD][Math.floor(rand() * 4)];
        ctx.fill();
      }
    }
    // Flags waving over the stand.
    for (let i = 0; i < 3; i++) {
      const fx = sideX + 20, fy = 196 + i * 190;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(fx, fy + 34); ctx.lineTo(fx, fy - 30); ctx.stroke();
      const wave = Math.sin(G.time * 4 + i * 2) * 4;
      ctx.fillStyle = i % 2 ? s.palette[1] : s.palette[0];
      ctx.beginPath();
      ctx.moveTo(fx, fy - 30);
      ctx.quadraticCurveTo(fx + 16, fy - 26 + wave, fx + 30, fy - 20 + wave);
      ctx.lineTo(fx, fy - 8);
      ctx.closePath(); ctx.fill();
    }
  }
}

// --- Slogan banner ---------------------------------------------------------

function drawSlogan(ctx) {
  const cover = G.shotMode === 'cover';
  const h = cover ? 122 : 100;
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, 'rgba(7,59,76,.96)');
  grad.addColorStop(0.55, 'rgba(14,124,134,.94)');
  grad.addColorStop(1, 'rgba(10,94,115,.96)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, h);
  ctx.fillStyle = ORANGE; ctx.fillRect(0, h, W, 7);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowOffsetY = 4;
  text(ctx, 'THE RIVER DRAGS YOUR STONE SIDEWAYS', W / 2, cover ? 52 : 42,
    cover ? 56 : 45, '#ffffff', 'center', 900);
  ctx.restore();
  text(ctx, '576 ENDS · 192 RIVALS · 48 FROZEN RIVERS — THE RIVER UNDER THE ICE FIGHTS BACK',
    W / 2, cover ? 98 : 79, cover ? 21 : 17, '#ffd9ae', 'center', 800);
}

// --- The sheet -------------------------------------------------------------

function drawSheet(ctx) {
  const { left, right, top, bottom } = SHEET;
  const s = sheet();
  // Side boards in the sheet palette.
  ctx.fillStyle = s.palette[1];
  rr(ctx, left - 24, top - 6, 20, bottom - top + 12, 8); ctx.fill();
  ctx.fillStyle = s.palette[0];
  rr(ctx, right + 4, top - 6, 20, bottom - top + 12, 8); ctx.fill();
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#ffffff'); ice.addColorStop(0.5, '#eaf7fc'); ice.addColorStop(1, '#d3eef8');
  rr(ctx, left, top, right - left, bottom - top, 10);
  ctx.fillStyle = ice; ctx.fill();
  ctx.strokeStyle = 'rgba(14,124,134,.55)'; ctx.lineWidth = 2; ctx.stroke();

  ctx.save();
  rr(ctx, left, top, right - left, bottom - top, 10); ctx.clip();

  // Cracks spidering through the ice.
  const crackRand = rng(31337 + G.sheetIndex * 7);
  ctx.strokeStyle = 'rgba(14,124,134,.20)'; ctx.lineWidth = 1.3;
  for (let i = 0; i < 26; i++) {
    let x = left + crackRand() * (right - left);
    let y = top + crackRand() * (bottom - top);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += (crackRand() - 0.5) * 90; y += (crackRand() - 0.5) * 56;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Pebbled texture: the sprayed droplets real curling ice is made of.
  const pebbleRand = rng(777 + G.sheetIndex);
  ctx.fillStyle = 'rgba(120,190,215,.38)';
  for (let i = 0; i < 380; i++) {
    ctx.beginPath();
    ctx.arc(left + 8 + pebbleRand() * (right - left - 16),
      top + 8 + pebbleRand() * (bottom - top - 16), 1.6, 0, 7);
    ctx.fill();
  }
  // Polished wear tracks where stones have already slid this end.
  for (const w of G.wear) {
    ctx.beginPath(); ctx.arc(w.x, w.y, 13, 0, 7);
    ctx.fillStyle = 'rgba(255,255,255,.20)'; ctx.fill();
  }
  // Centre line, hog lines, back line, tee line.
  ctx.strokeStyle = 'rgba(10,46,58,.32)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.houseX, top + 6); ctx.lineTo(SHEET.houseX, bottom - 6); ctx.stroke();
  ctx.strokeStyle = ORANGE_HOT; ctx.lineWidth = 5;
  for (const y of [SHEET.hogFarY, SHEET.hogNearY]) {
    ctx.beginPath(); ctx.moveTo(left + 6, y); ctx.lineTo(right - 6, y); ctx.stroke();
  }
  text(ctx, 'HOG LINE', left + 58, SHEET.hogFarY - 13, 12, ORANGE_HOT, 'center', 900);
  ctx.strokeStyle = 'rgba(10,46,58,.45)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(left + 6, SHEET.backY); ctx.lineTo(right - 6, SHEET.backY); ctx.stroke();

  drawChannels(ctx);
  drawHouse(ctx);
  // Sweep puddles last, on top of the channels: standing water with a
  // bright rim and a label, impossible to mistake for meltwater.
  for (const p of G.puddles) {
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.62, 0, 0, 7);
    ctx.fillStyle = 'rgba(16,90,200,.68)'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, 'PUDDLE', p.x, p.y, 12, '#ffffff', 'center', 900);
  }
  ctx.restore();

  // Hack at the bottom.
  ctx.fillStyle = TEAL_DARK;
  rr(ctx, SHEET.houseX - 34, SHEET.hackY + 15, 68, 14, 6); ctx.fill();
  text(ctx, 'HACK', SHEET.houseX, SHEET.hackY + 42, 12, TEAL_DARK, 'center');
}

// Melt channels: glowing ribbons with animated flow chevrons. Chevron size
// and march speed scale with the channel's real flow and the weather, so
// the picture literally shows how hard the river will drag.
function drawChannels(ctx) {
  const { left, right } = SHEET;
  const flowScale = G.weather ? G.weather.flow : 1;
  for (const ch of sheet().channels) {
    for (const [width, color] of [
      [ch.width + 18, 'rgba(25,194,194,.26)'],
      [ch.width, 'rgba(16,170,210,.55)'],
      [ch.width * 0.45, 'rgba(140,240,255,.78)'],
    ]) {
      ctx.beginPath();
      for (let x = left - 4; x <= right + 4; x += 14) {
        const y = channelY(ch, x);
        if (x === left - 4) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke();
    }
    const dir = Math.sign(ch.flow);
    const strength = Math.min(1.6, Math.abs(ch.flow) * ch.depth * flowScale / 320);
    const speed = 34 + 58 * strength;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) {
      const span = right - left;
      const x = left + (((i * span / 6 + G.time * speed * dir) % span) + span) % span;
      const y = channelY(ch, x);
      const s = 0.75 + strength * 0.55;
      ctx.save(); ctx.translate(x, y); ctx.scale(dir * s, s);
      // Chevron: two strokes, unmistakably a flow arrow at thumbnail size.
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, -11); ctx.lineTo(9, 0); ctx.lineTo(-6, 11); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-19, -11); ctx.lineTo(-4, 0); ctx.lineTo(-19, 11); ctx.stroke();
      ctx.restore();
    }
    const labelX = dir > 0 ? left + 86 : right - 86;
    text(ctx, dir > 0 ? 'CURRENT >>>' : '<<< CURRENT',
      labelX, channelY(ch, labelX) - ch.width / 2 - 4, 13, TEAL_DARK, 'center', 900);
  }
}

function drawHouse(ctx) {
  const { houseX: x, houseY: y } = SHEET;
  const rings = [[146, ORANGE], [110, '#ffffff'], [74, TEAL], [41, '#ffffff'], [17, ORANGE_HOT]];
  ctx.save();
  ctx.shadowColor = 'rgba(255,122,26,.75)'; ctx.shadowBlur = 26;
  ctx.beginPath(); ctx.arc(x, y, 148, 0, 7);
  ctx.fillStyle = 'rgba(255,160,60,.35)'; ctx.fill();
  ctx.restore();
  for (const [r, color] of rings) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(10,46,58,.35)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(10,46,58,.4)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 156, y); ctx.lineTo(x + 156, y); ctx.stroke();
  text(ctx, 'HOUSE', x, y - 126, 15, '#ffffff', 'center', 900);
  text(ctx, 'BUTTON', x, y + 34, 11, TEAL_DARK, 'center', 900);
}

// --- Stones, brush, trails -------------------------------------------------

export function drawStone(ctx, s, scale = 1, handleOverride = null) {
  const r = SHEET.stoneR * scale;
  ctx.save();
  ctx.translate(s.x, s.y);
  // Reflection on the polished ice, then contact shadow.
  ctx.beginPath(); ctx.ellipse(0, r * 1.06, r * 0.92, r * 0.34, 0, 0, 7);
  ctx.fillStyle = s.team === 'you' ? 'rgba(14,124,134,.30)' : 'rgba(255,122,26,.32)';
  ctx.fill();
  ctx.beginPath(); ctx.ellipse(4 * scale, 7 * scale, r * 1.02, r * 0.9, 0, 0, 7);
  ctx.fillStyle = 'rgba(6,50,66,.30)'; ctx.fill();
  // Granite body with a lit shoulder.
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.14, 0, 0, r);
  g.addColorStop(0, '#fdfefe'); g.addColorStop(0.55, '#c9d6dd'); g.addColorStop(1, '#7e97a4');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(10,46,58,.55)'; ctx.lineWidth = 2.4 * scale; ctx.stroke();
  const rand = rng(s.id * 31 + 7);
  ctx.fillStyle = 'rgba(70,100,115,.5)';
  const speck = Math.min(2.2 * scale, 7);
  for (let i = 0; i < 26; i++) {
    const a = rand() * 7, d = rand() * r * 0.86;
    ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d, speck, speck);
  }
  // Team insert + handle, drawn like a real curling stone from above: a
  // coloured ring insert on the granite, two handle posts and the grip bar
  // across the top — never a filled disc with a centre dot (reads as an eye).
  let color = handleOverride || ORANGE;
  if (s.team === 'you' && !handleOverride) {
    const unlocked = G.career.skinsUnlocked;
    const skin = G.content.skins[unlocked[unlocked.length - 1] || 0];
    color = skin ? skin.color : TEAL;
  }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0, 7); ctx.fillStyle = color; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.40, 0, 7);
  ctx.fillStyle = '#e8f0f3'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.4 * scale;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0, 7); ctx.stroke();
  ctx.rotate(s.angle || 0);
  ctx.fillStyle = 'rgba(6,50,66,.35)';
  rr(ctx, -r * 0.44, -r * 0.10 + 3 * scale, r * 0.88, r * 0.24, r * 0.12); ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, -r * 0.44, -r * 0.13, r * 0.88, r * 0.26, r * 0.12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2 * scale;
  rr(ctx, -r * 0.44, -r * 0.13, r * 0.88, r * 0.26, r * 0.12); ctx.stroke();
  for (const px of [-r * 0.34, r * 0.34]) {
    ctx.beginPath(); ctx.arc(px, 0, r * 0.085, 0, 7);
    ctx.fillStyle = '#ffffff'; ctx.fill();
  }
  ctx.restore();
  if (s.guard) text(ctx, 'GUARD', s.x, s.y - r - 11, 11, TEAL_DARK, 'center', 900);
}

export function drawBrush(ctx, x, y, hot, scale = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-0.5); ctx.scale(scale, scale);
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(58, -86); ctx.stroke();
  ctx.fillStyle = hot ? ORANGE_HOT : ORANGE;
  rr(ctx, -34, -4, 68, 20, 7); ctx.fill();
  ctx.fillStyle = '#ffe9c9';
  for (let i = -3; i <= 3; i++) ctx.fillRect(i * 9 - 2, 14, 4, 12);
  ctx.restore();
}

function drawTrailsAndBrush(ctx) {
  for (const s of G.stones) {
    if (!s.trail || s.trail.length < 2) continue;
    for (let i = 1; i < s.trail.length; i++) {
      const p = s.trail[i];
      ctx.beginPath();
      ctx.moveTo(s.trail[i - 1].x, s.trail[i - 1].y);
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = p.swept ? 'rgba(255,196,64,.88)' : 'rgba(255,255,255,.55)';
      ctx.lineWidth = p.swept ? 15 : 8;
      ctx.lineCap = 'round'; ctx.stroke();
    }
  }
  const active = G.stones.find((s) => s.id === G.activeId && s.moving);
  if (active && (G.sweeping || G.shotMode)) {
    drawBrush(ctx, active.x + 32, active.y - 36, G.sweeping || G.sweep.heat > 0.5);
  }
  for (const p of G.particles) {
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7);
    ctx.fillStyle = p.swept ? 'rgba(255,214,110,.95)' : 'rgba(255,255,255,.92)';
    ctx.fill();
  }
}

function drawAimGuide(ctx) {
  if (G.phase !== 'aim' || G.turn !== 'you') return;
  const v = deliveryVelocity(G.aim.angle, G.aim.power);
  const path = predictPath(sheet(), SHEET.houseX, SHEET.hackY, v.vx, v.vy,
    G.aim.curl, { weather: G.weather, puddles: G.puddles, wear: G.wear });
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    ctx.beginPath(); ctx.arc(p.x, p.y, i === path.length - 1 ? 13 : 8, 0, 7);
    ctx.fillStyle = p.channel > 0.15 ? ORANGE_HOT : 'rgba(7,59,76,.78)';
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
  }
  const last = path[path.length - 1];
  if (last && last.fogCut) {
    text(ctx, 'FOG — GUIDE CUT', last.x, last.y - 26, 14, TEAL_DARK, 'center', 900);
  }
  drawStone(ctx, { id: 999, team: 'you', x: SHEET.houseX, y: SHEET.hackY, angle: G.aim.curl * 0.6 });
}

// --- HUD panels ------------------------------------------------------------

function drawLeftPanel(ctx) {
  const s = sheet(), r = rival();
  panel(ctx, 14, 140, 364, 236, TEAL_DARK);
  text(ctx, `END ${G.end}/${ENDS_PER_MATCH}`, 36, 172, 40, '#ffffff');
  text(ctx, G.hammer === 'you' ? 'HAMMER: YOU' : 'HAMMER: RIVAL', 36, 210, 23, GOLD);
  // Hammer glyph drawn, not emoji, so it renders everywhere.
  ctx.save(); ctx.translate(330, 196); ctx.rotate(0.6);
  ctx.fillStyle = '#c98a4b'; ctx.fillRect(-4, -6, 8, 44);
  ctx.fillStyle = '#d7e6ec'; rr(ctx, -22, -24, 44, 20, 5); ctx.fill();
  ctx.restore();
  text(ctx, `YOU  ${G.score.you}`, 36, 254, 36, '#5ee6e6');
  text(ctx, `${r.name.split(' ')[0].toUpperCase()}  ${G.score.rival}`, 206, 254, 27, '#ffb020');
  // End-by-end score strip.
  for (let e = 0; e < ENDS_PER_MATCH; e++) {
    const x = 36 + e * 27, y = 292;
    rr(ctx, x, y, 23, 23, 5);
    ctx.fillStyle = e < G.endScores.length
      ? (G.endScores[e] > 0 ? TEAL : G.endScores[e] < 0 ? ORANGE : '#5b7d8a')
      : 'rgba(255,255,255,.16)';
    ctx.fill();
    if (e < G.endScores.length && G.endScores[e] !== 0) {
      text(ctx, String(Math.abs(G.endScores[e])), x + 11.5, y + 12, 14, '#ffffff', 'center', 900);
    }
  }
  text(ctx, `Stones  you ${G.thrown.you}/${STONES_PER_END} · rival ${G.thrown.rival}/${STONES_PER_END}`,
    36, 338, 16, PAPER, 'left', 700);
  text(ctx, `${tier().short} · Sheet ${G.sheetIndex + 1}/48 · ${s.name}`, 36, 362, 15, '#bfeef7', 'left', 700);

  // Weather forecast: this end's physics plus the next three ends.
  panel(ctx, 14, 388, 364, 150, '#ffffff');
  text(ctx, 'WEATHER FORECAST', 36, 412, 16, TEAL);
  if (G.weather) {
    text(ctx, G.weather.name.toUpperCase(), 36, 440, 25, INK);
    text(ctx, G.weather.label, 36, 466, 16, ORANGE_HOT, 'left', 700);
    const current = currentStrength(s, G.weather);
    text(ctx, `Current strength ${current >= 0 ? '>>>' : '<<<'} ${Math.abs(current * 100).toFixed(0)}`
      + ` · ice x${(s.friction * G.weather.friction).toFixed(2)}`, 36, 490, 15, '#33565f', 'left', 700);
  }
  text(ctx, `Next: ${G.forecast.join(' → ')}`, 36, 516, 13.5, '#33565f', 'left', 700);

  // Rival card: next opponent's style, rating and motto.
  panel(ctx, 14, 550, 364, 156, ORANGE);
  text(ctx, 'RIVAL SKIP', 36, 574, 15, '#ffffff');
  text(ctx, r.name, 36, 600, 26, '#ffffff');
  text(ctx, `${r.style} · skill ${r.skill}/100 · rating ${r.rating}`, 36, 628, 16, '#fff4e6', 'left', 700);
  wrapText(ctx, `"${rivalStyle().motto}"`, 36, 654, 322, 15, '#fff4e6', 20);
  text(ctx, `Home sheet: ${G.content.sheets[r.homeSheet].name} · crowd ${s.crowd}`,
    36, 690, 13.5, '#fff4e6', 'left', 700);
}

function meter(ctx, x, y, w, label, frac, color, value) {
  text(ctx, label, x, y, 15, TEAL_DARK);
  text(ctx, value, x + w, y, 15, TEAL_DARK, 'right');
  rr(ctx, x, y + 13, w, 17, 8); ctx.fillStyle = 'rgba(10,46,58,.18)'; ctx.fill();
  rr(ctx, x, y + 13, Math.max(16, w * Math.min(1, Math.max(0, frac))), 17, 8);
  ctx.fillStyle = color; ctx.fill();
}

function drawRightPanel(ctx) {
  panel(ctx, 902, 140, 364, 196, '#ffffff');
  text(ctx, 'CHAMPIONSHIP', 924, 164, 17, TEAL);
  const nums = [[G.content.ends.length, 'ENDS'], [G.content.rivals.length, 'RIVALS'],
    [G.content.sheets.length, 'RIVERS']];
  nums.forEach(([n, label], i) => {
    const x = 962 + i * 122;
    text(ctx, String(n), x, 220, 62, i === 1 ? ORANGE_HOT : TEAL_DARK, 'center', 900);
    text(ctx, label, x, 262, 17, INK, 'center');
  });
  text(ctx, `${G.content.skins.length} skins · ${G.content.achievements.length} achievements · `
    + `${G.content.weather.length} weathers · ${G.content.styles.length} AI styles`,
    1084, 296, 13, '#33565f', 'center', 700);
  text(ctx, `Tier ${G.career.tier + 1}/6 ${tier().name} · ${G.career.points} season pts`,
    1084, 318, 14.5, TEAL_DARK, 'center', 800);

  panel(ctx, 902, 346, 364, 220, '#eaf7fc');
  text(ctx, G.phase === 'aim' ? 'YOUR DELIVERY' : 'DELIVERY', 924, 368, 18, TEAL_DARK);
  meter(ctx, 924, 392, 320, 'POWER  (W/S)', G.aim.power, ORANGE, `${Math.round(G.aim.power * 100)}%`);
  meter(ctx, 924, 430, 320, 'CURL  (Q/E)', (G.aim.curl + 1) / 2, TEAL, G.aim.curl.toFixed(2));
  meter(ctx, 924, 468, 320, 'AIM  (A/D or mouse)', (G.aim.angle + 0.22) / 0.44,
    ORANGE_HOT, `${(G.aim.angle * 57.3).toFixed(1)}°`);
  // Sweep stamina meter plus heat readout: the over-sweep warning lives here.
  meter(ctx, 924, 506, 320, 'SWEEP STAMINA', G.sweep.stamina, '#0b8a6e',
    `${Math.round(G.sweep.stamina * 100)}%`);
  const heatFrac = Math.min(1, G.sweep.heat);
  text(ctx, G.sweep.heat >= 0.85 ? 'BRUSH OVERHEATING — PUDDLE RISK!'
    : `Brush heat ${Math.round(heatFrac * 100)}% · power ${Math.round(sweepPower() * 100)}%`,
  1084, 548, 14, G.sweep.heat >= 0.85 ? ORANGE_HOT : '#33565f', 'center', 800);

  panel(ctx, 902, 576, 364, 130, TEAL_DARK);
  text(ctx, 'HOW TO PLAY', 924, 598, 16, GOLD);
  const lines = [
    'SPACE / click: deliver · hold SHIFT: SWEEP',
    'Sweep fresh = farther + straighter.',
    'Sweep too long = puddle grabs your stone!',
    'L ladder · H help · M mute · P pause',
  ];
  lines.forEach((line, i) => text(ctx, line, 924, 624 + i * 21, 14.5, PAPER, 'left', 700));
}

function drawMessage(ctx) {
  if (!G.message) return;
  ctx.save();
  rr(ctx, 300, 668, 680, 40, 20);
  ctx.fillStyle = 'rgba(7,59,76,.94)'; ctx.fill();
  ctx.strokeStyle = ORANGE; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.font = '800 16.5px Arial, sans-serif';
  const msg = G.message.length > 84 ? `${G.message.slice(0, 83)}…` : G.message;
  text(ctx, msg, 640, 689, 16.5, '#ffffff', 'center', 800);
  ctx.restore();
  if (G.unlockToast) {
    rr(ctx, 440, 624, 400, 34, 17);
    ctx.fillStyle = GOLD; ctx.fill();
    text(ctx, G.unlockToast, 640, 642, 16, TEAL_DARK, 'center', 900);
  }
}

// --- Overlays: settlement, ladder/collection, help, pause ------------------

function drawSettlement(ctx) {
  if (G.phase !== 'endScore' && G.phase !== 'matchEnd') return;
  ctx.fillStyle = 'rgba(7,59,76,.28)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 330, 196, 620, 336, '#ffffff');
  const won = G.score.you > G.score.rival;
  const tied = G.score.you === G.score.rival;
  const title = G.phase === 'matchEnd'
    ? (won ? 'MATCH WON!' : tied ? 'MATCH TIED' : 'MATCH LOST')
    : `END ${G.end} SCORED`;
  text(ctx, title, 640, 242, 42, TEAL_DARK, 'center', 900);
  if (G.phase === 'matchEnd' && won) {
    // Trophy: cup, handles, stem, base — drawn, gold.
    ctx.save(); ctx.translate(640, 300);
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.moveTo(-34, -26); ctx.lineTo(34, -26);
    ctx.quadraticCurveTo(30, 14, 0, 18); ctx.quadraticCurveTo(-30, 14, -34, -26); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(-40, -12, 14, 1.2, 4.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(40, -12, 14, -1.3, 1.9); ctx.stroke();
    ctx.fillRect(-6, 18, 12, 16); ctx.fillRect(-24, 34, 48, 9);
    ctx.restore();
  }
  wrapText(ctx, G.message, 390, G.phase === 'matchEnd' && won ? 366 : 300, 500, 18, INK, 24);
  text(ctx, `YOU ${G.score.you}  —  ${G.score.rival} ${rival().name.split(' ')[0].toUpperCase()}`,
    640, 416, 36, ORANGE_HOT, 'center', 900);
  if (G.phase === 'matchEnd' && G.matchResult) {
    const mr = G.matchResult;
    const line = mr.tierUp
      ? `PROMOTED to ${tier().name}! +${mr.points} season points.`
      : mr.promoted
        ? `Advanced to sheet ${G.career.sheetInTier + 1}/8 of ${tier().name}. +${mr.points} pts.`
        : `+${mr.points} season points · career ${G.career.wins}W-${G.career.losses}L.`;
    text(ctx, line, 640, 452, 18, TEAL, 'center', 800);
  } else {
    text(ctx, `End ${G.end}/${ENDS_PER_MATCH} · Hammer next: ${G.hammer === 'you' ? 'YOU' : 'RIVAL'}`,
      640, 452, 18, INK, 'center', 700);
  }
  text(ctx, G.phase === 'matchEnd'
    ? 'ENTER: next river, next rival'
    : 'ENTER: next end — sheet refreezes, weather turns',
  640, 492, 19, TEAL, 'center');
}

function drawLadder(ctx) {
  if (G.phase !== 'ladder') return;
  ctx.fillStyle = 'rgba(7,59,76,.45)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 150, 128, 980, 560, '#ffffff');
  text(ctx, 'THE 576-END CHAMPIONSHIP', 640, 164, 36, TEAL_DARK, 'center', 900);
  text(ctx, `Career ${G.career.wins}W-${G.career.losses}L · ${G.career.points} season points · `
    + `${G.career.skinsUnlocked.length}/96 skins · ${G.career.achievementsUnlocked.length}/72 achievements`
    + (G.career.champion ? ' · AURORA CHAMPION' : ''),
  640, 198, 17, INK, 'center', 700);

  // Six tiers, eight sheets each: filled = conquered, ring = you are here.
  G.content.tiers.forEach((t, ti) => {
    const y = 238 + ti * 44;
    const here = ti === G.career.tier;
    text(ctx, `${ti + 1}. ${t.name}`, 196, y, 19, here ? ORANGE_HOT : TEAL_DARK, 'left', 900);
    for (let sIdx = 0; sIdx < 8; sIdx++) {
      const x = 470 + sIdx * 52;
      const done = ti < G.career.tier
        || (ti === G.career.tier && sIdx < G.career.sheetInTier);
      const current = here && sIdx === G.career.sheetInTier;
      ctx.beginPath(); ctx.arc(x, y, 19, 0, 7);
      ctx.fillStyle = done ? TEAL : current ? GOLD : '#dcebf2';
      ctx.fill();
      ctx.strokeStyle = current ? ORANGE_HOT : 'rgba(10,46,58,.4)';
      ctx.lineWidth = current ? 4 : 2; ctx.stroke();
      text(ctx, String(sIdx + 1), x, y + 1, 15, done ? '#ffffff' : INK, 'center', 900);
    }
    text(ctx, G.content.sheets[ti * 8 + (here ? G.career.sheetInTier : 0)].name,
      920, y, 14.5, '#33565f', 'left', 700);
  });

  // Collection strip: all 96 skins as coloured pips, locked ones grey.
  text(ctx, 'STONE SKINS', 196, 522, 16, TEAL);
  G.content.skins.forEach((skin, i) => {
    const x = 196 + (i % 48) * 18.4;
    const y = 548 + Math.floor(i / 48) * 26;
    ctx.beginPath(); ctx.arc(x, y, 7.5, 0, 7);
    ctx.fillStyle = G.career.skinsUnlocked.includes(i) ? skin.color : '#c4d6de';
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,46,58,.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  });
  const r = rival();
  text(ctx, `Next rival: ${r.name} — ${r.style}, skill ${r.skill}, rating ${r.rating}. `
    + `Forecast: ${G.weather ? G.weather.name : ''}.`,
  640, 622, 16.5, INK, 'center', 700);
  text(ctx, 'L or ENTER: back to the ice', 640, 654, 17, TEAL, 'center');
}

function drawHelp(ctx) {
  if (!G.help) return;
  ctx.fillStyle = 'rgba(7,59,76,.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 120, 700, 500, '#ffffff');
  text(ctx, 'HOW THE RIVER WORKS', 640, 158, 34, TEAL_DARK, 'center', 900);
  const lines = [
    'Aim: mouse or A/D · Power: W/S · Curl: Q/E',
    'SPACE or click delivers. Aim dots turn orange',
    'where a melt channel will drag your stone.',
    '',
    'Hold SHIFT (or mouse) to SWEEP a sliding stone:',
    'fresh brush = farther, straighter, fights current.',
    'Sweep too long and the ice puddles — the puddle',
    'grabs your stone. Watch stamina and brush heat.',
    '',
    'Weather is real: thaw drags harder, snowfall',
    'kills stones early, crosswind drifts sideways,',
    'fog cuts the aim guide, deep freeze runs fast.',
    '',
    'Rules: hammer to the team that did not score;',
    'short of the hog line = removed; early guards',
    'in the free-guard zone are protected.',
    '',
    'Win matches to climb 6 tiers x 8 rivers.',
    'L ladder · R restart match · M mute · P pause · H close',
  ];
  lines.forEach((line, i) => {
    if (line) text(ctx, line, 640, 202 + i * 23.5, 17.5, INK, 'center', 700);
  });
}

function drawPause(ctx) {
  if (!G.paused) return;
  ctx.fillStyle = 'rgba(7,59,76,.45)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 440, 290, 400, 150, '#ffffff');
  text(ctx, 'PAUSED', 640, 345, 42, TEAL_DARK, 'center', 900);
  text(ctx, 'P to resume · the river waits', 640, 396, 18, INK, 'center', 700);
}

function drawSnow(ctx) {
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  for (const f of G.snow) {
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill();
  }
  if (G.weather && G.weather.kind === 'fog') {
    const grad = ctx.createLinearGradient(0, 130, 0, 720);
    grad.addColorStop(0, 'rgba(235,245,248,.42)');
    grad.addColorStop(1, 'rgba(235,245,248,.10)');
    ctx.fillStyle = grad; ctx.fillRect(0, 130, W, 590);
  }
}

// Cover-only foreground: one oversized anchor stone surfing a melt channel
// toward the house, brush working beside it, spray flying. Diameter ~410px
// is a third of the frame width — the thumbnail hook.
function drawCoverAnchor(ctx) {
  if (G.shotMode !== 'cover') return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(120, 720);
  ctx.quadraticCurveTo(360, 520, 640, 380);
  ctx.lineTo(790, 470);
  ctx.quadraticCurveTo(540, 640, 360, 720);
  ctx.closePath();
  const g = ctx.createLinearGradient(120, 720, 790, 380);
  g.addColorStop(0, 'rgba(8,130,190,.94)');
  g.addColorStop(1, 'rgba(20,190,220,.94)');
  ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  // Flow chevrons racing along the band toward the house: orange-red on
  // cyan so they read at thumbnail size.
  ctx.strokeStyle = ORANGE_HOT; ctx.lineCap = 'round';
  for (const [x, y, a, s] of [[300, 652, -0.72, 2.2], [450, 548, -0.72, 2.6], [590, 452, -0.72, 2.2]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-6, -11); ctx.lineTo(9, 0); ctx.lineTo(-6, 11); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-19, -11); ctx.lineTo(-4, 0); ctx.lineTo(-19, 11); ctx.stroke();
    ctx.restore();
  }
  // Brush trail streaks behind the anchor.
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(150 + i * 30, 714 - i * 9);
    ctx.quadraticCurveTo(290 + i * 26, 606 - i * 11, 420 + i * 16, 520 - i * 13);
    ctx.strokeStyle = i % 2 ? 'rgba(255,196,64,.92)' : 'rgba(255,255,255,.88)';
    ctx.lineWidth = 14 - i; ctx.lineCap = 'round'; ctx.stroke();
  }
  // Anchor sits low-centre so the left HUD panels stay readable; it still
  // spans ~380px (30% of frame width) surfing the channel band.
  drawStone(ctx, { id: 555, team: 'you', x: 492, y: 618, angle: 0.7 }, 8.3, TEAL);
  drawBrush(ctx, 742, 512, true, 1.35);
  const rand = rng(99);
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  for (let i = 0; i < 80; i++) {
    const a = rand() * 7, d = 190 + rand() * 150;
    ctx.beginPath();
    ctx.arc(492 + Math.cos(a) * d, 618 + Math.sin(a) * d * 0.7, 2 + rand() * 5, 0, 7);
    ctx.fill();
  }
}

export function draw(ctx) {
  drawSky(ctx);
  drawFloodlights(ctx);
  drawSlogan(ctx);
  drawCrowd(ctx);
  drawSheet(ctx);
  drawAimGuide(ctx);
  drawTrailsAndBrush(ctx);
  for (const s of G.stones) if (!s.out) drawStone(ctx, s);
  drawLeftPanel(ctx);
  drawRightPanel(ctx);
  drawCoverAnchor(ctx);
  drawSnow(ctx);
  drawSettlement(ctx);
  drawLadder(ctx);
  drawHelp(ctx);
  drawPause(ctx);
  drawMessage(ctx);
}
