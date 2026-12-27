import { createInstruments, expandSteps, BELL, PIZZICATO } from './instruments.js';

// The candy track uses a music-box waltz, plucked strings, and popping candy.
// C major, 12 steps per bar. Two groups of six steps count one, two, three, each with its own chord.
const C = [36, 60, 64, 67], C7 = [36, 58, 64, 67], A7 = [33, 61, 64, 67], Dm = [38, 62, 65, 69], G7 = [31, 59, 62, 65];
const E7 = [28, 59, 62, 68], Am = [33, 60, 64, 69], F = [29, 60, 65, 69], Fm = [29, 60, 65, 68], D7 = [38, 60, 66, 69];

// Each bar gives [chords, melody]. Melody pairs are [note, duration], with 0 for a rest.
const WHEEL = [
  [[C, C], [[79, 2], [76, 2], [79, 2], [84, 4], [83, 2]]],
  [[A7, A7], [[81, 2], [76, 2], [79, 2], [76, 4], [73, 2]]],
  [[Dm, Dm], [[77, 2], [74, 2], [77, 2], [81, 4], [79, 2]]],
  [[G7, G7], [[77, 2], [76, 2], [74, 2], [71, 4], [0, 2]]],
  [[C, C], [[79, 2], [76, 2], [79, 2], [84, 4], [86, 2]]],
  [[E7, Am], [[88, 2], [86, 2], [83, 2], [84, 4], [81, 2]]],
  [[Dm, G7], [[77, 2], [81, 2], [86, 2], [83, 2], [79, 2], [74, 2]]],
  [[C, C], [[84, 2], [0, 2], [79, 2], [72, 2], [0, 4]]],
];
const CAROUSEL = [
  [[F, F], [[81, 3], [82, 1], [81, 2], [77, 4], [72, 2]]],
  [[C, C], [[79, 3], [81, 1], [79, 2], [76, 4], [72, 2]]],
  [[G7, G7], [[74, 2], [75, 2], [76, 2], [77, 2], [79, 2], [80, 2]]],
  [[C, C7], [[79, 4], [76, 2], [82, 4], [0, 2]]],
  [[F, Fm], [[81, 2], [84, 2], [81, 2], [80, 2], [84, 2], [80, 2]]],
  [[C, A7], [[79, 2], [84, 2], [88, 2], [85, 4], [81, 2]]],
  [[D7, G7], [[86, 2], [84, 2], [78, 2], [83, 2], [81, 2], [77, 2]]],
  [[C, C], [[76, 2], [79, 2], [84, 2], [84, 2], [0, 4]]],
];
const MUSIC = [...WHEEL, ...WHEEL, ...CAROUSEL, ...WHEEL];
const NOTES = expandSteps(MUSIC.map(([, m]) => m));
const VOLUME = 0.4; // Matches the other tracks' volume on a tablet speaker.

export const STEP = 0.1; // Seconds at normal tempo.
export const BAR_LENGTH = 12;
export function create(ctx, exit) {
  const { note, touch, kick, collision, sweet, bass, echo } = createInstruments(ctx, exit, VOLUME);
  // The final lap is faster, a whole tone higher, and adds more shaker.
  return function playStep(t, dur, n, tempo) {
    const step = n % NOTES.length, p = step % 12, barLength = Math.floor(step / 12), part = barLength >> 3;
    const [low, ...notes] = MUSIC[barLength][0][p < 6 ? 0 : 1], runner = tempo > 1.05, pitch = runner ? 2 : 0, time = p % 6;

    // The bass plays on beat one and plucked chords answer on beats two and three.
    if (time === 0) {
      touch(PIZZICATO, low + (p ? 7 : 0) + (low < 32 ? 12 : 0) + pitch, t, 0.34, 0.34, bass);
      kick(t, p ? 0.14 : 0.22);
    }
    if (time === 2 || time === 4) {
      notes.forEach((k) => touch(PIZZICATO, k + pitch, t, 0.16, 0.075, sweet));
      collision(t, 'highpass', 6000, 0.04, 0.05);
    }
    if (runner && p % 2) collision(t, 'highpass', 7000, 0.025, 0.03);
    // Candy pops at the end of phrases.
    if (barLength % 4 === 3 && p >= 8 && p % 2 === 0) touch(BELL, 84 + [0, 4, 7][(p - 8) / 2 % 3] + pitch, t, 0.12, 0.08, echo);

    const m = NOTES[step];
    if (!m?.key) return;
    if (part === 2) {
      // The melody switches to a little flute in the carousel section.
      note('triangle', m.key + pitch, t, dur * m.duration * 0.85, 0.17);
      note('narrow', m.key - 12 + pitch, t, dur * m.duration * 0.6, 0.035);
    } else {
      touch(BELL, m.key + pitch, t, 0.55, 0.2, echo);
      touch(PIZZICATO, m.key - 12 + pitch, t, 0.2, 0.1);
      if (part) touch(BELL, m.key + 12 + pitch, t + dur, 0.2, 0.04, echo); // A bright answering phrase on the repeat.
    }
  };
}
