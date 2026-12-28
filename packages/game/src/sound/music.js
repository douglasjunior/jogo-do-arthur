import * as clouds from './tracks/clouds.js';
import * as candy from './tracks/candy.js';
import * as blocks from './tracks/blocks.js';
import * as northPole from './tracks/north-pole.js';
import * as stars from './tracks/stars.js';
import * as motherboard from './tracks/motherboard.js';
import * as arrival from './arrival.js';
import { expandSteps, freq } from './tracks/instruments.js';

const TRACK_MUSIC = { clouds, candy, blocks, northPole, stars, motherboard }; // Each track's theme uses its ID as the key.

// Original music played note by note. The menu theme uses bass, guitar, melody, and light percussion.
// The race themes live in the tracks folder.
// Time is counted in steps, 16 per bar.
const STEP = 0.125; // Seconds at normal tempo.

// One chord per bar, [bass, ...notes] in MIDI note numbers. 60 is middle C.
const C = [36, 55, 60, 64], Am = [33, 57, 60, 64], F = [29, 57, 60, 65], G = [31, 55, 59, 62];
const Em = [28, 55, 59, 64], Dm = [38, 57, 62, 65];
const CHORDS = [C, Am, F, G, C, Em, F, G, Am, F, C, G, Dm, Am, F, G];

// One bar of melody per row, with [note, duration in steps]. Zero is a rest.
const MELODY = expandSteps([
  [[64, 3], [67, 3], [69, 2], [67, 4], [64, 2], [62, 2]],
  [[60, 3], [62, 3], [64, 2], [57, 6], [0, 2]],
  [[57, 3], [60, 3], [62, 2], [65, 4], [64, 2], [62, 2]],
  [[62, 3], [64, 3], [62, 2], [59, 6], [0, 2]],
  [[64, 3], [67, 3], [69, 2], [72, 4], [69, 2], [67, 2]],
  [[67, 3], [64, 3], [62, 2], [64, 6], [0, 2]],
  [[65, 3], [69, 3], [67, 2], [65, 2], [64, 2], [62, 2], [60, 2]],
  [[62, 6], [59, 2], [62, 4], [0, 4]],
  [[0, 2], [69, 2], [69, 2], [67, 2], [64, 4], [60, 4]],
  [[0, 2], [69, 2], [69, 2], [67, 2], [65, 4], [60, 4]],
  [[0, 2], [67, 2], [67, 2], [64, 2], [62, 2], [64, 2], [67, 4]],
  [[62, 2], [64, 2], [67, 2], [71, 2], [69, 4], [67, 4]],
  [[65, 3], [69, 3], [74, 2], [72, 4], [69, 4]],
  [[64, 3], [69, 3], [72, 2], [69, 4], [64, 4]],
  [[69, 2], [67, 2], [65, 2], [64, 2], [65, 4], [69, 4]],
  [[67, 6], [69, 2], [71, 4], [0, 4]],
]);

// Four brisk comet bars with a bright arpeggio and kick on every beat.
const CHORDS_COMET = [[29, 65, 69, 72], [31, 67, 71, 74], [33, 69, 72, 76], [36, 67, 72, 76]];
const MELODY_COMET = [
  [72, 0, 72, 69, 0, 72, 0, 77, 0, 76, 0, 72, 74, 0, 72, 0],
  [74, 0, 74, 71, 0, 74, 0, 79, 0, 77, 0, 74, 76, 0, 74, 0],
  [76, 0, 76, 72, 0, 76, 0, 81, 0, 79, 0, 76, 77, 0, 76, 0],
  [79, 0, 76, 0, 79, 0, 76, 79, 0, 81, 0, 79, 76, 74, 72, 0],
].flat();
const ARPEGGIO = [0, 1, 2, 3, 2, 1, 2, 3]; // Index 3 is the first chord tone one octave up.

// The happy podium theme is a bouncy march. The sad theme slowly rolls through each chord.
const HAPPY = {
  chords: [C, F, G, C, Am, F, G, C],
  melody: expandSteps([
    [[67, 2], [67, 1], [67, 1], [72, 4], [76, 2], [74, 2], [72, 4]],
    [[69, 2], [69, 1], [69, 1], [72, 4], [77, 2], [76, 2], [74, 4]],
    [[71, 2], [71, 1], [71, 1], [74, 4], [74, 2], [76, 2], [77, 2], [74, 2]],
    [[76, 2], [72, 2], [67, 2], [72, 2], [76, 6], [0, 2]],
    [[72, 3], [69, 3], [72, 2], [76, 4], [72, 4]],
    [[77, 3], [72, 3], [69, 2], [72, 4], [77, 4]],
    [[74, 2], [74, 1], [74, 1], [79, 4], [77, 2], [74, 2], [71, 4]],
    [[72, 2], [67, 1], [67, 1], [72, 2], [76, 2], [72, 6], [0, 2]],
  ]),
};
const SAD = {
  chords: [Am, Dm, Em, Am],
  melody: expandSteps([
    [[69, 4], [67, 2], [65, 2], [64, 8]],
    [[65, 4], [64, 2], [62, 2], [57, 8]],
    [[59, 4], [60, 2], [62, 2], [64, 8]],
    [[60, 4], [59, 4], [57, 8]],
  ]),
};

const GROOVE = [0, 3, 6, 10, 12]; // Steps on which the guitar plays.
const LOW = { 0: 0, 6: 0, 8: 7, 14: 12 }; // Maps each step to an offset from its chord tone.

export function createMusic(ctx, destination) {
  // The filter softens tiring high frequencies.
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 2400;
  filter.connect(destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.1, ctx.sampleRate), data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  let next = 0, currentTheme = '';
  const stepByTheme = {}; // Current step for each theme.

  function sound(kind, f, t, duration, vol, attack = 0.012) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = kind;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0005, t + attack + duration);
    o.connect(g).connect(filter);
    o.start(t);
    o.stop(t + attack + duration + 0.02);
    return o;
  }
  function shaker(t, vol) {
    const b = ctx.createBufferSource(), g = ctx.createGain(), treble = ctx.createBiquadFilter();
    b.buffer = noise;
    treble.type = 'highpass';
    treble.frequency.value = 5000;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05);
    b.connect(treble).connect(g).connect(destination);
    b.start(t);
    b.stop(t + 0.07);
  }
  function playMenuStep(t, dur, step) {
    const p = step % 16, barLength = Math.floor(step / 16) % 16, repeatPass = Math.floor(step / 256) % 2;
    const [bass, ...notes] = CHORDS[barLength];
    if (p in LOW) sound('triangle', freq(bass + LOW[p]), t, dur * 3.2, 0.3);
    if (GROOVE.includes(p)) notes.forEach((n, i) => sound('triangle', freq(n), t + i * 0.012, dur * 2.2, 0.045));
    if (p % 8 === 0) sound('sine', 95, t, 0.13, 0.32, 0.004).frequency.exponentialRampToValueAtTime(42, t + 0.12);
    if (p % 4 === 2) shaker(t, 0.05);
    else if (p % 8 === 4) shaker(t, 0.1);
    const note = MELODY[step % 256];
    if (!note?.key) return;
    // On the repeat, the melody switches from flute to marimba.
    if (repeatPass) {
      sound('sine', freq(note.key), t, 0.42, 0.2, 0.004);
      sound('sine', freq(note.key) * 4, t, 0.09, 0.035, 0.002);
    } else {
      sound('triangle', freq(note.key), t, dur * note.duration * 1.1, 0.15, 0.03);
      sound('sine', freq(note.key - 12), t, dur * note.duration * 1.1, 0.06, 0.03);
    }
  }

  function playCometStep(t, dur, n) {
    const p = n % 16, [bass, ...notes] = CHORDS_COMET[Math.floor(n / 16) % 4];
    const a = ARPEGGIO[p % 8], note = MELODY_COMET[n % 64];
    sound('sine', freq(a === 3 ? notes[0] + 12 : notes[a]), t, 0.13, 0.075, 0.004);
    if (p % 2 === 0) sound('triangle', freq(bass + (p % 4 ? 12 : 0)), t, dur * 1.7, 0.3);
    if (p % 4 === 0) sound('sine', 110, t, 0.12, 0.36, 0.004).frequency.exponentialRampToValueAtTime(42, t + 0.11);
    if (p % 4 === 2) shaker(t, 0.12);
    if (!note) return;
    sound('triangle', freq(note), t, dur * 1.9, 0.17);
    sound('triangle', freq(note) * 1.006, t, dur * 1.9, 0.08);
  }

  function playHappyStep(t, dur, n) {
    const p = n % 16, [bass, ...notes] = HAPPY.chords[Math.floor(n / 16) % 8], note = HAPPY.melody[n % 128];
    if (p % 8 === 0) sound('triangle', freq(bass), t, dur * 2.4, 0.32);
    if (p % 8 === 4) sound('triangle', freq(bass + 7), t, dur * 2.4, 0.28);
    if (p % 4 === 2) { notes.forEach((k) => sound('triangle', freq(k), t, dur * 1.3, 0.055)); shaker(t, 0.1); }
    if (p % 4 === 0) sound('sine', 100, t, 0.12, 0.3, 0.004).frequency.exponentialRampToValueAtTime(42, t + 0.11);
    if (!note?.key) return;
    sound('triangle', freq(note.key), t, dur * note.duration, 0.17);
    sound('triangle', freq(note.key - 12), t, dur * note.duration, 0.08);
  }
  function playSadStep(t, dur, n) {
    const p = n % 16, [bass, ...notes] = SAD.chords[Math.floor(n / 16) % 4], note = SAD.melody[n % 64];
    if (p === 0) sound('triangle', freq(bass + 12), t, dur * 13, 0.2, 0.04);
    if (p % 4 === 2) sound('sine', freq(notes[(p >> 2) % 3]), t, dur * 5, 0.09, 0.02);
    if (note?.key) sound('triangle', freq(note.key), t, dur * note.duration * 1.2, 0.17, 0.05);
  }
  const THEMES = {
    menu: { overlaps: playMenuStep, step: STEP },
    comet: { overlaps: playCometStep, step: STEP },
    happy: { overlaps: playHappyStep, step: 0.115 },
    sad: { overlaps: playSadStep, step: 0.19 },
    arrival: { overlaps: arrival.create(ctx, destination), step: arrival.STEP },
  };
  // Track previews use separate themes so the race music can start from the beginning.
  for (const [id, m] of Object.entries(TRACK_MUSIC)) THEMES[id] = THEMES[`preview-${id}`] = { overlaps: m.create(ctx, destination), step: m.STEP, barLength: m.BAR_LENGTH };

  return {
    // Schedule notes up to the requested time. Each theme starts at the beginning, but race music
    // resumes where it left off after the comet theme or a pause.
    play(until, tempo, theme) {
      if (theme !== currentTheme) {
        if (!(theme in TRACK_MUSIC)) stepByTheme[theme] = 0;
        if (!(theme in TRACK_MUSIC) && theme !== 'comet') for (const id in TRACK_MUSIC) stepByTheme[id] = 0;
        currentTheme = theme;
      }
      if (next < ctx.currentTime - 0.3) this.stopPlaying();
      const { overlaps, step } = THEMES[theme], dur = step / tempo;
      for (; next < until; next += dur) {
        stepByTheme[theme] = (stepByTheme[theme] ?? 0) + 1;
        overlaps(next, dur, stepByTheme[theme] - 1, tempo);
      }
    },
    // Resume at the start of the bar.
    stopPlaying() {
      next = ctx.currentTime + 0.05;
      for (const t in stepByTheme) stepByTheme[t] -= stepByTheme[t] % (THEMES[t].barLength ?? 16);
    },
  };
}
