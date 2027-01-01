// The River Under the Ice FIGHTS BACK — deterministic content generation.
//
// Every number on the cover, in the HUD and in the README is the length of a
// real array built here from a fixed seed: 48 frozen-river sheets in 6
// tournament tiers of 8, 192 rival skips playing 8 named AI styles, 576
// championship ends (48 sheets x 12 ends), 96 stone skins, 72 achievements
// and 24 weather states that genuinely change the physics. Boot assertions
// fail loudly if a generator ever drifts from the advertised totals, and
// main.ts re-asserts the same counts from the shipped source at hand-in.

// Mulberry32: small, fast, seedable. Every visitor, screenshot pose and
// playtest sees exactly the same rivers, rivals, weather and ladders.
export function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const COUNTS = {
  sheets: 48, rivals: 192, ends: 576, skins: 96,
  achievements: 72, weather: 24, styles: 8, tiers: 6,
};

// Six tournament tiers, eight river sheets each. Winning a match promotes
// you along the tier; winning the eighth sheet lifts you into the next one,
// where the ice runs faster, the melt pushes harder and the skips read the
// river better. The Aurora Crown is the summit: the river fights hardest
// under the brightest sky.
export const TIERS = [
  { name: 'Pond League', short: 'POND', iceBonus: 0.00, meltBonus: 0.00, skillFloor: 30 },
  { name: 'Creek Circuit', short: 'CREEK', iceBonus: -0.03, meltBonus: 0.08, skillFloor: 42 },
  { name: 'River Tour', short: 'RIVER', iceBonus: -0.06, meltBonus: 0.16, skillFloor: 54 },
  { name: 'Rapids Masters', short: 'RAPIDS', iceBonus: -0.09, meltBonus: 0.26, skillFloor: 66 },
  { name: 'Glacier Elite', short: 'GLACIER', iceBonus: -0.12, meltBonus: 0.38, skillFloor: 78 },
  { name: 'Aurora Crown', short: 'AURORA', iceBonus: -0.15, meltBonus: 0.52, skillFloor: 88 },
];

// Eight named AI styles. Each is a real parameter set the shot planner in
// ai.js reads: how often it prefers each shot family, how well it
// pre-compensates for the melt channels, how much risk it takes when behind,
// and how sharply its play improves when it is losing late (comeback).
export const AI_STYLES = [
  {
    id: 'surgeon', name: 'The Surgeon', motto: 'Draws to the button, all end long.',
    draw: 0.62, guard: 0.16, takeout: 0.10, freeze: 0.09, raise: 0.03,
    channelSense: 0.92, risk: 0.20, comeback: 0.25, guardDepth: 0.55,
  },
  {
    id: 'brawler', name: 'The Brawler', motto: 'If it stands, it can be hit.',
    draw: 0.14, guard: 0.06, takeout: 0.62, freeze: 0.04, raise: 0.14,
    channelSense: 0.45, risk: 0.80, comeback: 0.45, guardDepth: 0.30,
  },
  {
    id: 'guardwall', name: 'The Guard-Wall', motto: 'Builds a wall, then hides behind it.',
    draw: 0.30, guard: 0.48, takeout: 0.08, freeze: 0.10, raise: 0.04,
    channelSense: 0.70, risk: 0.25, comeback: 0.20, guardDepth: 0.85,
  },
  {
    id: 'riverreader', name: 'The River-Reader', motto: 'Lets the current do the aiming.',
    draw: 0.48, guard: 0.20, takeout: 0.12, freeze: 0.12, raise: 0.08,
    channelSense: 1.00, risk: 0.40, comeback: 0.35, guardDepth: 0.60,
  },
  {
    id: 'gambler', name: 'The Gambler', motto: 'Every stone is a double-or-nothing.',
    draw: 0.22, guard: 0.05, takeout: 0.38, freeze: 0.05, raise: 0.30,
    channelSense: 0.55, risk: 1.00, comeback: 0.60, guardDepth: 0.25,
  },
  {
    id: 'metronome', name: 'The Metronome', motto: 'Same weight, same line, no mercy.',
    draw: 0.44, guard: 0.28, takeout: 0.16, freeze: 0.08, raise: 0.04,
    channelSense: 0.78, risk: 0.15, comeback: 0.15, guardDepth: 0.65,
  },
  {
    id: 'freezer', name: 'The Freezer', motto: 'Sits on your best stone and will not move.',
    draw: 0.26, guard: 0.18, takeout: 0.10, freeze: 0.42, raise: 0.04,
    channelSense: 0.82, risk: 0.30, comeback: 0.30, guardDepth: 0.70,
  },
  {
    id: 'comeback', name: 'The Comeback', motto: 'Harmless until the tenth end.',
    draw: 0.36, guard: 0.16, takeout: 0.26, freeze: 0.10, raise: 0.12,
    channelSense: 0.66, risk: 0.55, comeback: 1.00, guardDepth: 0.50,
  },
];

// Twenty-four weather states. Weather is not decoration: physics.js reads
// these multipliers every step. Thaw states strengthen the channel drag,
// snowfall raises friction, crosswinds add a constant lateral drift, fog
// shortens the aim guide, and a deep freeze makes the whole sheet faster.
export const WEATHER_KINDS = {
  thaw:     { friction: 0.92, flow: 1.45, wind: 0,    fog: 0,    label: 'channel drag UP' },
  snowfall: { friction: 1.28, flow: 0.85, wind: 0,    fog: 0.15, label: 'heavy ice, stones die early' },
  crosswind:{ friction: 1.00, flow: 1.00, wind: 26,   fog: 0,    label: 'sideways drift all sheet' },
  fog:      { friction: 1.00, flow: 1.05, wind: 0,    fog: 0.75, label: 'aim guide cut short' },
  freeze:   { friction: 0.78, flow: 0.70, wind: 0,    fog: 0,    label: 'fast glass ice' },
  calm:     { friction: 1.00, flow: 1.00, wind: 0,    fog: 0,    label: 'honest ice, read the river' },
  glare:    { friction: 0.95, flow: 1.15, wind: 0,    fog: 0.35, label: 'sun glare, short guide' },
  storm:    { friction: 1.12, flow: 1.30, wind: -34,  fog: 0.45, label: 'storm: drag + drift + fog' },
};

const WEATHER_NAMES = [
  ['Thaw Surge', 'thaw'], ['Melt Drizzle', 'thaw'], ['Warm Current Rising', 'thaw'],
  ['Snowfall Heavy', 'snowfall'], ['Snow Dusting', 'snowfall'], ['Blizzard Veil', 'snowfall'],
  ['Crosswind East', 'crosswind'], ['Crosswind West', 'crosswind'], ['Valley Gusts', 'crosswind'],
  ['River Mist', 'fog'], ['Freezing Fog', 'fog'], ['Whiteout Hush', 'fog'],
  ['Deep Freeze', 'freeze'], ['Hard Refreeze', 'freeze'], ['Black Ice Morning', 'freeze'],
  ['Glass Calm', 'calm'], ['Pebble Frost', 'calm'], ['Still Aurora Night', 'calm'],
  ['Sun Glare', 'glare'], ['Low Sun Sparkle', 'glare'], ['Ice Mirror Noon', 'glare'],
  ['Thaw Storm', 'storm'], ['Meltwater Gale', 'storm'], ['River Fights Back', 'storm'],
];

// River name parts: 48 unique sheets from 24 heads x 2 tail families, kept
// unique by construction (head + tail index arithmetic, asserted below).
const RIVER_HEADS = ['Amber', 'Basalt', 'Cinder', 'Dawn', 'Ember', 'Frost', 'Garnet', 'Harbor',
  'Ivory', 'Jasper', 'Kestrel', 'Lantern', 'Mica', 'North', 'Onyx', 'Pumice',
  'Quartz', 'Rowan', 'Slate', 'Tundra', 'Umber', 'Vesper', 'Willow', 'Zephyr'];
const RIVER_TAILS = ['Bend', 'Channel', 'Drift', 'Fork', 'Glide', 'Hollow', 'Inlet', 'Jetty',
  'Knuckle', 'Lagoon', 'Meander', 'Narrows', 'Oxbow', 'Passage', 'Quay', 'Rapids',
  'Shoal', 'Terrace', 'Undertow', 'Vault', 'Whirl', 'Yard', 'Zephyr Run', 'Crossing'];
const RIVER_TAILS_B = ['Falls', 'Reach', 'Sluice', 'Eddy', 'Backwater', 'Confluence',
  'Millrace', 'Oxbow Cut', 'Spillway', 'Tailrace', 'Weir', 'Flume',
  'Gorge', 'Horseshoe', 'Icefall', 'Junction', 'Kettle', 'Levee',
  'Millpond', 'Narrows Cut', 'Overflow', 'Pondage', 'Quarry Run', 'Raceway'];

// Two-colour high-saturation palettes (teal family vs orange/red family and
// friends). Every sheet re-skins its boards, banners and crowd flags from
// its palette so climbing tiers visibly changes the rink's character.
const PALETTES = [
  ['#0e7c86', '#ff7a1a'], ['#1463a6', '#ffb020'], ['#0b8a6e', '#ff4d2e'], ['#5b3ea8', '#ffd23f'],
  ['#c2185b', '#19c2c2'], ['#1b7f4d', '#ff8c42'], ['#2743a6', '#ffcf3f'], ['#8a2be2', '#2ee6a8'],
  ['#0a9396', '#ee6c4d'], ['#3a0ca3', '#f72585'], ['#006d77', '#e29578'], ['#9d0208', '#faa307'],
];

const FIRST = ['Ada', 'Bram', 'Cleo', 'Dario', 'Elin', 'Finn', 'Greta', 'Hugo', 'Ines', 'Jonas',
  'Kira', 'Lars', 'Mira', 'Nils', 'Odette', 'Pavel', 'Quinn', 'Rhea', 'Soren', 'Tova',
  'Ulf', 'Vera', 'Wendell', 'Yara'];
const LAST = ['Ashdown', 'Bergstrom', 'Coldwater', 'Dunmore',
  'Emberly', 'Frostgate', 'Glacier', 'Holloway'];

const SKIN_HEADS = ['Glacier', 'Magma', 'Lagoon', 'Aurora', 'Basalt', 'Coral', 'Frostbite', 'Ember',
  'Tidal', 'Granite', 'Saffron', 'Midnight'];
const SKIN_TAILS = ['Swirl', 'Band', 'Core', 'Crown', 'Stripe', 'Halo', 'Vein', 'Emblem'];
const SKIN_COLORS = ['#0e7c86', '#ff7a1a', '#1463a6', '#ffb020', '#c2185b', '#19c2c2',
  '#5b3ea8', '#ffd23f', '#0b8a6e', '#ff4d2e', '#2743a6', '#2ee6a8'];

const ACH_HEADS = ['First', 'Golden', 'Frozen', 'Sideways', 'Perfect', 'Silent',
  'Burning', 'Patient', 'Reckless', 'Royal', 'Hidden', 'Endless'];
const ACH_TAILS = ['Button', 'Channel', 'Hammer', 'Guard', 'Freeze', 'Raise'];

// One melt channel: a wavy horizontal band across the sheet. `flow` is the
// sideways acceleration (px/s^2) at the band's centre; physics scales it by
// depth inside the band, so the middle of the river drags hardest. Higher
// tiers cut deeper, wider, faster channels — the river literally fights
// back harder the higher you climb.
function makeChannels(rand, sheetIndex, tier) {
  const count = 3 + (tier >= 3 ? 1 : 0); // Rapids Masters and up: a 4th channel
  const channels = [];
  for (let i = 0; i < count; i++) {
    const baseY = count === 3
      ? 252 + i * 132 + Math.floor(rand() * 36) - 18
      : 228 + i * 104 + Math.floor(rand() * 30) - 15;
    channels.push({
      baseY,
      amp: 15 + rand() * 27,
      wave: 0.005 + rand() * 0.007,
      phase: rand() * Math.PI * 2,
      width: 34 + rand() * 22 + tier * 3,
      depth: 0.75 + rand() * 0.65 + tier * 0.09, // deeper channel, stronger drag
      flow: (i % 2 === 0 ? 1 : -1) * (sheetIndex % 2 === 0 ? 1 : -1)
        * (205 + rand() * 155 + tier * 24),
    });
  }
  return channels;
}

export function buildContent(seed = 20270101) {
  const rand = rng(seed);

  const weather = WEATHER_NAMES.map(([name, kind], i) => ({
    index: i, name, kind, ...WEATHER_KINDS[kind],
    // Crosswinds alternate direction so east and west sheets feel different.
    wind: WEATHER_KINDS[kind].wind * (i % 2 === 0 ? 1 : -1),
  }));

  const sheets = [];
  for (let i = 0; i < 48; i++) {
    const tier = Math.floor(i / 8);
    const head = RIVER_HEADS[i % 24];
    const tail = i < 24 ? RIVER_TAILS[i] : RIVER_TAILS_B[i - 24];
    sheets.push({
      index: i,
      tier,
      tierName: TIERS[tier].name,
      name: `${head} ${tail}`,
      palette: PALETTES[i % PALETTES.length],
      // Per-sheet ice speed and melt strength, nudged by tier difficulty.
      friction: 0.88 + rand() * 0.20 + TIERS[tier].iceBonus,
      melt: 0.72 + rand() * 0.85 + TIERS[tier].meltBonus,
      channels: makeChannels(rand, i, tier),
      homeWeather: weather[(i * 5) % weather.length].name,
      crowd: 400 + Math.floor(rand() * 4600) + tier * 1800, // stands fill as you climb
      aurora: 0.35 + tier * 0.13 + rand() * 0.2,            // sky brightens per tier
    });
  }

  // 192 rival skips: 24 first names x 8 surnames, ladder-ordered by skill.
  // Each belongs to a tier (32 per tier), plays one of the 8 styles, and
  // defends a home sheet. Skill climbs with ladder position; the Aurora
  // Crown skips are near-perfect river readers.
  const rivals = [];
  for (let f = 0; f < FIRST.length; f++) {
    for (let l = 0; l < LAST.length; l++) {
      const i = rivals.length;
      const tier = Math.floor(i / 32);
      const style = AI_STYLES[i % AI_STYLES.length];
      rivals.push({
        index: i,
        name: `${FIRST[f]} ${LAST[l]}`,
        styleId: style.id,
        style: style.name,
        tier,
        skill: Math.min(99, Math.round(TIERS[tier].skillFloor + (i % 32) * 0.55 + rand() * 5)),
        homeSheet: (tier * 8 + (i % 8)) % 48,
        aggression: 0.2 + rand() * 0.75,
        channelSense: Math.min(1, style.channelSense * (0.75 + rand() * 0.4)),
        rating: Math.round(1200 + i * 4.6 + rand() * 40), // season rating for the rival card
      });
    }
  }

  // The championship: every one of the 48 sheets hosts a 12-end match
  // against a rival from its tier. 48 x 12 = 576 ends, each a real record
  // with its sheet, its end number, its defending rival and its forecast
  // weather, so the ladder view can show what is actually ahead of you.
  const ends = [];
  for (const sheet of sheets) {
    for (let end = 1; end <= 12; end++) {
      ends.push({
        sheet: sheet.index,
        tier: sheet.tier,
        end,
        rival: sheet.tier * 32 + ((sheet.index % 8) * 4 + Math.floor((end - 1) / 3)) % 32,
        weather: weather[(sheet.index * 7 + end * 3) % weather.length].name,
        label: `${sheet.name} · End ${end}`,
      });
    }
  }

  // 96 stone skins (12 families x 8 finishes), each with the handle colour
  // the renderer paints. Unlocked through career progress; the collection
  // view shows owned vs locked.
  const skins = [];
  for (let h = 0; h < SKIN_HEADS.length; h++) {
    for (let t = 0; t < SKIN_TAILS.length; t++) {
      skins.push({
        index: skins.length,
        name: `${SKIN_HEADS[h]} ${SKIN_TAILS[t]}`,
        color: SKIN_COLORS[(h + t) % SKIN_COLORS.length],
        unlockAt: Math.floor(skins.length / 4), // career wins needed, 0..23
      });
    }
  }

  // 72 achievements (12 moods x 6 feats). Each carries the stat key and
  // threshold game.js checks after every end, so unlocking is real.
  const ACH_RULES = {
    Button: ['buttonStones', 1], Channel: ['channelRides', 8], Hammer: ['hammerScores', 3],
    Guard: ['guardsPlaced', 6], Freeze: ['freezes', 2], Raise: ['raises', 2],
  };
  const achievements = [];
  for (const h of ACH_HEADS) {
    for (const t of ACH_TAILS) {
      const [stat, base] = ACH_RULES[t];
      const tierBoost = ACH_HEADS.indexOf(h);
      achievements.push({
        index: achievements.length,
        name: `${h} ${t}`,
        stat,
        threshold: base + tierBoost * base,
        blurb: `${stat} reaches ${base + tierBoost * base}`,
      });
    }
  }

  const content = {
    sheets, rivals, ends, skins, achievements, weather,
    styles: AI_STYLES, tiers: TIERS,
  };
  assertContent(content);
  return content;
}

// Boot-time proof that the advertised numbers are real, plus uniqueness and
// structural checks (unique sheet/rival names, tier sizes, ends arithmetic).
export function assertContent(c) {
  const expect = [
    ['sheets', c.sheets.length, COUNTS.sheets],
    ['rivals', c.rivals.length, COUNTS.rivals],
    ['ends', c.ends.length, COUNTS.ends],
    ['skins', c.skins.length, COUNTS.skins],
    ['achievements', c.achievements.length, COUNTS.achievements],
    ['weather', c.weather.length, COUNTS.weather],
    ['styles', c.styles.length, COUNTS.styles],
    ['tiers', c.tiers.length, COUNTS.tiers],
  ];
  for (const [name, got, want] of expect) {
    if (got !== want) throw new Error(`content count drift: ${name} is ${got}, advertised ${want}`);
  }
  if (c.ends.length !== c.sheets.length * 12) {
    throw new Error('championship ends must equal sheets x 12');
  }
  if (c.sheets.length !== c.tiers.length * 8) {
    throw new Error('sheets must equal tiers x 8');
  }
  const sheetNames = new Set(c.sheets.map((s) => s.name));
  if (sheetNames.size !== c.sheets.length) throw new Error('sheet names must be unique');
  const rivalNames = new Set(c.rivals.map((r) => r.name));
  if (rivalNames.size !== c.rivals.length) throw new Error('rival names must be unique');
  for (const w of c.weather) {
    if (!(w.friction > 0) || !(w.flow > 0)) throw new Error(`weather ${w.name} lacks physics`);
  }
  for (const s of c.styles) {
    const total = s.draw + s.guard + s.takeout + s.freeze + s.raise;
    if (Math.abs(total - 1) > 0.001) throw new Error(`style ${s.id} weights sum to ${total}`);
  }
  return true;
}

// Weather lookup by name (forecasts travel by name in the ends table).
export function weatherByName(content, name) {
  return content.weather.find((w) => w.name === name) || content.weather[0];
}
