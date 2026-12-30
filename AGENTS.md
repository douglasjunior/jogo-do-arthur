# Project guide

A 3D kart game for the browser, made by a father and his six-year-old son. This guide records the project's decisions and coding practices. The [README](README.md) introduces the game to players.

## Game decisions

- **Everything is original.** The game takes inspiration from other games and uses its own artwork, characters, music, and sounds.
- **Only add what was requested.** Ask before adding obstacles, items, or rules, or replacing an idea that seems like a poor fit.
- Choose 6 or 10 karts on the track screen when playing offline, or when creating an online room. The game draws the rivals and varies their driving on its own, with no difficulty setting.
- Karts start in two staggered columns, as in Formula 1, and every track has the starting slots painted on the asphalt. `Lap.start` in `art/lap.py` paints them in the places that `startPosition` in `src/race/grid.js` gives.
- A character has a name, an appearance, and a kart. Heroes have speed and acceleration ratings from 1 to 5 that add up to 8.
- The game should run well on iPad, phones, and computers, with touch, keyboard, mouse, or controller, in solo and two-player split screen.
- Touch players can steer with an on-screen analog stick or tilt the device like a steering wheel. Phones play only in landscape, menus included, and tilt steering needs landscape on tablets too. In portrait, the game pauses and asks the player to rotate the device.
- Outside the race, the controller's stick and directional pad choose, A confirms, B goes back, Start opens options, and Select opens the controls. Heroes and tracks only change left or right. LB changes the kart count and RB changes laps on the track screen when those choices are available. Start and B resume a paused race. Start or Select closes the control diagram. On the podium, X replays or leaves the room for a guest.
- The game supports Brazilian Portuguese, US English, and Spanish from Spain. The flag on the home screen opens the three flags (`src/ui/language.js`), which close by themselves after 5 seconds, and the choice is saved on the device. Before a choice, the game uses the first supported browser language or falls back to English. Keep all three versions short and easy for a child to understand.

## Code

- **Quality comes before compatibility with older versions.** Rewrite what needs rewriting instead of patching around it. Breaking changes are fine, saved data and online messages included.
- The game uses plain JavaScript modules, bundled by Rsbuild (`packages/game/rsbuild.config.js`) for both development and publishing. It has two runtime dependencies: PlayCanvas, the engine that draws and runs the loop, and Three.js, only for the math of vectors and curves. Never draw with Three.js. Prefer the tools of the `agent-remote-control` project when a new one is needed.
- Use English throughout the repository. Player-facing text and accessibility labels live in the three dictionaries in `src/i18n/`. Only the README is translated: `README.md` is in English, with `README.pt.md` and `README.es.md` beside it, and a change to one goes into all three. Every other Markdown file is only in English. The page sharing metadata and the web app manifest stay in Brazilian Portuguese. Write commit messages in English using Conventional Commits.
- Comments explain why and describe the code as it works today. Keep change history out of comments.
- The scripts in `art/` make the models and their pictures in Blender, and code generates the music and sounds. Both the scripts and the finished files in `src/models/` stay in the repository, so nobody needs Blender to run or publish the game (see [Models](#models)). The only audio files are the voices of the heroes. The logo and the app icons in `public/brand/` are drawn by code, and `public/cover.jpg` is shown when the page is shared.
- **Download only what is needed, when it is needed.** The opening brings the last hero and the last track of the player. Choosing another one downloads it. Entering a race downloads only what that race still misses, behind the loading bar. A 404 on a hashed file triggers the same guarded reload as a room update. Other failures retry. Abandoning a track stops its retries and releases its resources. Never download the others ahead of time, not even in the background. In a room, the heroes of the people in it also download, because the list shows their faces.
- The pnpm monorepo has two packages: `packages/game` (the browser game) and `packages/server` (the online room server). The game paths below are relative to `packages/game`.
- Run `pnpm dev` to start both the game (http://localhost:8080) and the room server (http://localhost:3200), or `pnpm dev:game` / `pnpm dev:server` individually. The menu reloads automatically when a game file changes.

| Path | Contents |
|---|---|
| `public/brand/`, `public/manifest.webmanifest` | The logo, which takes the place of the game's name on every screen, and what a device needs to install the game |
| `src/heroes.js` | Heroes and bots, including stable English IDs, ratings, and colors |
| `src/i18n/` | Portuguese, English, and Spanish dictionaries, locale-aware formatting, and live language changes for HTML and game screens |
| `src/analytics.js` | How many people are playing, sent to the Firebase project `karthur-80225` (see [Analytics](#analytics)) |
| `src/controls.js`, `src/tilt.js` | Keyboard, mouse, controller, touch, and tilt sensor |
| `src/rumble.js` | Vibration, with every strength in one table: what happens to the kart (hits, bumps, the wall, powers, and strikes) and, softer, what lasts (curb, skid, grass, air, turbo, and the comet heartbeat). The curb is stronger than the grass. The controller in use vibrates, or the device itself when there is none. Safari never vibrates the device, and a shared screen does not vibrate because both players would feel it |
| `src/kart/` | `kart.js` puts a kart together from the parts of its model, so that they can move. The flag and the headlights are beside it |
| `src/models/` | The finished models, pictures and places of the scenery, written by `art/pack.mjs`. Never edit them by hand |
| `src/draw/` | The engine, the views and what things are made of: `screen.js`, `models.js`, `materials.js`, and `rehearsal.js`, which draws everything once behind the loading screen (see [Models](#models)) |
| `src/world/` | Track layouts, what surrounds the tracks, and particles. `worlds.js` lists what each track downloads and its light and air, `scenery.js` builds it, and `things.js` draws the copies of the scenery |
| `src/world/morning.js`, `meadow.js`, `winter.js`, `battle.js`, `computer.js` | What moves in the world of each track |
| `src/race/` | Start, steering, collisions, rivals, and camera |
| `src/race/camera-follow.js` | How the view behind a kart follows it: only where the kart points, never the road, and slowly when it zigzags |
| `src/race/camera.js` | What each player sees. Past the finish line the kart drives on by itself, the camera circles it inside the track limits, large loose letters show the place, and the touch controls leave once everyone on the device has arrived |
| `src/race/drift.js` | When the tires slip, with smoke and a squeal: a hard turn held for a moment, above 70% of the top speed and on the asphalt. It never changes how the kart drives, and each device works it out for every kart |
| `src/race/burnout.js` | Holding the accelerator before the green light spins the back wheels in place, with smoke, a squeal and vibration. It never moves the kart or changes the launch boost. Only people do it, and online everyone sees it |
| `src/race/grid.js` | Kart counts, start positions and the draw of the rivals |
| `src/race/snapshot.js` | Capturing and restoring race state |
| `src/net/` | Room WebSocket client (`room.js`), WebRTC links (`link.js`, `path.js`), clock sync (`clock.js`), session (`session.js`), full-state encoding (`messages.js`), and the online race (see [Online race](#online-race)) |
| `test/` | Rstest unit specs for localization, networking, power rules, and the race grid (not published to GitHub Pages) |
| `src/powers/` | Power rules, draws, and track items |
| `src/powers/effects/` | Meshes, sparks, sounds, icons, and power warnings |
| `src/sound/` | Engine sounds, effects, and music |
| `src/sound/band/`, `src/sound/tracks/`, `src/sound/themes.js` | The instruments, the player and the songs (see [Music](#music)) |
| `src/sound/opening.js` | The sounds of the logo arriving when the game opens |
| `src/sound/voices.js`, `src/sound/voices/` | What a hero shouts when they get hit, and how they cheer when they hit someone or the player confirms them in the menu. There are two sounds of each, named `<hero id>-win1.mp3` and `<hero id>-hurt1.mp3`. `art/voices.py` levels their loudness. See [the decisions](docs/decisions/voices.md) |
| `src/sound/releases.js` | The sounds of dropping a web or trap box, deploying an orbit, and turning into a giant or a comet |
| `src/sound/ground.js` | The curb and the grass under the tires, and the squeal when they slip |
| `src/sound/nearby.js`, `src/sound/rival-engines.js`, `src/sound/distance.js` | Sounds that powers make while they last, the engines of the other karts, and how loud each is from where the players are |
| `src/ui/` | Menu, track selection, duo setup, podium, and help |
| `style.css` | The look of every screen. All buttons share one recipe, at the top of the file: choose a size (plain, `large`, `card`) and a `--face` from the palette, and never give a button its own shadow, border or color. Windows share one recipe too: a `panel window` with a `header`, the content and one row of `buttons`. The way back is always the `back icon` arrow, in the left corner of the header or of the screen |
| `src/ui/menu.js` | The hero menu. With one player on the device, the kart fills the empty `#stage` element between the arrows, and `frameOnStage` in `src/race/camera.js` aims the camera at it, so the layout in `style.css` alone decides where the hero appears and how large. Confirmation waits for the selected hero to download. Changing heroes cancels it. A confirmed hero turns to the player and celebrates with voice and arm, and only counts as ready when that ends (`readyPlayers`), alone, as a duo and in a room. Choices lock when an online start is committed or an offline race is loading. Removing the showcases ends celebrations. In a room, the list of players takes the right side |
| `src/ui/tracks.js` | The track screen. Its cards keep their size and scroll sideways, with no scroll bar, to keep the chosen one in the middle |
| `src/ui/opening.js` | The opening. The wheel of the logo arrives and leaves the letters behind, a circle opens the menu and the logo flies to its place there. It plays each time the game opens, except when a reload returns to a room, and it takes two presses to skip it: the first one lets the sound out, where the browser was holding it, and shows how to skip |
| `src/ui/options.js`, `src/ui/navigation.js`, `src/ui/code-slots.js` | Controller options, directional button selection, and the six slots for typing a room code with a controller |
| `src/ui/entry.js` | The first window, which asks whether to play alone, as a duo or online |
| `src/ui/top-bar.js` | The single button that opens the sound, screen, help and pause buttons during a race |
| `src/ui/fps.js` | A frame counter for testing on real devices, shown with `?fps` in the address: now, and the average and the slowest half second of the race |
| `src/ui/portrait.js` | Each character's face, photographed from its 3D model on idle menu frames, with a white flash that makes it the same on every track |
| `src/ui/podium.js` | The podium, which stands on the race's own track just past the start line, with the gate behind it. Every track has its own model, with the same shape (see [the decisions](docs/decisions/podium.md)) |
| `src/ui/arrivals.js` | The loading screen before a race. Like the first one of the game, it shows the logo over a bar with the percentage. The logo of the first one stands where the opening will bring its wheel |

## Visual identity

**Each hero may come from a different universe. What makes them one cast is how they are made.** The Adventurer is all blocks, the Dinoboy wears a costume, and Arthur and Chester have detailed faces. These differences are wanted, so never flatten them to make everyone alike.

What every hero and kart shares:

- **Toy proportions.** The head is about half of a standing hero's height, and the hero sits high enough for the face to show over the wheel.
- **Chunky parts.** Shapes are thick, with rounded edges (soft-edged cubes for the Adventurer). Nothing is paper-thin, and every part touches what holds it up.
- **Clean, vivid colors.** Three or four main colors per hero. Skin and clothes stay plain, and patterns go on the kart. The hero stands out from the kart behind them.
- **The same finish.** Same materials, same light and a similar amount of detail. A detail too small to see from the race camera is left out.
- **Living eyes.** Eyes have a highlight, and the expression reads from a distance.

What makes each one unique:

- **The theme covers the whole kart**: bumper, hood, sides, wheels, exhausts and back. The base may change shape too, like the sleigh.
- **The back matters most**, because it is what players see during a race. Each hero must be recognizable from behind.
- **The flag color belongs to one hero.** It also marks the hero's items and lights, so compare a new color with all the others.
- Two heroes of the same kind, such as the reptiles, need different silhouettes and different kart details.

Limits:

- **Every kart collides the same way.** `collisions.js` uses one size for all, so a kart stays close to the shared outline (3.3 m wide) and its wheels keep the shared radius and width. Only light parts such as wings, tails and flags reach beyond it.
- **The flag pole bends like a fishing rod**: firm at the foot, soft at the tip. It leans back and stands behind the spoiler (`SOCKET` in `src/kart/flag.js`), so keep that spot free on every kart.
- A kart has about 50,000 triangles and one material, and only what moves is a separate piece. See [the decisions about performance](docs/decisions/performance.md).
- Tracks follow the same rules: chunky shapes, vivid colors, a road whose color contrasts with the karts, a continuous barrier, and landmarks spread along the lap so that no stretch looks empty.

To check a change, compare all the heroes side by side from the front, the side and the race camera, and look at them on more than one track.

### The look

**Everything is a handmade toy under one warm light.** It is never realistic, and never more realistic in one place than in another.

- **Similar finishes in every model**: glossy plastic for karts, soft vinyl for heroes, and rubber, metal, cloth and others. `finish` in `art/toolbox.py` makes them. Compare a new one with the heroes that already exist.
- **The light comes from the sun of the track, or from its moon at night.** Shadows fall away from what the player sees in the sky. The light may come from higher up in the same direction, because a sun near the horizon would throw shadows across the whole road. `src/world/suns.json` holds both, and the Blender scripts and the game read it.
- **Karts reflect the sky of their track.**
- What the game draws by itself, such as sparks, power effects and lights, takes its material from `src/draw/materials.js`.

## Models

`art/` has one script for each hero and, for each track, one for its scenery, one for its lap and one for its sky. The first lines of each script say how to run it. The scripts write to a folder outside the repository, which also keeps the `.blend` files.

- **A hero**: `art/<hero>.py` makes the detailed model, `art/lighten.py` makes the light copy that the game draws, and `art/pack.mjs` writes it to `src/models/`.
- **A track**: `art/layout.mjs` writes the road that the game works out, and the lap script builds the ground on it, with the light already worked out and the places of the scenery. `art/lighten_scenery.py` makes a near and a far version of the scenery.
- **The podiums** come from `art/podium.py`, and the items of the powers and the trophy from `art/items.py`.
- Changing a layout, a grass width or a sun in the game means running the scripts of that track again.
- Run one Blender at a time, because it takes the whole computer.
- `pack.mjs` needs `ktx`, from KTX-Software, and `cwebp`.
- Look at every new model up close and from the race camera, inside the game, before calling it done.

## Kart roles

Each kart has an `id` from 0 to one less than the grid size and three roles. Choose the field based on the decision the code makes.

- `human` marks a player-controlled kart for rules such as when to end a race. See `race.humans`.
- `local` marks a kart played on this device for the camera, HUD, and sound. See `race.locals`.
- `driver` identifies who is driving now. The values are `'local'`, `'bot'`, and `'remote'` for another device.

## Online race

The first window (`src/ui/entry.js`) asks whether to play alone, as a duo or online. It opens by itself on a device's first visit, unless the address has a room code, and from the “Play with friends” button of the hero menu. In a room, that button says “Room” and opens the room window (`src/ui/online.js`) directly. A device connects only when a player creates or joins a room. A room holds as many players as its chosen kart count, with one or two per device: a device enters with the players it has, so a pair chooses “Two players” first. Share the room link to open the window with the code from `?sala=CODE` already filled in. `race.pending` holds the committed start while this device loads. From the choice of the track until everyone has loaded it, every device in the race stays on the loading screen, where no button works (`updateRaceLoading`). It opens for all of them together, when the host sets the green light. `race.online` holds the race in progress and is null offline, and `race.inRoom` says whether this device is in a room.

- “Online” opens the list of the open rooms, almost as large as the screen, with buttons to create a room and to type a code. Whoever creates a room chooses public or private. Each row shows the code, the players and the size of a room, and pressing it enters. **Every public room is in the list, for anyone on the site.** Only the code or the link leads to a private one. The server keeps the list up to date by itself (`src/net/room-list.js`), so hosts report nothing.
- A device can enter a room at any time while there is a place, even during a race. It then waits on the hero menu and joins the next race.
- The creator chooses the room’s kart count once. The track screen displays that count locked for everyone. The room host chooses the laps and track, advances from the results to the podium, and decides whether to replay or return to the heroes. Guests watch the host's selection live on the same track screen, without being able to change it, and can go back to change heroes, which takes their confirmation back. The hero menu shows everyone's choices, and each device keeps its saved lap and kart counts. Every online start grid must match the count in `room.state`, including after rejoin, host handover or replay.
- While a device is in a room, its address holds `?sala=CODE` and the tab keeps its seat (`room-seat.js`), so reloading the page brings the same device back, even in the middle of a race. A closing page sends `page.closing`, and the server holds its seat for 30 seconds. Each reload raises the device's `page` in `room.state`, and the others open a new connection to it. A host that reloads during a race hands it over first; elsewhere it stays the host, in a new epoch.
- Everyone in the room confirms with “Ready!”, and the hero list shows a check on each person who did. The track screen opens by itself for everyone once all connected people are ready, and a race cannot start while someone is not. Changing heroes takes the confirmation back. The host checks the invited racers again when committing the grid. An unready player sends the host back to track selection. A replay from the podium skips this check.
- The host repeats the current screen with the server's host epoch and a revision. Guests follow it, including after reconnection, and the next host can take over the results or podium. A guest can leave from the podium, and returns to the menu if the results screen loses its host.
- People are told apart by their character's face and name, in the hero list, the live ranking, and the tag above each person's kart. The room window shows two rows of places, with three columns for six karts and five for ten. Each place shows a face and a note or the ping. The ping (`src/ui/ping.js`) also shows in the hero list and the live ranking, beside everyone who is on another device. It is the round trip between that device and this one. Everyone in a room has a different character: the arrows skip the ones already taken, and when two devices arrive with the same one, the later device moves to a free one and says so. In duo, "Player 1" and "Player 2" are the two players of this device.
- **Each device simulates the karts played on it.** The host also simulates the rivals and decides the green light, the finishing order, and the end. The race host follows the room server's elected device and epoch. The original host, the epoch in which it created the start and the race number identify the start through handovers.
- Devices send their karts 30 times per second, and the host sends all karts 20 times per second (`motion-codec.js`, `state` channel). Rare messages use the `events` channel (`race-events.js`). Everything is validated on arrival, because one broken device must not stop the race for the others.
- The race host runs all 13 powers, including draws, item collisions and hits between two remote karts. Only karts it drives as bots use powers automatically. A paused guest's bot just drives.
- The host sends power state (inner kind 19, `power-codec.js`) on `state` at 10 Hz and on the next share after a rule event. Reliable `power` events carry the same notifications used by the local effects. The race ignores power messages after results or cancellation.
- Each device detects its own box contacts. A guest shows the pickup immediately and sends `pick`. The host checks ownership, control, availability and distance (35 m along the track and 12 m sideways to allow for delay). Without confirmation the box reappears after one second.
- A guest sends `use` with the kart's control number, aim, an `orbit` boolean (true for an orbit launch, false for the held power) and a sequence from 1 to 255. If the source has changed, the host echoes the sequence without spending anything. It keeps its held power and orbit and waits for the host to echo the sequence or for two seconds to pass. Only turbos start locally on the press. The guest plays predicted effects once.
- `remote-motion.js` predicts the other karts between packets and fades corrections. A device settles only its own half of a collision.
- All times are in the host's clock. Finishers are ordered by when they crossed the line, not by when the news arrived. The race ends when every person finishes or 30 s after the first one.
- After 1 s without news from a device, the host drives its karts with a bot and raises their control number. The device sees the higher number, continues from the host's position, and gets the kart back (`control.js`).
- For each person's kart, the host keeps the furthest point it could have reached (`advance.js`): top speed for its powers plus 25%, with 25 m to spare. Going further costs something only if it gained a place. The host then puts the kart 8 m behind the last one, stopped and safe from powers for 2 s, and tells its owner. A finish is checked the same way. The host trusts the turbo flag it receives, because turbos start on the player's device.
- A dropped link loses messages, so the news that decides a race (ready, green light, finish, and results) is repeated every second until the other side shows that it arrived.
- From the pause panel, the host can end the race and take everyone back to the character selection, still in the room. A guest can only leave the room. On a controller, leaving takes a choice with the stick and a confirmation, because every single button also does something in a race.
- A player's pause leaves the world running with a bot at the wheel. A host going into the background requests `host.handover` immediately and pauses locally.
- A page still loading sends a race heartbeat every half second. It keeps the link alive without claiming control of a kart. The host waits for everyone who still says they are loading, for up to 2 minutes, and leaves out a device after 20 s of silence (`createReadyGate`). It drives missing karts until their devices catch up.
- Each device reports whether it holds synchronized race state when that changes and after reconnecting. When any online device holds it, only those devices can host. The server keeps this information in memory and clears it on a new page.
- A guest freezes after 1.5 s without the host. The host freezes after 1.5 s without any of the other online racing devices, unless alone. The race clock, physics and engines stop behind “Trying to reconnect…”. Sleep does not count as silence, but a host that slept for 1.5 s stops and asks the guests where they are before going on, and states older than 1 s are ignored. Guests send `host.missing` with the current epoch after 4 s and every 2 s thereafter. After 30 s without recovery or election, or on losing the room, the device returns to the menu.
- `race-packet.js` wraps all race traffic with the race number, election epoch and recovery round. The host sends a reliable full backup every second and at crossings, including control numbers and double-precision finish times. Guests feed backup samples through the motion and power predictors. The successor keeps their newer state and restores the rivals' decisions and finish book.
- `race-recovery.js` coordinates the stop and restart. A page without the running race state acknowledges a freeze without sending positions. The returning or newly elected host waits up to 3 s for the online participants to acknowledge, then sends the full state and a restart time 1 s ahead. It moves the green light by the stopped interval and repeats `resume` until acknowledged. Late devices catch up from current state. After results, the room screen carries the standings.
- Devices on different versions of the game do not race together. Each publish gives `GAME_VERSION` (`src/version.js`) a new number, and the room uses the newest one that entered it. A device on another version counts as away (`updating`). One that is behind reloads itself on the hero menu, after the race and the podium, and keeps its seat (`game-update.js`). Someone who arrives with an older version reloads first, and so does someone who tries to create a room with a version older than the one on the site, which each build writes in `version.json`.
- The name of each built script and style has a hash of its content, so a reload never mixes files that the browser kept from the previous version.
- On local addresses, home network included, rooms open on the local server that `pnpm dev` starts.
- The specs simulate a bad network with `test/bad-network.js`. The `game` object in the browser console exists only in development.

## Analytics

`src/analytics.js` counts visits and race starts in Google Analytics, through the Firebase project `karthur-80225`. The number of people online is in the Firebase console, under Analytics, in the real-time view. It counts devices, so a duo is one.

- Only the published site counts. The publish workflow passes the repository variable `FIREBASE_MEASUREMENT_ID` (GitHub → Settings → Secrets and variables → Actions → Variables) to the build. Without it, as in development and local builds, the game has no analytics.
- Children play this game: keep ad features off, and never send names, characters, or room codes. The page address goes without its `?sala=CODE`.
- The game must work the same when a blocker stops the Google tag.

## Power rules and effects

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

Deploying triple boomerangs or missiles frees the slot for another draw. Each press launches one orbiting item, even during a draw. The held power waits until the press after the orbit ends. The screen shows only the held power, because the orbit is already visible around the kart. The touch button shows one orbiting item while there is no other power. The orbit spends items on kart contacts and to intercept enemy projectiles and barriers. Contacts between karts are decided together. Finishing, tumbling, or being squashed ends the orbit. Its angle follows the powers clock from `orbitStartedAt`. A hit that takes the held power also removes the orbit with one `lost` event.

Boomerangs and barriers thrown forward fly straight in the world, whatever the road does. A barrier that meets the wall falls there. A boomerang bounces off the wall's real direction, and a hit of less than 10 degrees does not count as a bounce.

When a rule uses a new kart or item field, include it in the snapshot schema and the byte format. The snapshot exports `RACE_FIELDS` and `KART_FIELDS`.

## Tracks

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

## Music

- `src/sound/band/` is the band. `instruments.js` draws every instrument by code as short samples, `score.js` turns written music into notes, and `band.js` plays them through one shared reverb. All samples are drawn in the menu, one per frame, so that the music starts with the green light.
- Each track has its own song in `src/sound/tracks/`, named after the track ID in kebab-case. The menu, comet, podium, arrival and short fanfares are in `src/sound/themes.js`.
- **Race music is fast from the first note.** A song may open calmly, but only the track selection plays that opening (`loopFrom` marks where it ends). From there on, no section goes without drums, not even the softer ones. Keep the tempo of a new song close to the others.
- Every race starts with `kickoff.js`: the same call, 5 1 2 3 of the key, played by the trumpet and an instrument of that world. The menu, last lap and arrival share the call too.
- A song lasts about two minutes and has verses, a chorus, a bridge and at least one solo.
- On the last lap, a fanfare in the key of the song leads into the section marked `chorus`, and the music speeds up by 18%, goes up a whole tone and gains the parts in `finalLap`.
- `arrival` plays from when everyone on the device has finished until the podium, whatever their places. The sound of crossing the line ends on the chord that leads into it.
- Keep the songs at the same loudness so the effects remain audible. Adjust `volume` by comparing frequencies above 350 Hz. Tablet and phone speakers reproduce little bass, so music with more treble sounds much louder.

## Making and checking sounds

**Gemini makes, audits and corrects the character voices and other recorded sounds.** Claude cannot hear and only measures, so a sound that measures well may still sound like a motor, a person or the wrong animal. Gemini hears a file when it opens it with its own viewing tool, through Antigravity (`agy`), so it can make a sound, listen to it and fix it in rounds.

1. **Claude writes the request**: who the character is, when the sound plays, its length, what was already rejected and why, and which recordings may be used. It asks for at least two approaches and for every round to be kept.
2. **A second Gemini run compares the result blind** with the version it would replace. Give the files neutral names, and never say which is which or what is expected. Ask whether each one seems a machine, a person or another animal.
3. **When something is wrong, Gemini redoes it and evaluates it again.** Claude does not repair the sound itself. A correction that loses to the original is discarded.
4. **Trust the ranking within one run, not the score.** The score of the same sound changes from one run to the next, and Gemini can mistake an animal.
5. **The family has the last word**, and an approved sound stays until they choose another.

References from films and videos are only for listening and measuring. No piece of them enters the game. Never send a recording of a child to an outside service.

## Decisions

`docs/decisions/` has one file for each hero, one for each track, one for the podium and one for the voices. They tell why something is the way it is: what was tried, what went wrong and what the choice depends on. Never describe there what the code already shows. Read the file before changing a hero or a track, and add to it when a decision is made or changes. [`docs/decisions/performance.md`](docs/decisions/performance.md) does the same for what keeps the game light, on every hero and track.

## Adding a hero

Give the hero a stable English camelCase `id` in `src/heroes.js`. Add its name under that ID in the `heroes` section of each dictionary in `src/i18n/`, even when the name is the same in all three languages. Model it as in [Models](#models) and give it a line in `art/pack.mjs`. Its voice goes in `src/sound/voices/`, and a hero without one stays quiet. Keep the same roster order for online play.

## Adding a track

1. Draw the layout as a function or list of points in `src/world/layouts.js`. Check that the road fits without touching itself where it should stay separate. Keep the drawing's shape, and give the lap more `length` if its curves get tighter than a radius of about 25 m.
2. Add the track to `TRACKS` with its own `grass` settings and give its ID a name under `tracks.names` in all three dictionaries in `src/i18n/`.
3. Model its world as in [Models](#models), with its sun in `src/world/suns.json` and its podium in `art/podium.py`. Add its files to `art/pack.mjs` and its world to `src/world/worlds.js`, and create its music in `src/sound/tracks/`.
4. Set the loading-screen colors and the `--world` color behind the map on its card in `style.css`.
5. Add the screenshot and description to the three READMEs.

## Room server (`packages/server`)

Consult the skills in `.agents/skills/` (`clean-architecture-nestjs`, `code-organization`, `code-comments`, `tests-best-practices`) before changing server code.

The room server is a NestJS 12 / TypeScript service with `ws` and `zod`, running in a single process. It introduces browsers for WebRTC peer-to-peer races and appoints the race host. The open rooms live in memory and are saved to SQLite (`node:sqlite`) on every change, so a restart does not end them. The file holds only codes, versions, kart counts, whether each room is public, seats, the host and a hash of each token. It never logs tokens, SDP, ICE candidates, or TURN credentials.

A restarted server loads the rooms with every device away and gives them the usual 2 minutes to come back, which the game does by itself. A room with only reserved seats stays open, and the first device back becomes host. A room is deleted when its last device leaves or runs out of time, so nothing else has to clean the file.

### Structure

| Path | Contents |
|---|---|
| `src/main.ts`, `src/app.module.ts`, `src/app.controller.ts` | Bootstrap (default port `3200`) and `GET /health` |
| `src/modules/rooms/models/` | Domain types (`room.model.ts`) and zod message schemas (`room-message.model.ts`) |
| `src/modules/rooms/ports/` | Transport (`IRoomTransportPort`, `IRoomSocket`), saved rooms (`IRoomStorePort`), the version of the published game (`IPublishedGamePort`) and the handshakes for the dashboard (`IHandshakeReporterPort`) |
| `src/modules/rooms/adapters/` | `ws` transport on `/rooms` with origin check, heartbeat, and rate limits, the SQLite store, the HTTP sender of handshakes, and the reader of the published version |
| `src/modules/rooms/services/` | In-memory room registry, host election, and STUN/TURN `IceServersService` |
| `src/modules/rooms/use-cases/` | One use case per room action (`create`, `join`, `rejoin`, `leave`, `disconnect`, `relay-signal`, `report-peers`, `report-race-sync`, `report-host-missing`, `handover-host`, `request-turn`) |
| `src/modules/rooms/handlers/` | `RoomConnectionHandler` validating frames and dispatching to use cases |
| `src/modules/rooms/testing/` | `FakeRoomSocket` and `FakeRoomTransport` fakes for unit tests |

### Handshakes for the dashboard

A private dashboard, in the repository `webrtc-dashboard`, counts the WebRTC connections that opened. When a device lists a peer in two `peers.report` in a row, the server sends `POST <DASHBOARD_URL>/events` with the path (`direct` or `relay`), the time and an id. The id is a hash of the two devices and their `page`, so both sides, a resend and a short drop count once, and a reloaded page counts again. The event carries no room, device or address. Sending never holds a room: what the dashboard does not take waits in memory (up to 500 events, one attempt every 30 s).

### Protocol summary (`WS /rooms`, JSON, max 64 KiB)

- **Client -> server**: `rooms.watch` (from a connection that only follows the list), `room.create` (required `karts` of 6 or 10 and `isPublic`), `room.join`, `room.rejoin`, `room.leave`, `page.closing`, `signal.send` (`offer`, `answer`, `candidate`), `peers.report`, `race.sync` (boolean `synced`, per page), `host.missing`, `host.handover`, `turn.request`.
- **Server -> client**: `rooms.list` (code, karts and players of each public room with someone connected, sent again up to twice per second when it changes), `room.joined` (with STUN-only `iceServers`), `room.state` (includes the fixed `karts` and `isPublic` and is broadcast on every membership or host change), `signal.received`, `turn.credentials`, `error` (`room-full`, `room-not-found`, `version-mismatch`, `rejoin-refused`, `too-many-attempts`, `server-full`, `turn-unavailable`, `peer-unavailable`).
- **Rules**: up to 100 rooms, seats capped at the room’s kart count (1 or 2 seats per device), up to 9 peers per report, 6-letter consonant codes (`BCDFGHJKLMNPQRSTVWXZ`), `version` equal to or above the published game's to create a room (any version while the site has not answered) and to the room's to enter, 2-minute seat hold on drop (30 seconds when the page closes), constant-time token verification, monotonic host `epoch`, and 1008 closure on 10 s idle before join, invalid payloads, pre-join room messages, or double joins.

The limit of rooms comes from the TURN relay, which was tested with 200 people going through it at once. If they are about 20% of the players, it serves 1,000, or 100 full rooms of 10.

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3200` | HTTP and WebSocket listen port |
| `ALLOWED_ORIGINS` | `https://douglasjunior.work` | Comma-separated allowed WebSocket `Origin` values (outside `NODE_ENV=production`, localhost and private network origins are also accepted) |
| `TRUSTED_PROXY_HOPS` | `0` | Number of reverse proxies in front of the server for `X-Forwarded-For` |
| `ROOMS_DB_PATH` | `:memory:` (`/data/rooms.db` in the image) | SQLite file with the open rooms. `/data` must be a persistent volume |
| `STUN_URLS` | Google & Cloudflare STUN | Comma-separated STUN URLs |
| `TURN_URLS` | *(empty)* | Comma-separated TURN relay URLs |
| `TURN_SECRET` | *(empty)* | Shared coturn `use-auth-secret` key for HMAC-SHA1 credentials |
| `TURN_TTL_SECONDS` | `7200` | Lifetime of issued TURN credentials in seconds |
| `GAME_VERSION_URL` | `https://karthurgame.com/version.json` (nothing outside `NODE_ENV=production`) | File with the version of the published game, read once a minute |
| `DASHBOARD_ENABLED` | *(empty)* | `true` sends the handshakes to the dashboard. Any other value sends nothing |
| `DASHBOARD_URL` | *(empty)* | Address of the dashboard's event port, such as `http://webrtc-dashboard:3301` |

### Commands

- `pnpm dev`, `pnpm dev:game`, `pnpm dev:server` — run game and/or server in watch mode
- `pnpm build` — build `packages/server` and `packages/game` (into `dist/`)
- `pnpm --filter @jogo-do-arthur/game preview` — serve the built game, to test what will be published
- `pnpm ts` — type-check `packages/server`
- `pnpm lint`, `pnpm lint:fix` — lint `packages/server` and root config files (`packages/game` is excluded)
- `pnpm test`, `pnpm test:cov` — run Rstest specs for `packages/server` and `packages/game/src/net/` (100% lines, statements, and functions required for `packages/server/src` and the modules of `packages/game` listed in `rstest.config.ts`)

### Deployment

The server runs at `wss://jogo-do-arthur-sala.arc.douglasjunior.work/rooms`, in the CapRover app `jogo-do-arthur-sala`, built from `captain-definition-server` and `Dockerfile.server`. The environment variables live only in CapRover.

A push to `main` that changes something in the server image runs `.github/workflows/deploy-server.yml`: it checks types, lint, and tests, then calls the CapRover webhook, and CapRover builds `main` from GitHub. Open rooms survive a deploy as long as `/data` is a persistent volume of the app. Changes to the game alone deploy nothing. To deploy by hand, run the "Deploy room server" workflow.

## Before committing and publishing

- For `packages/server`: run `pnpm build`, `pnpm ts`, `pnpm lint`, and `pnpm test:cov` (100% coverage).
- For `packages/game`: run `pnpm build` and `pnpm test:cov` when changing `src/net/` or `src/race/grid.js`.
- Check layouts and behavior in the desktop browser by resizing the window. Use an emulator, one at a time, only for touch, the tilt sensor, or the on-screen keyboard.
- WebGPU and the tilt sensors require a secure address, either HTTPS or localhost. To test from an iPad on the home network, set `HTTPS_FOLDER` to the folder with a certificate and its key (`packages/game/rsbuild.config.js`), or use the published page.
- Run a full race on every changed track. Check that the console is clear and that the karts stay within the track limits.
- Check desktop, portrait phone, and landscape phone layouts. Check split screen if the camera changed.
- Update the three READMEs and this guide when anything documented here changes.

Every push to `main` publishes the game to GitHub Pages, at https://karthurgame.com. The domain is set in the Pages settings of the repository, and `ALLOWED_ORIGINS` of the room server must include it. The `privado/` folder holds backups and references and stays out of the repository.
