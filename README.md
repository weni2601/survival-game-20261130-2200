# Emberwood — Survive the Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/weni2601/survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/weni2601/survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete, original survival game that plays offline in a desktop browser from its own files. No network requests, no libraries: plain ES modules and canvas 2D.

## The game

You are Ash, a forager lost in Emberwood. Gather wood, stone and berries by day, build a campfire before dark, and keep the wolves back until dawn. Hunger drains as you work; eat berries raw, or roast them at the fire for a real meal. Each dawn you survive, the night grows a little longer and the pack a little bolder.

- **World:** a 1760×1000 woodland with pines, oaks, rocks, berry bushes, a pond, deer that graze and flee, drifting clouds, rain, fireflies and a sun/moon arc.
- **Day & night:** a 200-second cycle — dawn, day, dusk, night. At night the world goes dark except for your campfire's glow and your torch; wolves circle the light.
- **Gather & craft:** hold E to chop trees, mine stone and pick berries. Craft a campfire (5 wood + 3 stone), a torch (2 wood) and roast berries (3 berries, at a fire). A wolf will not cross a campfire's light.
- **Threat:** wolves stalk you from the treeline by day and hunt by night. Swing the hatchet with Space or a mouse click; two hits drive one off.
- **Goal:** survive as many nights as you can. Your best run is kept in the browser.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| E (hold) | Gather / chop / mine |
| Space / click | Swing the hatchet (aims at the mouse) |
| 1 | Build campfire (5 wood + 3 stone) |
| 2 | Light a torch (2 wood) |
| 3 | Roast berries (3 berries, near a fire) |
| Q | Eat (a roast meal first, else a raw berry) |
| P | Pause |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Screenshots

`screenshots/` holds four renders of the game's own code, staged deterministically with `?shot=…&seed=7`:

1. `1-day.jpg` — a morning of gathering, the scout wolf watching from the treeline
2. `2-night.jpg` — night one by the campfire, two wolves circling the light
3. `3-craft.jpg` — dusk, day two: a full satchel, a meal roasting, a wolf slinking off
4. `4-dawn.jpg` — the morning of day three: the fire low, the deer back, night survived

## Files

- `game/index.html` — the page; `game/src/` holds one job per file: `config.js` (tuning & palette), `random.js` (seeded RNG), `input.js` (keyboard & mouse), `world.js` (rules & state), `render.js` (drawing & HUD), `audio.js` (synthesised sounds), `shots.js` (screenshot scenes), `main.js` (boot & loop).
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
- `serve.ts` — a tiny static server for local play-testing.
- `shots.json` — the four screenshot scenes and their URLs.

## License

MIT — see `LICENSE`.
