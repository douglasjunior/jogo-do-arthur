# Performance: how the game stays light

The goal is 60 frames per second on an iPad 11 and on a mid-range phone in battery saver, alone and in split screen, with 10 karts. The reasons for one hero or one track are in their own files.

## Drawing

- **The largest gain came from light models and from light worked out in advance.** With them, the iPad went from 33 frames per second to almost 60, with Three.js as much as with PlayCanvas.
- **WebGPU covers the worst case.** With 10 karts in split screen, the iPad held 60 frames per second with WebGPU and 53 with WebGL and simpler shadows. Browsers without WebGPU use WebGL.
- **The engine is PlayCanvas** because it brings the loop, the loading of compact files and WebGPU ready to use, and leaves room for the game to grow.
- **WebGL stays only as a reserve for devices without WebGPU.** The engine handles it, so it costs almost no code. In August 2026 about 84% of page views had full WebGPU. Speed is measured and improved on WebGPU, and on WebGL it is enough that the game opens and plays. If WebGL ever stands in the way of something the game needs, remove it and show a notice to whoever has no WebGPU.
- **Models have two versions.** Blender holds a detailed one, with hundreds of thousands of triangles. `lighten.py` makes a light copy and keeps the small details in pictures: color, relief and shine. A kart keeps about 50,000 triangles, because fewer looked like modeling clay.
- **A kart is one material and a few moving pieces.** Each piece and each material costs a draw call, so everything that does not move is joined.
- **Repeated scenery is drawn in groups.** The graphics chip keeps one gumdrop and draws all its copies in one call. What does not fit in the picture or is hidden by the air is left out. Each view has its own groups. When they shared one, each half of a split screen also drew what only the other half saw.
- **Scenery has a detailed version near the player and a simple one far away.** The change happens at 100 m. At 60 m the player could see it.
- **The light of the ground is worked out in Blender** and costs nothing during a race. Its colors hold the light of open ground, and one picture for each track holds the shadows of what never moves. With the shadows in the colors too, whose points are meters apart, the one of the start gate became a wide stain. The shadows are as dark as the ones of the karts, or there seem to be two suns. While the game runs, the scenery casts no shadow. Karts and items do, on a clear layer over the road, up to 62 m away.
- **The rear-view mirror of a player alone reuses the second view**, with no third view and no picture kept aside. One shadow around the kart (`shadowBounds`) is drawn once and serves both views. It stays until the end of the race, because the engine makes a new shadow map to change it.
- **Tablets and phones draw at most 1.6 million pixels**, and the browser enlarges the picture. Buttons and texts stay sharp. More pixels cost more than anything else in the scene.
- **A new track is built a little per frame, out of sight.** Building it at once stopped the menu and the music. Its materials are also drawn there first, with no size, for the same reason as the ones below.
- **Pictures go to the graphics chip one per frame.** The seven of a kart went together, and the engine sent each one twice. That was the pause when the hero changed.
- **A worker draws the instruments of the music.** One sample of the piano takes several frames, and they were drawn during the first seconds of the menu.
- **The band is always 0.6 s ahead.** With 0.15 s, any short pause of the screen could be heard. When the music changes, the notes that did not start yet are taken back.
- **Photos of the faces are taken only in a room or before a race.** Reading a photo back from the graphics chip makes the screen wait for it.
- **Every material is drawn once behind the loading screen.** The graphics chip prepares a material the first time it appears, which froze the start of the first race.

## Time

- **The loop is the one of the engine, limited to 60 frames per second** on faster screens, to save battery. A paused race draws 4 pictures per second.
- **A device that cannot hold 60 plays at a steady 30**, because a rate that goes up and down feels worse than a low one. It is tested before the game, behind the first loading, for at most 2.5 s, and never during a race, where a change would be felt while driving.
- **The test measures what a picture costs, not the frames per second**, which the screen limits. It draws the full start grid several times and waits for the graphics chip. The limit is 10 ms of the 16.7 available, since a race also has effects and network, and a phone slows down when it gets hot. `?fps` repeats the test on every load and shows the result. The test draws the mirror too, and a device tests again when `HAS_MIRROR` changes.
- **WebGL waits for a fence after each batch.** Reading a pixel can fail on a multisampled framebuffer. A failed fence leaves the test for the next visit. WebGL and WebGPU keep separate measurements and test versions. Old measurements have no renderer, so each renderer tests once on first use. Manual choices still apply to both.
- **The limit was checked on real devices.** A Galaxy S22 measures 18 to 20 ms, and above 20 when saving power. Set to 60 by hand, it goes up and down between 45 and 60 in a race, while at 30 it is steady and stays cool. A faster device measures 5.5 to 6.3, and once 9.
- **There is nothing between 30 and 60.** A picture lasts a whole number of screen refreshes, so 45 would shake on a 60 Hz screen. 40 is only even at 120 Hz, and would leave a phone like the S22 little room.
- **At 30, only the pictures are fewer.** Physics, sound and network keep their pace.
- **The karts move in fixed steps of 1/60 of a second**, so a slow device shows fewer pictures of the same race. Alone, the race slows down below 20 frames per second instead of jumping. Online, it keeps up with the others down to 4.

## Sound

- **The engines are recorded.** Ten engines made live took most of the time of the sound thread, and on a phone the sound broke up. The synthesizer now plays each one once, when the game opens, into short loops that PlayCanvas repeats at another pitch. The sound thread went from 184 to 22 ms of work per second on a computer, and nobody at home heard a difference.
- **Four loops cover the revolutions**, because one stretched over more than about an octave sounds wrong. Pulling and coasting have their own. Rivals only have the pulling ones.
- **The sound is prepared about 30 ms ahead** instead of 5, so a busy moment of the phone is not heard. The browser's own `playback` setting may wait over 100 ms on some phones, which is felt in a kart game.
- **The music is not recorded**: each song would take about 46 MB of memory, and its notes are already scheduled ahead.

## Download and memory

- **Only what is chosen is downloaded, when it is chosen.** The rule is in the [project guide](../../AGENTS.md#game-decisions).
- **Only one track stays in the memory.** The one before leaves when the new one appears, and a download is dropped when the player changes their mind.
- **Pictures are KTX2 files, which stay compressed in the memory of the device.** A PNG or WebP is small only until it is opened.
- **Each kind of picture has its own compression** (`KINDS` in `art/pack.mjs`). Colors take the smallest format. Relief and shine take the precise one, at a smaller size, because errors there show as stains of light. The sky takes the precise one too, because a long gradient shows steps.
- **Shapes are compressed with Draco.** A whole kart is about 2 MB.

## How to measure

- **The real iPad decides.** Open the game with `?fps`, which shows the frames per second now, the average and the slowest half second of the race. An emulator borrows the power of the computer and proves nothing.
- A computer is only good for comparing one version with another: triangles, draw calls and the time that a frame takes.
- Open a race with 10 karts, alone and in split screen. Both draw two views, and the mirror is the small one. With `HAS_MIRROR` as `false`, alone draws a single view.
- `?webgl` tests the older way of drawing, and `?pixels=2` changes the number of pixels, in millions.

## Tried and not used

- **Twice the picture size on the karts** looked the same and doubled the download.
- **The tightest compression of the relief** left stripes on smooth skin.
- **All the scenery joined in one light shape** was fast, but it was ugly up close and could not have two versions.
- **A simpler version of the rival karts** is not needed so far. If 10 karts become too heavy, it can go in the same file, for about 0.2 MB per kart.
