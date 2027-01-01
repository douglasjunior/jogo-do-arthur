---
name: sounds
description: >
  Music, engines, effects and hero voices, and how sounds are made and checked, since Claude cannot hear. Use when changing `src/sound/`, composing a song, or making, correcting or judging any sound or voice.
---

# Sounds

Paths are relative to `packages/game`.

| Path | Contents |
|---|---|
| `src/sound/` | Engine sounds, effects, and music |
| `src/sound/band/`, `src/sound/tracks/`, `src/sound/themes.js` | The instruments, the player and the songs (see below) |
| `src/sound/opening.js` | The sounds of the logo arriving when the game opens |
| `src/sound/voices.js`, `src/sound/voices/` | What a hero shouts when they get hit, and how they cheer when they hit someone or the player confirms them in the menu. There are two sounds of each, named `<hero id>-win1.mp3` and `<hero id>-hurt1.mp3`. `art/voices.py` levels their loudness. See [the decisions](../../../docs/decisions/voices.md) |
| `src/sound/releases.js` | The sounds of dropping a web or trap box, deploying an orbit, and turning into a giant or a comet |
| `src/sound/ground.js` | The curb and the grass under the tires, and the squeal when they slip |
| `src/sound/nearby.js`, `src/sound/rival-engines.js`, `src/sound/distance.js` | Sounds that powers make while they last, the engines of the other karts, and how loud each is from where the players are |

Code generates all the music and sounds. The only audio files are the voices of the heroes.

The game has a single `AudioContext`, created in `sound.js` and handed to PlayCanvas by `src/sound/manager.js`. Never let PlayCanvas create its own.

The sound of the engines is made in `engine-synth.js` and driven by `engine-drive.js` (gears, revolutions). `engine.js` records it when the game opens and plays the loops in the race, while the opening of the game uses the synthesizer directly. A change to the synthesizer therefore reaches both. Change pitch and volume through the audio parameters with a short glide, because the setters of PlayCanvas jump and the steps are heard at 30 updates per second.

The live synthesizer and the race loops share `playerWind` for the local kart. Wind stays quiet below half speed and rises through turbo. Keep the motor mix separate. Rivals only use the wind layer for the rocket jet.

## Music

- `src/sound/band/` is the band. `instruments.js` draws every instrument by code as short samples, `score.js` turns written music into notes, and `band.js` plays them through one shared reverb. All samples are drawn in the menu, one per frame, so that the music starts with the green light.
- An instrument with an `amp` is drawn nearly clean, and everything on the same `bus` plays through one live amplifier in `band.js`. Repeated values in `keys` are variants of one note, played in turn. In a melody, `C5^2` bends up into the note from two semitones below.
- Judge a song by what the browser plays. A render made outside it may differ, for example because Web Audio reads the Q of low-pass and high-pass filters in decibels.
- Each track has its own song in `src/sound/tracks/`, named after the track ID in kebab-case. The menu, comet, podium, arrival and short fanfares are in `src/sound/themes.js`.
- **Race music is fast from the first note.** A song may open calmly, but only the track selection plays that opening (`loopFrom` marks where it ends). From there on, no section goes without drums, not even the softer ones.
- **A race song runs from 133 to 150 beats per minute**, which is a `step` from 0.113 down to 0.100 (a beat has four steps, so the tempo is 15 / `step`). The drums push every beat. A half-time beat or long held chords make a song feel slow even inside this range.
- **A reference gives the style, never the tempo.** Film music is often near 95, too still for a race. Whoever asks for a song writes the range above in the request, and checks `step` and the drums before the family listens.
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
