import clouds from './tracks/clouds.js';
import candy from './tracks/candy.js';
import blocks from './tracks/blocks.js';
import northPole from './tracks/north-pole.js';
import stars from './tracks/stars.js';
import motherboard from './tracks/motherboard.js';
import waterfalls from './tracks/waterfalls.js';
import mushrooms from './tracks/mushrooms.js';
import { JINGLES, arrival, comet, happy, menu, sad } from './themes.js';
import { createBand, hasInstruments, prepareInstruments } from './band/band.js';

const TRACK_MUSIC = { clouds, candy, blocks, northPole, stars, motherboard, waterfalls, mushrooms }; // Each track's song uses its ID as the key.
const THEMES = { menu, comet, happy, sad, arrival, ...TRACK_MUSIC };
// Track previews use separate themes: they play the calm opening, and the race goes straight to the full band.
for (const [id, song] of Object.entries(TRACK_MUSIC)) THEMES[`preview-${id}`] = song;
const ALL_INSTRUMENTS = [...new Set([...Object.values(JINGLES), ...Object.values(THEMES)].flatMap((song) => song.instruments))];
const OPENING_INSTRUMENTS = [...new Set([...JINGLES.opening.instruments, ...menu.instruments])];
const FINAL_LAP_KEY = 2; // Semitones that the music goes up on the last lap.
const AHEAD = 0.6; // Seconds of music that are always ready, so that a screen that stops for a moment does not stop the band.

export function createMusic(ctx, destination) {
  const band = createBand(ctx, destination);
  let next = 0, currentTheme = '', quietUntil = 0, finalLap = false; // `next` is when the next step plays, in audio time.
  const stepByTheme = {}; // Current step for each theme.
  let coming = []; // The steps that are ready but did not start yet.
  const opening = (theme) => (theme in TRACK_MUSIC ? THEMES[theme].loopStart : 0);

  function playStep(song, step, t, dur, { up = 0, last = false } = {}) {
    return (song.events[step] ?? []).filter((note) => last || !note.last).map((note) => band(note.instrument, note.key + up, t + note.late * dur, note.length * dur, note.volume * song.volume, note.bend));
  }
  // Another piece starts now, so the steps that did not start yet go back to their song.
  function takeBack() {
    coming = coming.filter(({ at }) => at > ctx.currentTime);
    if (!coming.length) return;
    const [{ at, theme, step }] = coming;
    for (const { notes } of coming) for (const cancel of notes) cancel();
    coming = [];
    next = at;
    stepByTheme[theme] = step;
  }
  return {
    // Runs on every frame, even in silence, so that everything is ready before a race: the current theme first.
    prepare(theme) {
      if (!theme || prepareInstruments(THEMES[theme].instruments)) prepareInstruments(ALL_INSTRUMENTS);
    },
    prepareOpening: () => prepareInstruments(OPENING_INSTRUMENTS),
    // Schedules the next notes. Each theme starts at the beginning, but race music
    // resumes where it left off after the comet theme or a pause. The first call to the last lap brings the chorus.
    play(tempo, theme) {
      const song = THEMES[theme], until = ctx.currentTime + AHEAD;
      if (theme !== currentTheme) {
        takeBack();
        if (!(theme in TRACK_MUSIC)) delete stepByTheme[theme];
        if (!(theme in TRACK_MUSIC) && theme !== 'comet') {
          for (const id in TRACK_MUSIC) delete stepByTheme[id];
          finalLap = false;
        }
        currentTheme = theme;
      }
      const ready = hasInstruments(song.instruments);
      if (!ready || next < ctx.currentTime - 0.3) this.stopPlaying();
      if (!ready) return;
      const dur = song.step / tempo, last = theme in TRACK_MUSIC && tempo > 1;
      coming = coming.filter(({ at }) => at > ctx.currentTime);
      for (; next < until; next += dur) {
        const step = stepByTheme[theme] ?? opening(theme);
        coming.push({ at: next, theme, step, notes: playStep(song, step, next, dur, { up: last ? FINAL_LAP_KEY : 0, last }) });
        stepByTheme[theme] = step + 1 === song.length ? song.loopStart : step + 1;
      }
    },
    // Resume at the start of the bar.
    stopPlaying() {
      takeBack();
      next = Math.max(quietUntil, ctx.currentTime + 0.05);
      for (const t in stepByTheme) stepByTheme[t] -= stepByTheme[t] % THEMES[t].bar;
    },
    // Plays a short piece now, in the key of the race music when it belongs to a lap. One that is late starts from the middle.
    playJingle(name, elapsed = 0) {
      const song = JINGLES[name];
      if (!hasInstruments(song.instruments)) return;
      const start = ctx.currentTime + 0.02 - elapsed, race = TRACK_MUSIC[currentTheme], tonic = name === 'lastLap' && race ? race.key + FINAL_LAP_KEY : race && name === 'lap' ? race.key : song.key;
      const up = ((tonic - song.key + 5) % 12 + 12) % 12 - 5; // The closest way to that key.
      for (let step = Math.ceil(elapsed / song.step); step < song.length; step++) playStep(song, step, start + step * song.step, song.step, { up });
      if (song.interrupt) {
        quietUntil = start + song.length * song.step;
        this.stopPlaying();
      }
      if (name === 'lastLap' && race && !finalLap) {
        stepByTheme[currentTheme] = race.chorusStart;
        finalLap = true;
      }
    },
  };
}
