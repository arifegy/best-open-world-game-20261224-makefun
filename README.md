# Solmere Vale

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/arifegy/best-open-world-game-20261224-makefun/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/arifegy/best-open-world-game-20261224-makefun/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Bounty page: https://make.fun/bounty/best-open-world-game-20261224-0000

**Solmere Vale** is an original open-world 3D adventure that runs fully
offline in a desktop browser from static files. Hand-written WebGL1, no
libraries, no network calls, no build step.

You arrive in the lantern-lit village of **Emberwick** and set out across a
whole island vale: follow dirt roads to the fishing port of **Saltwharf**,
climb to the red-and-white **Gullspire Light**, ride your sail-driven
**windcart** past the **Goldcrest Windmill**, cross the **Saffron Dunes** to
a hidden oasis, hear the **Crystal Grove** chime, stand beneath smoking
**Mount Ashveil**, and finally ascend to the **Frostmere Shrine** above the
clouds.

## Features

- **A traversable island world** — meadows, pinewood, desert dunes, a lake
  with a waterfall, snowy peak, smoking volcano with a lava river, beaches
  and open sea, all connected by signposted dirt roads.
- **Nine named landmarks**, each discoverable for XP, marked on the compass,
  minimap and full-screen map.
- **Eight-quest story chain** with a gold light beam at the active target,
  quest tracker with distance and direction arrow, quest log, XP and levels.
- **The windcart** — a sail-powered vehicle you can hop on and drive
  anywhere, with steering, drifting momentum, hills that slow you down and
  a lantern on the prow.
- **Five Sky Shards** floating above scenic spots to collect.
- **Living world** — villagers walking their rounds, a turning windmill,
  bobbing sailboats, circling birds, drifting clouds, volcano smoke, a slow
  day cycle with moving sun, and procedural wind/wave/music audio.
- **Full HUD** — quest tracker, compass strip, health/stamina/XP bars,
  minimap with routes and quest path, discovery list, toasts and banners.
- **Swimming, sprinting with stamina, jumping**, and a lantern for dusk.

## Controls

| Input | Action |
| --- | --- |
| W A S D / arrows | Move (or drive the windcart) |
| Shift | Sprint / windcart boost |
| Space | Jump |
| E | Ride / hop off the windcart, talk to villagers |
| F | Light or douse the lantern |
| M | Full-screen map with legend |
| Q | Quest log |
| N | Mute sound |
| Mouse drag | Orbit camera |
| Mouse wheel | Zoom camera |

## Play locally

```sh
node serve.ts
```

Then open the printed address (port 8080) in a desktop browser.
Deterministic screenshot poses are available at `?shot=cover`,
`?shot=map`, `?shot=vehicle` and `?shot=summit`.

## Project layout

- `game/index.html` — page shell with WebGL + HUD canvases
- `game/src/config.js` — landmarks, quests, routes, villagers
- `game/src/terrain.js` — analytic island heightfield, biomes, water
- `game/src/props.js` — merged world geometry: village, lighthouse,
  windmill, port, shrine, trees, roads, clouds, smoke, birds
- `game/src/renderer.js` — hand-written WebGL1 renderer and geometry builder
- `game/src/character.js` — player, windcart, driver and NPC meshes
- `game/src/quests.js` — quest chain, discovery, Sky Shards, XP/levels
- `game/src/hud.js` — quest tracker, compass, minimap, map overlay
- `game/src/audio.js` — procedural WebAudio ambience and chimes
- `game/src/main.js` — input, movement, driving, camera, day cycle
- `main.ts` — copies the game and screenshots to the output directory and
  writes `dossier.json` for the bounty
- `serve.ts` — tiny static server for local play

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 Arif Egy Cahyono.
