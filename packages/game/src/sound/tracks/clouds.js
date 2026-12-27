import { createInstruments, expandSteps } from './instruments.js';

// The cloud track has a bouncy classic video game feel.
// Jumping bass, offbeat chords, and a syncopated melody in G major. 16 steps per bar.
const G = [31, 59, 62, 67], E7 = [28, 56, 62, 64], Am = [33, 57, 60, 64], D7 = [26, 57, 60, 66], Em = [28, 55, 59, 64];
const C = [36, 55, 60, 64], Cm = [36, 55, 60, 63], A7 = [33, 55, 61, 64], B7 = [35, 57, 63, 66], SCARE = [37, 55, 58, 64], G_D = [26, 59, 62, 67];

// Each bar gives [chords, melody]. Use one chord or two half-bar chords. Melody pairs are [note, duration], with 0 for a rest.
const THEME = [
  [[G], [[74, 2], [0, 1], [71, 1], [74, 2], [76, 2], [0, 2], [79, 2], [78, 2], [76, 2]]],
  [[E7], [[74, 2], [0, 1], [71, 1], [68, 2], [71, 2], [76, 4], [0, 4]]],
  [[Am], [[72, 2], [0, 1], [69, 1], [72, 2], [74, 2], [0, 2], [76, 2], [75, 2], [76, 2]]],
  [[D7], [[78, 2], [76, 2], [74, 2], [72, 2], [69, 4], [0, 2], [73, 2]]],
  [[G], [[74, 2], [0, 1], [71, 1], [74, 2], [76, 2], [0, 2], [79, 2], [81, 2], [79, 2]]],
  [[Em], [[83, 3], [81, 1], [79, 2], [76, 2], [79, 4], [0, 4]]],
];
const LAP = [
  [[Am, D7], [[72, 2], [76, 2], [0, 1], [81, 1], [79, 2], [78, 2], [74, 2], [0, 1], [72, 1], [69, 2]]],
  [[G], [[67, 2], [0, 2], [71, 2], [74, 2], [79, 2], [0, 2], [79, 2], [0, 2]]],
];
const OUTRO = [
  [[Am, D7], [[81, 2], [0, 1], [79, 1], [76, 2], [72, 2], [78, 2], [0, 1], [81, 1], [84, 2], [81, 2]]],
  [[G], [[79, 2], [0, 2], [74, 2], [76, 2], [79, 2], [0, 6]]],
];
const BRIDGE = [
  [[C], [[76, 3], [79, 3], [76, 2], [84, 4], [83, 2], [79, 2]]],
  [[Cm], [[75, 3], [79, 3], [75, 2], [84, 4], [82, 2], [79, 2]]],
  [[G], [[83, 2], [0, 1], [79, 1], [74, 2], [79, 2], [83, 4], [0, 4]]],
  [[E7], [[80, 2], [0, 1], [76, 1], [71, 2], [76, 2], [80, 4], [0, 4]]],
  [[A7], [[81, 1], [81, 1], [0, 2], [79, 2], [76, 2], [73, 2], [76, 2], [79, 4]]],
  [[A7], [[81, 1], [81, 1], [0, 2], [79, 2], [76, 2], [73, 2], [0, 2], [76, 2], [0, 2]]],
  [[D7], [[74, 2], [76, 2], [78, 2], [81, 2], [84, 4], [81, 4]]],
  [[D7], [[78, 2], [0, 2], [78, 1], [78, 1], [0, 2], [78, 2], [76, 2], [74, 2], [73, 2]]],
];
const ADVENTURE = [
  [[Em], [[76, 2], [76, 2], [0, 2], [79, 2], [0, 2], [76, 2], [74, 2], [76, 2]]],
  [[B7], [[75, 2], [75, 2], [0, 2], [78, 2], [0, 2], [75, 2], [71, 4]]],
  [[Em], [[76, 2], [76, 2], [0, 2], [79, 2], [0, 2], [83, 2], [81, 2], [79, 2]]],
  [[A7], [[81, 6], [79, 2], [76, 2], [73, 2], [0, 4]]],
  [[C], [[72, 2], [76, 2], [79, 2], [84, 2], [0, 2], [83, 2], [81, 2], [79, 2]]],
  [[SCARE], [[73, 2], [76, 2], [79, 2], [82, 2], [0, 2], [81, 2], [79, 2], [76, 2]]],
  [[G_D], [[74, 2], [79, 2], [83, 2], [86, 2], [0, 2], [83, 2], [79, 4]]],
  [[D7], [[78, 1], [78, 1], [0, 2], [78, 2], [0, 2], [74, 2], [76, 2], [78, 2], [0, 2]]],
];
const MUSIC = [...THEME, ...LAP, ...THEME, ...OUTRO, ...BRIDGE, ...THEME, ...OUTRO, ...ADVENTURE];
const NOTES = expandSteps(MUSIC.map(([, m]) => m));
const SWAY = 0.3; // Delay on the offbeats gives the rhythm its bounce.

const VOLUME = 0.67; // Matches the other tracks' volume on a tablet speaker.

export const STEP = 0.108; // Seconds at normal tempo.
export const BAR_LENGTH = 16;
export function create(ctx, exit) {
  const { note, kick, collision, sweet, bass } = createInstruments(ctx, exit, VOLUME);

  // The final lap is faster, a whole tone higher, and adds more shaker.
  return function playStep(start, dur, n, tempo) {
    const step = n % NOTES.length, p = step % 16, barLength = step >> 4, [chords] = MUSIC[barLength];
    const [low, ...notes] = chords[chords.length > 1 && p >= 8 ? 1 : 0], runner = tempo > 1.05, pitch = runner ? 2 : 0;
    const t = start + (p % 4 === 2 ? dur * SWAY : p % 4 === 3 ? dur * SWAY * 0.5 : 0);

    // The bass jumps between the root, fifth, and octave.
    const hop = { 0: 0, 4: 7, 6: 12, 8: 0, 12: 7, 14: 12 }[p];
    if (hop !== undefined) {
      // The diminished surprise chord needs a lowered fifth.
      const jump = chords[0] === SCARE && hop === 7 ? 6 : hop;
      note('triangle', low + jump + (low < 30 ? 12 : 0) + pitch, t, dur * (p % 4 ? 0.9 : 1.5), 0.26, bass);
    }
    // Short chords on the offbeats.
    if (p % 4 === 2) notes.forEach((k) => note('triangle', k + pitch, t, dur * 0.8, 0.05, bass));

    if (p === 0 || p === 8 || (p === 10 && barLength % 2)) kick(t, 0.3);
    if (p === 4 || p === 12) collision(t, 'bandpass', 1900, 0.09, 0.17);
    if (barLength % 8 === 7 && p > 12) collision(t, 'bandpass', 1900, 0.06, 0.1); // A short fill.
    if (p % 4 === 2) collision(t, 'highpass', 6500, 0.045, 0.07);
    else if (runner && p % 2) collision(t, 'highpass', 6500, 0.025, 0.035);

    const m = NOTES[step];
    if (!m?.key) return;
    const duration = dur * (m.duration > 2 ? m.duration - 0.5 : m.duration * 0.72);
    note('narrow', m.key + pitch, t, duration, 0.15, sweet);
    // The second voice plays the chord tone just below the melody.
    const below = notes.flatMap((k) => [k, k + 12, k + 24]).filter((k) => k <= m.key - 3).sort((a, b) => b - a)[0];
    if (below) note('narrow', below + pitch, t, duration, 0.055, sweet);
    // A little bell doubles the melody in the second half.
    if (barLength >= 16 && barLength < 32) note('sine', m.key + 12 + pitch, t, duration * 0.6, 0.04, sweet);
  };
}
