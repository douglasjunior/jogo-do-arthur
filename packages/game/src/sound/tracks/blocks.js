import { createInstruments, expandSteps, PIANO, WOOD } from './instruments.js';

// Arthur's track uses calm, echoing piano and a light beat for racing through the block world.
// F major, 16 steps per bar.
const F = [29, 57, 60, 64], C_E = [28, 55, 60, 62], Dm = [26, 57, 60, 65], Bb = [34, 58, 62, 65], C = [36, 55, 60, 64];
const Am = [33, 57, 60, 64], Gm = [31, 58, 62, 65];

// Each bar gives [chord, melody]. Melody pairs are [note, duration], with 0 for a rest.
const MUSIC = [
  // Starts with plenty of space between notes.
  [F, [[0, 2], [69, 2], [72, 4], [76, 4], [72, 4]]],
  [C_E, [[67, 6], [0, 2], [72, 2], [74, 6]]],
  [Dm, [[0, 2], [69, 2], [74, 4], [77, 4], [76, 4]]],
  [Bb, [[74, 8], [0, 2], [72, 2], [70, 4]]],
  [F, [[0, 2], [69, 2], [72, 4], [76, 4], [79, 4]]],
  [C_E, [[79, 6], [0, 2], [76, 2], [72, 6]]],
  [Bb, [[0, 2], [74, 2], [77, 4], [74, 4], [72, 4]]],
  [C, [[67, 6], [69, 2], [72, 8]]],
  // The tune descends from high notes.
  [F, [[81, 4], [79, 2], [76, 2], [72, 4], [0, 4]]],
  [C_E, [[79, 4], [76, 2], [74, 2], [72, 4], [67, 4]]],
  [Dm, [[77, 4], [76, 2], [74, 2], [69, 4], [0, 4]]],
  [Bb, [[74, 2], [77, 2], [81, 4], [79, 4], [77, 4]]],
  [F, [[76, 6], [72, 2], [69, 4], [72, 4]]],
  [C_E, [[74, 6], [72, 2], [67, 8]]],
  [Bb, [[70, 2], [74, 2], [77, 4], [81, 4], [79, 4]]],
  [C, [[76, 4], [74, 4], [72, 8]]],
  // A more mysterious section, like being inside a cave.
  [Dm, [[0, 2], [74, 2], [77, 2], [81, 2], [84, 4], [81, 4]]],
  [Am, [[84, 4], [81, 4], [76, 8]]],
  [Bb, [[0, 2], [74, 2], [77, 2], [82, 2], [81, 4], [77, 4]]],
  [F, [[81, 6], [79, 2], [76, 8]]],
  [Gm, [[0, 2], [74, 2], [79, 2], [82, 2], [81, 4], [79, 4]]],
  [Dm, [[77, 6], [76, 2], [74, 8]]],
  [Bb, [[74, 4], [77, 4], [82, 4], [81, 4]]],
  [C, [[79, 6], [76, 2], [72, 4], [0, 4]]],
];
const NOTES = expandSteps(MUSIC.map(([, m]) => m));
const RIPPLE = { 2: 0, 4: 1, 6: 2, 10: 1, 12: 2, 14: 1 }; // Maps a step to the chord tone played by the piano.
const VOLUME = 0.46; // Matches the other tracks' volume on a tablet speaker.

export const STEP = 0.128; // Seconds at normal tempo.
export const BAR_LENGTH = 16;
export function create(ctx, exit) {
  const { note, touch, kick, collision, sweet, bass, echo } = createInstruments(ctx, exit, VOLUME);
  // The final lap is faster, a whole tone higher, and has a tighter beat.
  return function playStep(t, dur, n, tempo) {
    const step = n % NOTES.length, p = step % 16, barLength = step >> 4, [low, ...notes] = MUSIC[barLength][0];
    const runner = tempo > 1.05, pitch = runner ? 2 : 0, cave = barLength >= 16;
    if (p === 0) {
      touch(PIANO, low + 12 + pitch, t, dur * 15, 0.26, bass);
      notes.forEach((k) => note('sine', k + pitch, t, dur * 14, 0.035, bass)); // A pad underneath the other parts.
    }
    if (p === 8 || p === 11) touch(PIANO, low + (p === 8 ? 12 : 19) + pitch, t, dur * 5, 0.17, bass);
    if (p in RIPPLE) touch(PIANO, notes[RIPPLE[p]] + pitch, t, dur * 6, 0.06, echo);

    if (p % 8 === 0 || p === 14) kick(t, p ? 0.17 : 0.26);
    if (p % 8 === 4) collision(t, 'bandpass', 1500, 0.07, 0.09);
    if (runner ? p % 2 === 0 : p % 4 === 2) collision(t, 'highpass', 6500, 0.035, 0.035);
    // Small wooden taps sound like blocks being placed.
    if (p === 3 || p === 6 || (p === 13 && barLength % 2)) touch(WOOD, 72 + (p === 6 ? 5 : 0) + pitch, t, 0.06, 0.08);

    const m = NOTES[step];
    if (!m?.key) return;
    touch(PIANO, m.key + pitch, t, Math.max(0.5, dur * m.duration * 1.5), 0.24, echo);
    if (cave) touch(PIANO, m.key - 12 + pitch, t, dur * m.duration * 1.4, 0.08, echo);
    else if (barLength >= 8) note('triangle', m.key + pitch, t, dur * m.duration * 0.9, 0.035, sweet);
  };
}
