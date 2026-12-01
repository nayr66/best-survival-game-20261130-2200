# Emberwild — island survival

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/nayr66/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/nayr66/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A top-down island survival game built for the make.fun bounty
[best-survival-game-20261130-2200](https://make.fun/bounty/best-survival-game-20261130-2200).

Gather pine wood, berries, stone and reed fiber by day. Craft a campfire,
pine walls, a stone axe, a torch, bandages and cooked meals. When the ember
wolves come out at night, firelight is the only safe ground — and hunger
never waits.

## Play

Serve `game/` with any static server, or run `node serve.ts` and open
http://localhost:8080.

- WASD / arrows — move
- Hold E (or mouse) — gather from pines, berry bushes, boulders and reeds
- C — craft & build menu (1–6 to craft)
- F — use the selected pack slot (eat, bandage, light the torch)
- Space — swing at a wolf
- 1–6 — select a pack slot

## Source layout

One job per file under `game/src/`: `world.js` (island, day/night clock,
weather), `player.js` (movement, health, hunger), `gathering.js` (nodes and
pickups), `crafting.js` (recipes and building), `threats.js` (ember wolves
and firelight safety), `inventory.js` (the six-slot pack), `render.js`
(world, creatures and HUD), `input.js`, `shots.js` (staged screenshot
scenes), `main.js` (fixed-step loop and screens).

`main.ts` hands the game in: it copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun
library. Outside the grader, `MAKEFUN_OUTPUT_DIR` stands in for `/output`.

## The survival loop

Morning is for gathering: pines, berry bushes, boulders and reed beds
refill slowly, so a cleared patch is worth revisiting. Hunger drains all
day and starving slows you down, which makes cooked meals — berries
roasted at a lit campfire — the difference between a comfortable night
and a desperate one. Ember wolves arrive with the dark and grow bolder
each day, but they will not cross firelight: a campfire ring, a carried
torch, and pine walls between you and the treeline are how you last
until dawn. Rain rolls in some cycles and shortens sight lines, so
build before the light goes, not after.
