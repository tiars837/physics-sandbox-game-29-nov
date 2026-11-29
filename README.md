# TumbleYard — Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/tiars837/physics-sandbox-game-29-nov/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/tiars837/physics-sandbox-game-29-nov/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game for the [make.fun bounty best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300). Build towers, bridges, pyramids and cars from crates, balls, planks and wheels — then knock them down with a wrecking ball, flip gravity, and build again. A custom impulse-based rigid-body engine (circles, boxes, pin joints, ropes, mouse grab) written from scratch in vanilla JavaScript. No libraries, no network requests.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). Keyboard and mouse:

- Tools `1–8`: Grab, Box, Ball, Plank, Wheel, Pin, Rope, Erase
- Mouse wheel rotates the plank ghost before placing
- `Space` pause · `C` clear · `R` reset scene · `G` flip gravity
- Preset buttons build a tower, pyramid, bridge, car, domino row or wrecking ball
- The height ruler on the left scores your tallest structure in metres

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via
`buildDossier` from `vendor/makefun-game.ts`.
