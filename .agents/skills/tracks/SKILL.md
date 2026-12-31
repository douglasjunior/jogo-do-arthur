---
name: tracks
description: >
  Track layouts, limits, grass, scenery and worlds, and the steps to add a track. Use when changing `src/world/`, a track layout, its scenery or its podium, or when adding a track.
---

# Tracks

Paths are relative to `packages/game`.

How a track is modeled is in the `heroes-and-models` skill.

| Path | Contents |
|---|---|
| `src/world/` | Track layouts, what surrounds the tracks, and particles. `worlds.js` lists what each track downloads and its light and air, `scenery.js` builds it, and `things.js` draws the copies of the scenery |
| `src/world/morning.js`, `meadow.js`, `winter.js`, `battle.js`, `computer.js`, `waterfalls.js` | What moves in the world of each track |

Track definitions live in `src/world/tracks.js`. Layout calculations live in `src/world/track.js`.

- **Every track has 38 m of asphalt, and a lap is about 1,550 m.** The lap may be longer when a drawing needs it: staying close to Arthur's drawing matters more than an equal length. A drawing with many curves squeezed into a short lap gets turns that are too tight. Set `length` in the track's entry to change its lap.
- Positions use `s` for meters from the start and `d` for meters to the side, negative on the left.
- **The barrier wall moves in and out around the lap.** In `grass`, `base` sets the width on straights, `outside` adds room on the outside of curves, `shortcut` adds room on the inside, and `wave` varies the width around the lap. Grass automatically narrows near bridges, tunnels, and neighboring roads.
- Use `limitAt(s, side)` or `onTrack(s, d)` to find the local limits. They vary around the track.
- Karts slow to half speed on grass. Turbo, comet, and giant powers keep their speed on grass, which makes shortcuts worthwhile.
- Where the road crosses over itself, the height difference must leave room for the tunnel. At the North Pole, each loop rises or falls by one level.
- Surfaces that nearly overlap flicker as the camera moves. Give them enough separation.
- Use generators (`yield`) to build the world in chunks without freezing the screen. Keep each chunk to a few milliseconds.
- **The sizes of the podium are in two places**, `STEPS` in `art/podium.py` and in `src/ui/podium.js`. Change both.

## Downloading

A 404 on a hashed file triggers the same guarded reload as a room update. Other failures retry. Abandoning a track stops its retries and releases its resources.

## Adding a track

1. Draw the layout as a function or list of points in `src/world/layouts.js`. Check that the road fits without touching itself where it should stay separate. Keep the drawing's shape, and give the lap more `length` if its curves get tighter than a radius of about 25 m.
2. Add the track to `TRACKS` with its own `grass` settings and give its ID a name under `tracks.names` in all three dictionaries in `src/i18n/`.
3. Model its world as in the `heroes-and-models` skill, with its sun in `src/world/suns.json` and its podium in `art/podium.py`. Add its files to `art/pack.mjs` and its world to `src/world/worlds.js`, and create its music in `src/sound/tracks/`.
4. Set the loading-screen colors and the `--world` color behind the map on its card in `style.css`.
5. Capture a flyover for the card. Set the crop in `art/cards.mjs`, run `node art/cards.mjs` from the repository root and include the WebP in `public/cards/`. The track can join a cup in `src/race/cup.js`.
6. Add the screenshot and description to the three READMEs.
