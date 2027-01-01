---
name: race-rules
description: >
  Rules of a race and what the karts do: steering, drift, burnout, collisions, camera, rivals, start grid, vibration, kart roles, and the 13 powers with their items, events and effects. Use when changing `src/race/`, `src/powers/`, `src/kart/`, `src/rumble.js` or a snapshot field.
---

# Race rules

Paths are relative to `packages/game`.

- Choose 6 or 10 karts on the track screen when playing offline, or when creating an online room. The game draws the rivals and varies their driving on its own, with no difficulty setting.
- **Rivals drive close to the top speed of their kart**, 95% to 100%, and ease off only a little when far ahead. Leaving the road by themselves is rare: about one mistake per lap for the clumsiest, and almost none for the best. More than that looks silly instead of human.
- Local drivers get a wrong-way warning after 0.8 seconds driving against the track. The turn stays fixed until they face forward, reverse for 0.2 seconds or lose control.
- What comes from behind shows as an icon at the bottom of the screen only without a rear-view mirror, as in split screen. The warning sound plays in both.
- Karts start in two staggered columns, as in Formula 1, and every track has the starting slots painted on the asphalt. `Lap.start` in `art/lap.py` paints them in the places that `startPosition` in `src/race/grid.js` gives.

- Confirming a track opens the loading curtain. The world and the grid’s heroes download together. Starting or resuming keeps the accelerator that is still held and clears the other keys and touches.

## Cups

- A cup runs four different tracks in order. The laps and grid size stay the same. Only arrivals and departures in a room change the field (see `online-race`). A repeat keeps the grid and starts at zero.
- Six karts earn 10, 7, 5, 3, 2, 1 points. Ten earn 15, 12, 10, 8, 6, 5, 4, 3, 2, 1. The latest finish breaks ties.
- `race.cup` holds the cup id, track ids, race index and grid with points before the race. Scores stay in memory. In a room each committed start carries them to the other devices. Only the host can end the cup for everyone.
- The next world starts loading when the table opens and appears when the players continue. Only the final table leads to a podium. Its top three take the steps.

## Files

| Path | Contents |
|---|---|
| `src/race/` | Start, steering, collisions, rivals, and camera |
| `src/race/camera-follow.js` | How the view behind a kart follows it: only where the kart points, never the road, and slowly when it zigzags |
| `src/race/camera-speed.js` | The chase camera lowers and widens with speed. Turbo and drift boost bring it closer as the lens opens. A launch uses the turbo kick. Reduced motion skips the kick and wind streaks. See [speed decisions](../../../docs/decisions/speed.md). |
| `src/race/camera.js` | What each player sees. Past the finish line the kart drives on by itself, the camera circles it inside the track limits, large loose letters show the place, and the touch controls leave once everyone on the device has arrived. Alone on a device, until arriving, the second view is a rear-view mirror: swapped left and right, placed by `.mirror` in `style.css`, never over the place, the lap, the minimap or the buttons. `HAS_MIRROR` in `src/race/mirror.js` turns it off |
| `src/race/drift.js` | When the tires slip, with smoke and a squeal: a hard turn held for a moment, above 70% of the top speed and on the asphalt. It never changes how the kart drives, and each device works it out for every kart |
| `src/race/drift-boost.js` | Drift boost, the same offline and online. Turning with a bend charges up to three levels. Straightening releases the push. Leaving the asphalt or losing control cancels it. A rival drifts only in curves tight enough for its tires to slip, never on an almost straight road. The state is in `k.drift`, for one race |
| `src/race/burnout.js` | Holding the accelerator before the green light spins the back wheels in place, with smoke, a squeal and vibration. It never moves the kart or changes the launch boost. Only people do it, and online everyone sees it |
| `src/race/cup.js` | Cup routes, entrants, points and standings. See [cup decisions](../../../docs/decisions/cup.md). |
| `src/race/grid.js` | Kart counts, start positions and the draw of the rivals |
| `src/race/snapshot.js` | Capturing and restoring race state |
| `src/kart/` | `kart.js` puts a kart together from the parts of its model, so that they can move. The flag and the headlights are beside it |
| `src/rumble.js` | Vibration, with every strength in one table: what happens to the kart (hits, bumps, the wall, powers, and strikes) and, softer, what lasts (curb, skid, grass, air, turbo, and the comet heartbeat). The curb is stronger than the grass. The controller in use vibrates, or the device itself when there is none. Safari never vibrates the device, and a shared screen does not vibrate because both players would feel it |
| `src/powers/` | Power rules, draws, and track items |
| `src/powers/effects/` | Meshes, sparks, sounds, icons, and power warnings |

## Kart roles

Each kart has an `id` from 0 to one less than the grid size and three roles. Choose the field based on the decision the code makes.

- `human` marks a player-controlled kart for rules such as when to end a race. See `race.humans`.
- `local` marks a kart played on this device for the camera, HUD, and sound. See `race.locals`.
- `driver` identifies who is driving now. The values are `'local'`, `'bot'`, and `'remote'` for another device.

## Powers

`race.powers` holds the items and decides what happens. `race.effects` builds the scene from that state. **Every power has a sound that nearby players hear, whoever uses it.** Players hear in full what happens to them and what they throw, and `hear` in `effects.js` plays the rest by distance. Powers that last keep sounding through `updateNearbySounds` in `main.js`. Everything a rival does is heard by distance too: its engine, tires, skids, launch boost, bonus boxes, and hits against other rivals. The rules call `ctx.notify` for one-off events. At each step, the effects update meshes and trails from the state. Events carry only numbers, strings, and booleans. Karts use their `id`, items use an `n` unique within the race, and positions use `s`, `d`, and `h`.

On a guest, `race.powers` follows the latest host sample until reset. It predicts projectile and barrier motion with the same functions as the host. Items keep their identity by `n`, and a burst prevents a delayed sample from reviving an item. Box positions are fixed, so only their hidden deadlines travel. Every power has weights for six reference places. The draw interpolates those weights across the grid. The guest derives powers time from the host clock, the step's remaining lag and the sample's clock offset. Timers use deadlines in powers time, including the end of a jump. The local driver applies the movement penalty once per hit. Tumble height and spin follow the jump on every device.

| Event | When it fires |
|---|---|
| `picked` | A kart picks up a bonus box |
| `launched`, `targeted` | A projectile launches, a barrier is dropped or thrown, or a missile acquires its target |
| `bounced`, `burst` | A boomerang bounces, a projectile bursts, or an orbit spends an item |
| `landed`, `recovered` | A barrier lands or its owner picks it back up |
| `hit`, `blocked` | A web, fake box, rocket, or comet hits a kart, or a shield blocks a hit |
| `activated`, `ended` | Turbo, shield, giant, comet, or rocket activates, a triple power deploys its orbit, or a flight or squash ends |
| `struck` | Any power hurts a kart, whoever used it. The two heroes shout |
| `lost` | A hit takes away the stored power before the HUD clears its icon |

A comet raises top speed by 30% and a giant by 15%. With turbo, speed is capped at the rocket's top speed. A comet holds its position and knocks down other karts, including giants. A shield absorbs the hit, and rockets and comets are immune.

Deploying triple boomerangs or missiles frees the slot for another draw. Each press launches one orbiting item, even during a draw. A finger that slides between the launch buttons counts as one press, until it lifts or goes back to a pedal. The held power waits until the press after the orbit ends. The screen shows only the held power, because the orbit is already visible around the kart. The touch button shows one orbiting item while there is no other power. The orbit spends items on kart contacts and to intercept enemy projectiles and barriers. Contacts between karts are decided together. Finishing, tumbling, or being squashed ends the orbit. Its angle follows the powers clock from `orbitStartedAt`. A hit that takes the held power also removes the orbit with one `lost` event.

Boomerangs and barriers thrown forward fly straight in the world, whatever the road does. A barrier that meets the wall falls there. A boomerang bounces off the wall's real direction, and a hit of less than 10 degrees does not count as a bounce.

When an online rule uses a new kart or item field, include it in the snapshot schema and the byte format. The snapshot exports `RACE_FIELDS` and `KART_FIELDS`.
