import { createInstruments, expandSteps, freq } from './instruments.js';

// The star race has a bouncy synth bass, twinkling arpeggios, and a whistling spaceship lead.
// A major, 16 steps per bar. The middle section borrows F and G major so the sky seems to open up.
const A = [33, 57, 61, 64], Fsm = [30, 57, 61, 66], D = [38, 57, 62, 66], E = [40, 56, 59, 64], Csm = [37, 56, 61, 64];
const F = [41, 57, 60, 65], G = [31, 55, 59, 62], Esus = [40, 57, 59, 64], E7 = [40, 56, 62, 64];

// Each bar gives [chords, melody]. Use one chord or two half-bar chords. Melody pairs are [note, duration], with 0 for a rest.
const LAUNCH = [
  [[A], [[76, 3], [73, 3], [76, 2], [81, 4], [0, 2], [78, 2]]],
  [[Fsm], [[81, 2], [78, 2], [73, 4], [0, 2], [76, 2], [78, 4]]],
  [[D], [[78, 3], [74, 3], [78, 2], [81, 6], [83, 2]]],
  [[E], [[83, 4], [80, 4], [0, 2], [78, 2], [80, 2], [83, 2]]],
  [[A], [[76, 3], [73, 3], [76, 2], [81, 4], [0, 2], [83, 2]]],
  [[Csm], [[85, 4], [80, 4], [76, 4], [0, 2], [80, 2]]],
];
const LANDING = [
  [[D, E], [[81, 3], [78, 3], [81, 2], [83, 3], [80, 3], [83, 2]]],
  [[A], [[81, 8], [0, 8]]],
];
const LIFT_OFF = [
  [[D, E], [[81, 3], [86, 3], [85, 2], [83, 3], [80, 3], [83, 2]]],
  [[A], [[81, 6], [0, 2], [76, 2], [79, 2], [81, 4]]],
];
const NEBULA = [
  [[F], [[84, 6], [81, 2], [77, 8]]],
  [[G], [[83, 6], [79, 2], [74, 8]]],
  [[A], [[76, 2], [81, 2], [85, 4], [81, 2], [83, 2], [85, 4]]],
  [[A], [[88, 8], [0, 4], [76, 4]]],
  [[F], [[77, 2], [81, 2], [84, 4], [81, 2], [84, 2], [89, 4]]],
  [[G], [[86, 6], [83, 2], [79, 4], [83, 4]]],
  [[Esus, E], [[81, 8], [80, 8]]],
  [[E7], [[71, 2], [74, 2], [76, 2], [80, 2], [83, 2], [86, 2], [88, 4]]], // The countdown climbs back to the start.
];
const MUSIC = [...LAUNCH, ...LANDING, ...LAUNCH, ...LIFT_OFF, ...NEBULA, ...LAUNCH, ...LANDING];
const NOTES = expandSteps(MUSIC.map(([, m]) => m));
// The bass hops between root, fifth, and octave. Maps a step to [semitones above the root, length in steps].
const HOP = { 0: [0, 2], 3: [12, 1], 6: [7, 2], 8: [0, 1.5], 10: [12, 1], 12: [0, 1.5], 14: [7, 1.5] };
const TWINKLE = [0, 2, 1, 3, 2, 4, 3, 5]; // Chord tones in the order the stars light up, spanning two octaves.
const VOLUME = 0.33; // Matches the other tracks' volume on a tablet speaker.

export const STEP = 0.104; // Seconds at normal tempo.
export const BAR_LENGTH = 16;
export function create(ctx, exit) {
  const { note, touch, kick, collision, sweet, bass, echo } = createInstruments(ctx, exit, VOLUME);

  // A voice that slides between pitches, with an optional wobble like a flying saucer.
  function glide(kind, from, to, slide, t, duration, vol, output, wobble) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = kind;
    o.frequency.setValueAtTime(freq(from), t);
    o.frequency.exponentialRampToValueAtTime(freq(to), t + slide);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.setTargetAtTime(vol * 0.65, t + 0.01, 0.08);
    g.gain.setTargetAtTime(0, t + duration, 0.02);
    o.connect(g).connect(output);
    o.start(t);
    o.stop(t + duration + 0.14);
    if (!wobble) return;
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = 6;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(freq(to) * 0.012, t + 0.3); // The wobble grows as the note is held.
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + duration + 0.14);
  }
  // The synth bass closes its filter quickly, which gives each note a rubbery bounce.
  function bounce(key, t, duration) {
    const o = ctx.createOscillator(), cut = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = freq(key);
    cut.type = 'lowpass';
    cut.Q.value = 6;
    cut.frequency.setValueAtTime(1400, t);
    cut.frequency.exponentialRampToValueAtTime(260, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.17, t + 0.008);
    g.gain.setTargetAtTime(0.09, t + 0.008, 0.06);
    g.gain.setTargetAtTime(0, t + duration, 0.02);
    o.connect(cut).connect(g).connect(bass);
    o.start(t);
    o.stop(t + duration + 0.14);
  }

  // The final lap is faster, a whole tone higher, and adds hi-hats and kicks.
  return function playStep(t, dur, n, tempo) {
    const step = n % NOTES.length, p = step % 16, barLength = step >> 4, [chords] = MUSIC[barLength];
    const [low, ...notes] = chords[chords.length > 1 && p >= 8 ? 1 : 0], runner = tempo > 1.05, pitch = runner ? 2 : 0;
    const nebula = barLength >= 16 && barLength < 24;

    if (p in HOP) bounce(low + HOP[p][0] + pitch, t, dur * HOP[p][1] * 0.8);
    if (p % 2 === 0) {
      const star = TWINKLE[(p / 2) % 8];
      note('sine', notes[star % 3] + (star < 3 ? 24 : 36) + pitch, t, dur * 0.7, nebula ? 0.045 : 0.032, echo);
    }
    // The middle section floats on a soft chord, and the others push forward with short stabs.
    if (nebula) {
      if (p === 0) notes.forEach((k) => note('triangle', k + pitch, t, dur * 15, 0.038, bass));
    } else if (p === 4 || p === 12) notes.forEach((k) => note('triangle', k + 12 + pitch, t, dur * 1.1, 0.045));

    if (p === 0 || p === 8 || (p === 11 && barLength % 2)) kick(t, 0.28);
    if (p === 4 || p === 12) {
      collision(t, 'bandpass', 2400, 0.08, 0.12);
      if (runner) kick(t, 0.18);
    }
    if (p % 4 === 2) collision(t, 'highpass', 7000, 0.04, 0.06);
    else if (runner && p % 2) collision(t, 'highpass', 7000, 0.022, 0.035);
    // A shooting star crosses the sky at the end of each section.
    if (barLength % 8 === 7 && p === 8) glide('sine', 81 + pitch, 105 + pitch, dur * 7, t, dur * 7, 0.03, echo);

    const m = NOTES[step];
    if (!m?.key) return;
    const key = m.key + pitch, duration = dur * (m.duration > 2 ? m.duration - 0.5 : m.duration * 0.8), held = m.duration >= 4;
    if (nebula) {
      glide('triangle', key - 2, key, 0.07, t, duration, 0.19, echo, held);
      glide('sine', key - 14, key - 12, 0.07, t, duration, 0.07, sweet);
      return;
    }
    // Each note scoops up from just below, like a tiny thruster.
    glide('square', key - 1, key, 0.035, t, duration, 0.07, sweet, held);
    glide('triangle', key - 1, key, 0.035, t, duration, 0.14, echo, held);
    // Stardust doubles the tune an octave above in the second and last sections.
    if ((barLength >= 8 && barLength < 16) || barLength >= 24) note('sine', key + 12, t, duration * 0.6, 0.03, echo);
  };
}
