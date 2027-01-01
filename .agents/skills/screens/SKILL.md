---
name: screens
description: >
  Screens and controls of the game: menus, windows, buttons and their one recipe, controller, touch, tilt and keyboard, languages, opening, loading, podium screen. Use when changing `src/ui/`, `style.css`, `index.html`, `src/controls.js`, `src/tilt.js` or the texts in `src/i18n/`.
---

# Screens and controls

Paths are relative to `packages/game`.

- Touch players can steer with an on-screen analog stick or tilt the device like a steering wheel. Phones play only in landscape, menus included, so no layout needs to fit a phone in portrait. Tablets play in both, except when steered by tilt, which needs landscape. Where portrait does not work, the game pauses and asks the player to rotate the device.
- Outside the race, the controller's stick and directional pad choose, A confirms, B goes back, Start opens options, and Select opens the controls. Left and right change heroes or cards. LB changes the kart count and RB changes laps on the track screen when those choices are available. Start and B resume a paused race or dismiss the cup exit question if it covers the pause panel. Start or Select closes the control diagram. On the podium, X replays or leaves the room for a guest.
- The game supports Brazilian Portuguese, US English, and Spanish from Spain. The flag on the home screen opens the three flags (`src/ui/language.js`), which close by themselves after 5 seconds, and the choice is saved on the device. Before a choice, the game uses the first supported browser language or falls back to English. Keep all three versions short and easy for a child to understand.
- Each local HUD shows notices below the mirror or at the top of its half. Wrong way takes priority over the two seconds of final lap text measured in race time.

## Cups

- After the heroes, Up or Down switches between Quick race and Cup. A starts the selected card. B returns to the heroes. In a room only the host chooses. Guests see the mode, selection and numbered picks live. Watching keeps their own settings intact.
- The device remembers the mode, cup, complete My Cup and quick track separately. A cup previews its first track. The pictures load when the picker opens.
- A builds an empty My Cup. X replaces a complete one. Left and right move, A or a tap adds or removes the track, and B undoes the last pick. B with none left cancels. The fourth pick saves the cup.
- A advances from times to points, then to the next race or final podium. B at the table, the leave button on the pause panel, and Back while a later race is loading ask before ending a cup. Continue has focus. A or B stays. Move to the second button and press A, or tap it, to leave. The keyboard uses arrows, Enter and Esc. Dismissing the question over the pause panel keeps the race paused. On the podium A returns to the heroes and X repeats the cup.
- In a room the table shows 15 seconds until the next race or podium. The host can press A early. B asks the host to end the cup for everyone or a guest to leave the room. Only the host repeats or returns everyone to the heroes.
- The keyboard uses arrows, Enter for A, Esc for B and R for X. Either player can navigate in duo.

## Files

| Path | Contents |
|---|---|
| `src/i18n/` | Portuguese, English, and Spanish dictionaries, locale-aware formatting, and live language changes for HTML and game screens |
| `src/controls.js`, `src/tilt.js` | Keyboard, mouse, controller, touch, and tilt sensor |
| `style.css` | The look of every screen. All buttons share one recipe, at the top of the file: choose a size (plain, `large`, `card`) and a `--face` from the palette, and never give a button its own shadow, border or color. Windows share one recipe too: a `panel window` with a `header`, the content and one row of `buttons`. The way back is always the `back icon` arrow, in the left corner of the header or of the screen |
| `src/ui/menu.js` | The hero menu. With one player on the device, the kart fills the empty `#stage` element between the arrows, and `frameOnStage` in `src/race/camera.js` aims the camera at it, so the layout in `style.css` alone decides where the hero appears and how large. Confirmation waits for the selected hero to download. Changing heroes cancels it. A confirmed hero turns to the player and celebrates with voice and arm, and only counts as ready when that ends (`readyPlayers`), alone, as a duo and in a room. Choices lock when an online start is committed or an offline race is loading. Removing the showcases ends celebrations. In a room, the list of players takes the right side |
| `src/ui/tracks.js` | The track screen. Its cards keep their size and scroll sideways, with no scroll bar, to keep the chosen one in the middle |
| `src/ui/opening.js` | The opening. The wheel of the logo arrives and leaves the letters behind, a circle opens the menu and the logo flies to its place there. It plays each time the game opens, except when a reload returns to a room, and it takes two presses to skip it: the first one lets the sound out, where the browser was holding it, and shows how to skip |
| `src/ui/options.js`, `src/ui/navigation.js`, `src/ui/code-slots.js` | Controller options, directional button selection, and the six slots for typing a room code with a controller |
| `src/ui/entry.js` | The first window, which asks whether to play alone, as a duo or online |
| `src/ui/top-bar.js` | The single button that opens the sound, screen, help and pause buttons during a race |
| `src/ui/fps.js` | A frame counter for testing on real devices, shown with `?fps` in the address: now, the average and the slowest half second of the race, and what a picture cost in the test of the first loading |
| `src/draw/frame-rate.js`, `src/draw/frame-rate-test.js` | 30 or 60 frames per second. The first loading of a device measures a full start grid and keeps the result. The button at the top of the hero menu and in the controller options changes it, and the choice of the player always wins. It never changes during a race |
| `src/ui/portrait.js` | Each character's face, photographed from its 3D model on idle menu frames, with a white flash that makes it the same on every track |
| `src/ui/arrivals.js` | The loading screen before a race. Like the first one of the game, it shows the logo over a bar with the percentage. The logo of the first one stands where the opening will bring its wheel. After eight seconds without progress the race curtain explains the wait. Only offline, Back appears with Esc and B hints. It returns to the same track selection before the first race, or asks before leaving between cup races |
| `src/ui/results.js` | Race times and cup standings in one window |
| `src/ui/podium.js` | The podium, which stands on the race's own track just past the start line, with the gate behind it. Every track has its own model, with the same shape (see [the decisions](../../../docs/decisions/podium.md)) |
| `src/ui/` | Menu, track selection, duo setup, podium, and help |
| `public/brand/`, `public/manifest.webmanifest` | The logo, which takes the place of the game's name on every screen, and what a device needs to install the game |

The logo and the app icons are drawn by code, and `public/cover.jpg` is shown when the page is shared.

## Checking

- Check desktop, landscape phone (844×390) and portrait tablet (744×1133) by resizing the window, in the three languages.
- Use an emulator, one at a time, only for touch, the tilt sensor or the on-screen keyboard.
- Check every screen with a controller too: nobody on a sofa should need a mouse.
