# Project guide

A 3D kart game for the browser, made by a father and his six-year-old son. This guide records the project's decisions and coding practices. The [README](README.md) introduces the game to players.

## Game decisions

- **Everything is original.** The game takes inspiration from other games and uses its own artwork, characters, music, and sounds.
- **Only add what was requested.** Ask before adding obstacles, items, or rules, or replacing an idea that seems like a poor fit.
- There are always six karts. The game draws the rivals and varies their driving on its own, with no difficulty setting.
- A character has a name, an appearance, and a kart. Heroes have speed and acceleration ratings from 1 to 5 that add up to 8.
- The game should run well on iPad, phones, and computers, with touch, keyboard, mouse, or controller, in solo and two-player split screen.
- Touch players can steer with on-screen arrows or tilt the device like a steering wheel. Tilt steering requires landscape orientation. In portrait, the game pauses and asks the player to rotate the device.
- Keep the game's Brazilian Portuguese text short and easy for a child to understand.

## Code

- Use plain JavaScript modules with Three.js in `vendor/`. The game has no build step or dependencies.
- Use English throughout the repository. The README and everything the player reads or hears from a screen reader stay in Brazilian Portuguese. Write commit messages in English using Conventional Commits.
- Comments explain why and describe the code as it works today. Keep change history out of comments.
- Code generates the models, paintwork, music, and sounds. The game loads no external image or audio files.
- The pnpm monorepo follows the ARC layout. The game lives in `packages/game`, and the paths in this guide are relative to that directory.
- Run `pnpm dev` and open http://localhost:8080. The menu reloads automatically when a game file changes.

| Path | Contents |
|---|---|
| `src/heroes.js` | Heroes and bots, including names, ratings, and colors |
| `src/controls.js`, `src/tilt.js` | Keyboard, mouse, controller, touch, and tilt sensor |
| `src/kart/` | Parts, paintwork, and drivers |
| `src/world/` | Track layouts, roads, scenery, and particles |
| `src/world/themes/` | Each track's world |
| `src/race/` | Start, steering, collisions, rivals, and camera |
| `src/race/snapshot.js` | Capturing and restoring race state |
| `src/net/messages.js` | Reading and writing state as bytes |
| `src/powers/` | Power rules, draws, and track items |
| `src/powers/effects/` | Meshes, sparks, sounds, icons, and power warnings |
| `src/sound/` | Engine sounds, effects, and music |
| `src/ui/` | Menu, track selection, duo setup, podium, and help |

## Kart roles

Each kart has an `id` from 0 to 5 and three roles. Choose the field based on the decision the code makes.

- `human` marks a player-controlled kart for rules such as when to end a race. See `race.humans`.
- `local` marks a kart played on this device for the camera, HUD, and sound. See `race.locals`.
- `driver` identifies who is driving now. The values are `'local'`, `'bot'`, and `'remote'` for another device.

## Power rules and effects

`race.powers` holds the items and decides what happens. `race.effects` builds the scene from that state and uses `local` to decide who hears the sounds. The rules call `ctx.notify` for one-off events. At each step, the effects update meshes and trails from the state. Events carry only numbers, strings, and booleans. Karts use their `id`, items use an `n` unique within the race, and positions use `s`, `d`, and `h`.

| Event | When it fires |
|---|---|
| `picked` | A kart picks up a bonus box |
| `launched`, `targeted` | A projectile launches, a barrier is thrown forward, or a missile acquires its target |
| `bounced`, `burst` | A boomerang bounces or a projectile bursts |
| `landed`, `recovered` | A barrier lands or its owner picks it back up |
| `hit`, `blocked` | A web, fake box, or rocket hits a kart, or a shield blocks a hit |
| `activated`, `ended` | Turbo, shield, or rocket activates, or a flight or squash ends |
| `lost` | A hit takes away the stored power before the HUD clears its icon |

When a rule uses a new kart or item field, include it in the snapshot schema and the byte format. The snapshot exports `RACE_FIELDS` and `KART_FIELDS`.

## Tracks

Track definitions live in `src/world/tracks.js`. Layout calculations live in `src/world/track.js`.

- **Every track is 1,550 m per lap with 38 m of asphalt.** Use these dimensions for new tracks.
- Positions use `s` for meters from the start and `d` for meters to the side, negative on the left.
- **The barrier wall moves in and out around the lap.** In `grass`, `base` sets the width on straights, `outside` adds room on the outside of curves, `shortcut` adds room on the inside, and `wave` varies the width around the lap. Grass automatically narrows near bridges, tunnels, and neighboring roads.
- Use `limitAt(s, side)` or `onTrack(s, d)` to find the local limits. They vary around the track.
- Karts slow to half speed on grass. Turbo, comet, and giant powers keep their speed on grass, which makes shortcuts worthwhile.
- Where the road crosses over itself, the height difference must leave room for the tunnel. At the North Pole, each loop rises or falls by one level.
- Surfaces that nearly overlap flicker as the camera moves. Give them enough separation.
- Use generators (`yield`) to build the world in chunks without freezing the screen. Keep each chunk to a few milliseconds.

## Music

- Each track has its own music module in `src/sound/tracks/`, named after the track ID in kebab-case. It exports `STEP`, `BAR_LENGTH`, and `create`.
- The music plays in track selection and starts from the beginning at the start of a race.
- On the final lap, the music speeds up by 18% and goes up a whole tone. It should still sound good that way.
- Keep the tracks at the same loudness so the effects remain audible. Adjust `VOLUME` by comparing frequencies above 350 Hz. Tablet and phone speakers reproduce little bass, so music with more treble sounds much louder.

## Adding a track

1. Draw the layout as a function or list of points in `src/world/layouts.js`. Check that the road fits without touching itself where it should stay separate.
2. Add the track to `TRACKS` with its own `grass` settings.
3. Create its theme in `src/world/themes/` and its music in `src/sound/tracks/`.
4. Set the card and loading-screen colors in `style.css`.
5. Add the screenshot and description to the README.

## Before publishing

- Run `node --check` on changed files.
- Tilt sensors require a secure address, either HTTPS or localhost. To test from an iPad on the home network, use the published page.
- Run a full race on every changed track. Check that the console is clear and that the karts stay within the track limits.
- Check desktop, portrait phone, and landscape phone layouts. Check split screen if the camera changed.
- Update the README and this guide when anything documented here changes.

Every push to `main` publishes the game to GitHub Pages. The `privado/` folder holds backups and references and stays out of the repository.
