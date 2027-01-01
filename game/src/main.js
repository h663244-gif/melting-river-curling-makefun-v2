// Boot, input and the render loop.
//
// Controls: mouse or A/D aims, W/S sets power, Q/E sets curl, SPACE or a
// click delivers, holding SHIFT (or the mouse) sweeps the sliding stone,
// ENTER advances after an end, L opens the ladder/collection, R restarts
// the match, H toggles help, M mutes the synthesized audio, P pauses.
// Everything runs offline from static files; there are no network calls
// anywhere in game/.

import {
  G, startCareerMatch, startMatch, deliverPlayer, advanceAfterEnd,
  update, toggleLadder,
} from './game.js';
import { draw, W, H } from './render.js';
import { applyShot } from './shots.js';
import { SHEET, channelDragDemo } from './physics.js';
import { unlockAudio, toggleMute, blip } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20270101);
G.seed = seed;
if (params.get('shot')) {
  applyShot(params.get('shot'), seed);
} else {
  startCareerMatch();
}

// Scale the fixed 1280x720 stage to fit the window, keeping aspect.
function fit() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', fit);
fit();

const keys = new Set();
let mouseDown = false;

function primaryAction() {
  unlockAudio();
  if (G.help) { G.help = false; return; }
  if (G.phase === 'aim') deliverPlayer();
  else if (G.phase === 'endScore' || G.phase === 'matchEnd' || G.phase === 'ladder') {
    advanceAfterEnd();
  }
}

addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  keys.add(key);
  unlockAudio();
  if (e.key === ' ') {
    e.preventDefault();
    primaryAction();
  } else if (e.key === 'Enter') {
    if (G.phase === 'endScore' || G.phase === 'matchEnd' || G.phase === 'ladder') {
      advanceAfterEnd();
    }
  } else if (key === 'l' && !G.shotMode) {
    toggleLadder();
  } else if (key === 'r' && !G.shotMode) {
    startMatch(G.sheetIndex, G.rivalIndex);
    G.message = 'Match restarted. The river does not care.';
  } else if (key === 'h') {
    G.help = !G.help;
  } else if (key === 'm') {
    const muted = toggleMute();
    G.message = muted ? 'Sound muted (M to unmute).' : 'Sound on.';
    if (!muted) blip(true);
  } else if (key === 'p' && !G.shotMode) {
    G.paused = !G.paused;
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height),
  };
}

canvas.addEventListener('mousemove', (e) => {
  if (G.phase !== 'aim' || G.paused) return;
  const p = canvasPos(e);
  const angle = Math.atan2(p.x - SHEET.houseX,
    SHEET.hackY - Math.min(p.y, SHEET.hackY - 60));
  G.aim.angle = Math.max(-0.22, Math.min(0.22, angle));
});
canvas.addEventListener('mousedown', () => {
  mouseDown = true;
  // A click delivers; holding the mouse down then sweeps the same stone.
  if (G.phase === 'aim') primaryAction();
  else if (G.phase === 'endScore' || G.phase === 'matchEnd') primaryAction();
});
addEventListener('mouseup', () => { mouseDown = false; });

function pollKeys(dt) {
  if (G.phase === 'aim' && !G.paused) {
    if (keys.has('a') || keys.has('arrowleft')) {
      G.aim.angle = Math.max(-0.22, G.aim.angle - 0.14 * dt);
    }
    if (keys.has('d') || keys.has('arrowright')) {
      G.aim.angle = Math.min(0.22, G.aim.angle + 0.14 * dt);
    }
    if (keys.has('w') || keys.has('arrowup')) {
      G.aim.power = Math.min(1, G.aim.power + 0.45 * dt);
    }
    if (keys.has('s') || keys.has('arrowdown')) {
      G.aim.power = Math.max(0.1, G.aim.power - 0.45 * dt);
    }
    if (keys.has('q')) G.aim.curl = Math.max(-1, G.aim.curl - 1.4 * dt);
    if (keys.has('e')) G.aim.curl = Math.min(1, G.aim.curl + 1.4 * dt);
  }
  G.sweeping = G.phase === 'sliding' && (keys.has('shift') || mouseDown);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.shotMode) {
    pollKeys(dt);
    // Sub-step physics for stable collisions at any refresh rate.
    const steps = 3;
    for (let i = 0; i < steps; i++) update(dt / steps);
  }
  draw(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for the scripted playtest and screenshot tooling: the real game
// state and rules, plus the channel-drag physics sanity check.
window.__game = {
  G, startMatch, startCareerMatch, deliverPlayer, advanceAfterEnd,
  update, applyShot, toggleLadder, channelDragDemo,
};
window.__ready = true;
