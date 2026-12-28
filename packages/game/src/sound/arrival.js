import { PIANO, createInstruments, expandSteps } from './tracks/instruments.js';

// Plays while the camera circles a kart that finished: an anthem about making it to the end, whatever the place.
// D major, 16 steps per bar. The sound of crossing the line ends on A, which leads into the first chord.
const D = [38, 57, 62, 66], AoverCs = [37, 57, 61, 64], Bm = [35, 59, 62, 66], G = [31, 55, 59, 62];
const DoverFs = [42, 57, 62, 66], Em = [40, 55, 59, 64], A = [33, 57, 61, 64], Fsm = [30, 57, 61, 66];

// Each bar gives [chords, melody], with one chord or two half-bar chords. Melody pairs are [note, duration], with 0 for a rest.
const ARRIVAL = [
  [[D], [[69, 3], [74, 3], [76, 2], [78, 8]]],
  [[AoverCs], [[76, 3], [78, 3], [76, 2], [73, 4], [69, 4]]],
  [[Bm], [[71, 3], [74, 3], [76, 2], [78, 4], [81, 4]]],
  [[G], [[79, 3], [78, 3], [76, 2], [74, 6], [0, 2]]],
  [[DoverFs], [[69, 3], [74, 3], [76, 2], [78, 6], [81, 2]]],
  [[G], [[83, 6], [81, 2], [79, 4], [78, 4]]],
  [[Em, A], [[76, 3], [78, 3], [79, 2], [81, 3], [79, 3], [76, 2]]],
  [[D], [[74, 10], [0, 2], [74, 2], [76, 2]]],
];
// The melody climbs to its highest notes.
const TRIUMPH = [
  [[G], [[78, 4], [79, 4], [83, 8]]],
  [[A], [[81, 4], [79, 2], [78, 2], [76, 8]]],
  [[Fsm], [[78, 3], [81, 3], [85, 2], [85, 4], [81, 4]]],
  [[Bm], [[83, 3], [81, 3], [78, 2], [74, 8]]],
  [[G], [[79, 3], [83, 3], [86, 2], [86, 6], [83, 2]]],
  [[A], [[85, 3], [83, 3], [81, 2], [88, 8]]],
  [[D], [[86, 12], [0, 4]]],
  [[A], [[0, 8], [69, 2], [71, 2], [73, 2], [76, 2]]],
];
const MUSIC = [...ARRIVAL, ...TRIUMPH];
const NOTES = expandSteps(MUSIC.map(([, melody]) => melody));
const DRUM_ROLL = 8; // Steps before the anthem, while the sound of crossing the line still plays.
const RIPPLE = [0, 1, 2, 3, 2, 1, 2, 3]; // Chord tones of the piano. The last one is the first an octave up.
const VOLUME = 0.3; // As loud as the race music on a tablet speaker.

export const STEP = 0.125; // Seconds.
export function create(ctx, exit) {
  const { note, touch, kick, collision, bass, echo } = createInstruments(ctx, exit, VOLUME);
  const snare = (t, vol) => { collision(t, 'bandpass', 1900, 0.13, vol); collision(t, 'highpass', 5000, 0.08, vol * 0.4); };

  return function playStep(t, dur, n) {
    if (n < DRUM_ROLL) {
      const swell = (n + 1) / DRUM_ROLL;
      for (const half of [0, 0.5]) snare(t + dur * half, 0.24 * swell);
      if (n % 2 === 0) note('triangle', 33, t, dur * 1.8, 0.4 * swell, bass);
      return;
    }
    const step = (n - DRUM_ROLL) % NOTES.length, p = step % 16, bar = step >> 4, [chords] = MUSIC[bar];
    const [low, ...tones] = chords[chords.length > 1 && p >= 8 ? 1 : 0], triumph = bar >= ARRIVAL.length;

    if (p === 0 && bar % 8 === 0) collision(t, 'highpass', 4500, 0.2, 0.32);
    if (p % 2 === 0) note('triangle', low + (p % 8 === 6 ? 12 : 0), t, dur * 1.7, 0.42, bass);
    if (p % 8 === 0) for (const key of tones) note('sawtooth', key, t, dur * 7.6, 0.075, bass);
    if (p % 2 === 0) {
      const tone = RIPPLE[p / 2];
      touch(PIANO, tone === 3 ? tones[0] + 12 : tones[tone], t, 0.4, 0.1);
    }
    if (p % 4 === 0) kick(t, 0.5);
    // A march under the arrival, then a full beat for the triumph.
    if (p % 8 === 4) snare(t, 0.3);
    else if (!triumph && (p === 14 || p === 15)) snare(t, 0.1);
    if (triumph && p % 4 === 2) collision(t, 'highpass', 7000, 0.05, 0.13);
    if (bar === MUSIC.length - 1 && p >= 8) snare(t, 0.12 + 0.02 * (p - 8)); // The roll brings the anthem back.

    const melody = NOTES[step];
    if (!melody?.key) return;
    const duration = dur * melody.duration * 0.92;
    note('narrow', melody.key, t, duration, 0.2);
    note('triangle', melody.key - 12, t, duration, 0.2);
    note('sine', melody.key, t, duration, 0.07, echo);
    if (!triumph) return;
    // A second voice joins on the chord tone just below the melody.
    const below = tones.map((key) => key + 12 * Math.floor((melody.key - 3 - key) / 12));
    note('narrow', Math.max(...below), t, duration, 0.1);
  };
}
