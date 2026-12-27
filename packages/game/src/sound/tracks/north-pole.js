import { createInstruments, expandSteps, BELL, PIANO } from './instruments.js';

// The North Pole theme sounds like Christmas, with steady sleigh bells, small bells in the melody, and large bells behind them.
// D major, 16 steps per bar.
const D = [38, 57, 62, 66], Bm = [35, 59, 62, 66], G = [31, 59, 62, 67], A7 = [33, 55, 61, 64], Em = [28, 59, 64, 67];
const Fs7 = [30, 58, 61, 64], E7 = [28, 56, 62, 64], Gm = [31, 58, 62, 67];

// Each bar gives [chords, melody]. Use one chord or two half-bar chords. Melody pairs are [note, duration], with 0 for a rest.
const SLEIGH = [
  [[D], [[78, 2], [74, 2], [78, 2], [79, 2], [81, 4], [74, 4]]],
  [[Bm], [[83, 2], [81, 2], [78, 2], [74, 2], [78, 8]]],
  [[G], [[79, 2], [74, 2], [79, 2], [81, 2], [83, 4], [79, 4]]],
  [[A7], [[81, 2], [79, 2], [76, 2], [73, 2], [76, 6], [0, 2]]],
  [[D], [[78, 2], [74, 2], [78, 2], [79, 2], [81, 4], [86, 4]]],
  [[Fs7, Bm], [[85, 2], [82, 2], [78, 2], [82, 2], [83, 4], [78, 4]]],
  [[Em, A7], [[79, 2], [83, 2], [88, 2], [86, 2], [85, 2], [81, 2], [79, 2], [76, 2]]],
  [[D], [[74, 4], [81, 2], [78, 2], [74, 4], [0, 4]]],
];
const NORTHERN_LIGHTS = [
  [[G], [[83, 6], [81, 2], [79, 4], [74, 4]]],
  [[D], [[81, 6], [79, 2], [78, 8]]],
  [[E7], [[80, 4], [83, 4], [86, 4], [83, 4]]],
  [[A7], [[81, 2], [0, 2], [81, 2], [0, 2], [81, 1], [83, 1], [85, 2], [81, 4]]],
  [[G], [[83, 6], [86, 2], [83, 4], [79, 4]]],
  [[Gm], [[82, 6], [86, 2], [82, 4], [79, 4]]],
  [[D], [[81, 4], [78, 4], [86, 4], [78, 4]]],
  [[A7], [[79, 2], [76, 2], [73, 2], [76, 2], [79, 2], [81, 2], [83, 2], [85, 2]]],
];
const MUSIC = [...SLEIGH, ...SLEIGH, ...NORTHERN_LIGHTS, ...SLEIGH];
const NOTES = expandSteps(MUSIC.map(([, m]) => m));
const VOLUME = 0.48; // Matches the other tracks' volume on a tablet speaker.

export const STEP = 0.112; // Seconds at normal tempo.
export const BAR_LENGTH = 16;
export function create(ctx, exit) {
  const { note, touch, kick, collision, sweet, bass, echo } = createInstruments(ctx, exit, VOLUME);
  // Several sleigh bells ring almost together.
  const jingleBells = (t, vol) => { for (const [delay, f] of [[0, 7200], [0.012, 9000]]) collision(t + delay, 'bandpass', f, 0.07, vol); };
  // The final lap is faster, a whole tone higher, and doubles the sleigh bells.
  return function playStep(t, dur, n, tempo) {
    const step = n % NOTES.length, p = step % 16, barLength = step >> 4, part = barLength >> 3, [chords] = MUSIC[barLength];
    const [low, ...notes] = chords[chords.length > 1 && p >= 8 ? 1 : 0], runner = tempo > 1.05, pitch = runner ? 2 : 0;

    if (p % 2 === 0) jingleBells(t, p % 4 ? 0.1 : 0.2);
    else if (runner) jingleBells(t, 0.07);
    if (p % 4 === 0) note('triangle', low + (p % 8 ? 7 : 0) + (low < 32 ? 12 : 0) + pitch, t, dur * 2.2, 0.27, bass);
    if (p % 4 === 2) notes.forEach((k) => touch(PIANO, k + pitch, t, dur * 2.4, 0.055, bass));
    if (p % 8 === 0) kick(t, 0.26);
    if (p % 8 === 4) collision(t, 'bandpass', 2100, 0.08, 0.12);
    // A large tower bell opens each phrase.
    if (p === 0 && barLength % 4 === 0) touch(BELL, 62 + pitch, t, 2, 0.12, echo);

    const m = NOTES[step];
    if (!m?.key) return;
    touch(BELL, m.key + pitch, t, Math.max(0.5, dur * m.duration * 1.6), 0.19, echo);
    if (part === 2) note('sine', m.key - 12 + pitch, t, dur * m.duration * 0.95, 0.11); // A choir sits below the aurora section.
    else note('triangle', m.key - 12 + pitch, t, dur * m.duration * 0.7, 0.07, sweet);
    // On the repeat, a second voice plays the chord tone just below the melody.
    const below = part && notes.flatMap((k) => [k, k + 12]).filter((k) => k <= m.key - 3).sort((a, b) => b - a)[0];
    if (below) touch(BELL, below + pitch, t, dur * m.duration * 1.2, 0.07, echo);
  };
}
