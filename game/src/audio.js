// Synthesized WebAudio sound: no audio files, no network, just oscillators
// and filtered noise shaped into a delivery rumble, stone clacks, brush
// hiss and a crowd that actually cheers when you score. M mutes; the first
// user gesture unlocks the context, as browsers require.

let ctx = null;
let master = null;
let muted = false;
let rumbleNodes = null;
let brushNodes = null;

export function audioMuted() { return muted; }

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

// Create (or resume) the context. Safe to call on every gesture; returns
// false where WebAudio is unavailable so callers never branch on it.
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  } catch {
    return false;
  }
}

// White-noise buffer, generated once and reused by every noise voice.
let noiseBuffer = null;
function noise() {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  return src;
}

function envelope(gainNode, t0, attack, peak, decay) {
  gainNode.gain.setValueAtTime(0.0001, t0);
  gainNode.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
}

// Stone leaving the hack: a low granite rumble that fades as it runs.
// startRumble/stopRumble bracket the slide; setRumbleSpeed tracks pace.
export function startRumble() {
  if (!ctx || muted || rumbleNodes) return;
  const src = noise();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 240;
  const gain = ctx.createGain(); gain.gain.value = 0.16;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start();
  rumbleNodes = { src, filter, gain };
}

export function setRumbleSpeed(speed) {
  if (!rumbleNodes || !ctx) return;
  const f = 140 + Math.min(420, speed * 0.9);
  rumbleNodes.filter.frequency.setTargetAtTime(f, ctx.currentTime, 0.08);
  rumbleNodes.gain.gain.setTargetAtTime(
    Math.min(0.2, 0.04 + speed * 0.00045), ctx.currentTime, 0.08);
}

export function stopRumble() {
  if (!rumbleNodes || !ctx) return;
  const { src, gain } = rumbleNodes;
  gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
  setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } }, 220);
  rumbleNodes = null;
}

// Brush on ice: band-passed hiss, brighter the harder you sweep. The heat
// warning is audible — as the brush overheats the hiss turns to a wet slap.
export function setBrush(on, heat = 0) {
  if (!ctx || muted) return;
  if (on && !brushNodes) {
    const src = noise();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 2600; filter.Q.value = 0.7;
    const gain = ctx.createGain(); gain.gain.value = 0.0;
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start();
    brushNodes = { src, filter, gain };
  }
  if (brushNodes) {
    const t = ctx.currentTime;
    brushNodes.gain.gain.setTargetAtTime(on ? 0.10 + heat * 0.05 : 0.0001, t, 0.05);
    brushNodes.filter.frequency.setTargetAtTime(2600 - heat * 1500, t, 0.1);
    if (!on) {
      const { src } = brushNodes;
      setTimeout(() => { try { src.stop(); } catch { /* done */ } }, 240);
      brushNodes = null;
    }
  }
}

// Granite on granite: a short bright clack, pitch rising with impact power.
export function clack(power) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = 620 + Math.min(900, power * 2.4);
  const gain = ctx.createGain();
  envelope(gain, t, 0.004, Math.min(0.5, 0.12 + power * 0.0016), 0.11);
  osc.connect(gain); gain.connect(master);
  osc.start(t); osc.stop(t + 0.16);
  const src = noise();
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass'; filter.frequency.value = 3200;
  const ng = ctx.createGain();
  envelope(ng, t, 0.002, Math.min(0.22, power * 0.0007), 0.05);
  src.connect(filter); filter.connect(ng); ng.connect(master);
  src.start(t); src.stop(t + 0.08);
}

// A soft thud when a stone dies in a sweep puddle — the sound of regret.
export function puddleThud() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.exponentialRampToValueAtTime(62, t + 0.22);
  const gain = ctx.createGain();
  envelope(gain, t, 0.01, 0.32, 0.26);
  osc.connect(gain); gain.connect(master);
  osc.start(t); osc.stop(t + 0.3);
}

// Crowd cheer: layered noise swell with a few whistling partials. Bigger
// scores, bigger roar; a match win gets the full stands.
export function cheer(big = false) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const src = noise();
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = 0.45;
  const gain = ctx.createGain();
  const dur = big ? 2.4 : 1.25;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(big ? 0.42 : 0.26, t + 0.22);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t); src.stop(t + dur + 0.1);
  for (let i = 0; i < (big ? 7 : 4); i++) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 1400 + Math.random() * 1600;
    const og = ctx.createGain();
    const start = t + 0.1 + Math.random() * 0.5;
    envelope(og, start, 0.05, 0.035, 0.5);
    osc.connect(og); og.connect(master);
    osc.start(start); osc.stop(start + 0.7);
  }
}

// A low two-note sting for losing an end to the river.
export function groan() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  for (const [freq, at] of [[196, 0], [147, 0.22]]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 620;
    const gain = ctx.createGain();
    envelope(gain, t + at, 0.03, 0.10, 0.34);
    osc.connect(filter); filter.connect(gain); gain.connect(master);
    osc.start(t + at); osc.stop(t + at + 0.42);
  }
}

// UI blip for deliveries, promotions and unlocks.
export function blip(up = true) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.setValueAtTime(up ? 660 : 440, t);
  osc.frequency.exponentialRampToValueAtTime(up ? 990 : 330, t + 0.09);
  const gain = ctx.createGain();
  envelope(gain, t, 0.008, 0.07, 0.12);
  osc.connect(gain); gain.connect(master);
  osc.start(t); osc.stop(t + 0.16);
}
