# The River Under the Ice FIGHTS BACK — 576 Ends, 192 Rivals, 48 Frozen Rivers Drag Your Stone Sideways!

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/h663244-gif/melting-river-curling-makefun-v2/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/h663244-gif/melting-river-curling-makefun-v2/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling game played on a frozen river that is still flowing
under the ice. Every sheet is cut by melt channels whose current drags your
stone sideways while it slides — deeper in the band, harder the drag. The
sheet refreezes with new channels every end, the weather rewrites the
physics, and the river fights back harder the higher you climb.

## The mechanic

- **Melt channels drag stones sideways.** Three (four in the top tiers)
  wavy channels cross the sheet, each with its own flow direction, width
  and cut depth. Drag scales with the depth gradient inside the band, the
  sheet's melt strength and the weather. Animated chevrons show direction
  and strength; aim-guide dots turn orange where the river takes over.
- **Sweeping is a strategy with a price.** A fresh brush melts a water film:
  less friction, straighter line, weaker channel grip. But stamina drains
  and brush heat climbs — sweep one stone too long and you melt a standing
  puddle that grabs your own stone and kills its run.
- **Weather is real physics, forecast in the HUD.** 24 states: thaw
  strengthens channel drag, snowfall raises friction so stones die early,
  crosswind adds constant lateral drift, fog shortens the aim guide, a deep
  freeze makes the whole sheet fast, storms do everything at once.
- **Real curling rules.** 4 stones per team per end, 12 ends per match,
  hammer passes to the team that did not score, blank ends keep the hammer,
  a stone short of the far hog line is removed, and guards in the
  free-guard zone are protected early in the end — knock one out and it is
  restored while your stone is removed. Spin decays so curl bites late;
  stones polish wear tracks that later stones run faster along; freezes and
  raises are detected from collisions and celebrated.

## Counted content (generated, asserted at boot and in `main.ts`)

- **48 frozen-river sheets** in **6 tournament tiers** of 8: Pond League,
  Creek Circuit, River Tour, Rapids Masters, Glacier Elite, Aurora Crown.
  Higher tiers cut deeper channels, run faster ice and fill bigger stands.
- **576 championship ends** — every sheet hosts a 12-end match (48 × 12),
  each end a real record with its defending rival and forecast weather.
- **192 rival skips** with names, home sheets, skills and season ratings,
  playing **8 named AI styles**: The Surgeon, The Brawler, The Guard-Wall,
  The River-Reader, The Gambler, The Metronome, The Freezer, The Comeback.
  Each style weights draw / guard / takeout / freeze / raise differently,
  reads the river with different accuracy, and reacts to score, end and
  hammer pressure.
- **96 stone skins** unlocked by career wins and **72 achievements** checked
  against lifetime stats (button stones, channel rides, hammer scores,
  guards, freezes, raises), shown in the ladder/collection view.
- **24 weather states**, each with friction / flow / wind / fog multipliers
  the physics reads every step.

## Systems

- **Tournament career:** win a match to advance along the tier, win the
  eighth sheet to be promoted; season points, wins/losses, unlocked skins
  and achievements and lifetime stats persist in `localStorage`.
- **Rival card:** next opponent's style, skill, rating, motto and home
  sheet, plus a three-end weather forecast, before you deliver.
- **Scene:** aurora sky that brightens per tier, pine-forest silhouette,
  floodlight cones, crowd stands with flags, falling snow whose density
  follows the weather, cracked pebbled ice, wear tracks, glowing house
  rings, stone reflections and shadows — teal ice against orange/red.
- **Sound:** synthesized WebAudio only — delivery rumble, granite clacks,
  brush hiss that turns wet as the brush overheats, puddle thud, crowd
  cheers scaled by the score. `M` mutes.

## How to play

- Aim with the mouse or `A`/`D`, power with `W`/`S`, curl with `Q`/`E`.
- `SPACE` or click delivers. Hold `SHIFT` or the mouse to sweep.
- `ENTER` advances after an end or match. `L` ladder/collection,
  `R` restart match, `H` help, `M` mute, `P` pause.
- Closest stone to the button scores; only stones in the house count.
  Read the forecast, aim up-current, and do not over-sweep.

## How to run

Static files, no build step, no network requests. Serve `game/` with any
static server, or:

```sh
node serve.ts        # game/ on http://localhost:8080
```

Hand-in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout, one job per file: `game/src/data.js` (content generation and
count assertions), `physics.js` (stone physics, channels, weather, rules
helpers), `ai.js` (eight-style shot planner), `game.js` (match flow,
tournament career, sweep model), `render.js` (aurora rink and HUD),
`audio.js` (synthesized sound), `shots.js` (screenshot poses),
`main.js` (boot and input).
