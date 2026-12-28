import { createInstruments, expandSteps, freq } from './instruments.js';

export const STEP = 0.1;
export const BAR_LENGTH = 16;
const VOLUME = 0.64; // Matches the other tracks' volume on a tablet speaker.

const Em = [40, 55, 59, 64], C = [36, 55, 60, 64], G = [43, 55, 59, 62], D = [38, 54, 57, 62];
const Bsus = [35, 54, 59, 64], B = [35, 54, 59, 63], B7 = [35, 54, 57, 59, 63];
const RIFF = [[76, 2], [79, 2], [83, 3], [79, 1], [81, 2], [79, 2], [78, 4]];
const A = [
  [[Em], RIFF],
  [[C], [[76, 2], [79, 2], [84, 3], [83, 1], [79, 4], [0, 2], [79, 2]]],
  [[G], [[83, 2], [81, 2], [79, 3], [81, 1], [83, 4], [86, 4]]],
  [[D], [[81, 3], [78, 3], [74, 2], [78, 4], [81, 4]]],
  [[Em], RIFF],
  [[C], [[84, 3], [83, 3], [79, 2], [84, 4], [88, 4]]],
  [[G, D], [[86, 3], [83, 3], [79, 2], [81, 3], [78, 3], [81, 2]]],
  [[Em], [[76, 6], [0, 2], [76, 2], [79, 2], [83, 4]]],
];
const BRIDGE = [
  [[C], [[79, 6], [76, 2], [79, 8]]],
  [[D], [[81, 6], [78, 2], [81, 8]]],
  [[Em], [[83, 2], [88, 2], [86, 4], [83, 2], [86, 2], [83, 4]]],
  [[G], [[86, 8], [0, 4], [83, 4]]],
  [[C], [[84, 2], [83, 2], [79, 4], [84, 2], [86, 2], [88, 4]]],
  [[D], [[86, 6], [81, 2], [78, 4], [81, 4]]],
  [[Bsus, B], [[83, 8], [81, 8]]],
  [[B7], [[71, 2], [75, 2], [78, 2], [81, 2], [83, 2], [87, 2], [90, 4]]],
];
const MUSIC = [...A, ...A.slice(0, 7), [[Em], [[88, 3], [86, 3], [83, 2], [79, 4], [76, 4]]], ...BRIDGE, ...A];
const NOTES = expandSteps(MUSIC.map(([, melody]) => melody));
const DATA = [0, 1, 2, 3, 1, 2, 4, 2];
const BLIPS = [95, 88, 100, 92];

export function create(ctx, exit) {
  const { note, kick, collision, bass, echo } = createInstruments(ctx, exit, VOLUME);
  const duck = ctx.createGain();
  duck.connect(bass);
  const pads = [-0.48, 0.48].map((position) => {
    const pan = ctx.createStereoPanner();
    pan.pan.value = position;
    pan.connect(echo);
    return pan;
  });

  return function playStep(t, dur, n, tempo) {
    const step = n % NOTES.length, p = step % BAR_LENGTH, bar = Math.floor(step / BAR_LENGTH);
    const [chords] = MUSIC[bar], chord = chords[chords.length === 2 && p >= 8 ? 1 : 0];
    const finalLap = tempo > 1.05, pitch = finalLap ? 2 : 0, bridge = bar >= 16 && bar < 24;
    if (p % 4 === 0) {
      kick(t, bridge ? 0.21 : 0.29);
      // Make room for the front of the kick, then bring the bass back before the offbeat.
      duck.gain.setValueAtTime(0.27, t);
      duck.gain.linearRampToValueAtTime(1, t + dur * 1.25);
    }
    if (p % 2 === 0) note('sawtooth', chord[0] + pitch + (p % 4 ? 12 : 0), t, dur * 1.55, bridge ? 0.086 : 0.13, duck);
    if (p % 8 === 4) collision(t, 'bandpass', 2200, 0.1, bridge ? 0.075 : 0.11);
    if (p % 4 === 2 || (finalLap && p % 2)) collision(t, 'highpass', 7200, p % 2 ? 0.024 : 0.045, p % 2 ? 0.026 : 0.055);

    const bit = DATA[p % DATA.length], tones = chord.length - 1;
    note('sine', chord[1 + bit % tones] + (bit >= tones ? 24 : 12) + pitch, t, dur * 0.62, bridge ? 0.023 : 0.038, echo);
    if (bridge && (p === 0 || (p === 8 && chords.length === 2))) {
      const length = dur * (chords.length === 2 ? 7.7 : 15.7);
      for (let i = 1; i < chord.length; i++) {
        const key = chord[i] + pitch;
        note('triangle', key, t, length, 0.03, pads[i % 2]);
        note('sine', key + 12, t + dur * 0.3, length * 0.92, 0.018, pads[1 - i % 2]);
      }
    }
    if (bar % 8 === 7 && (p === 11 || p === 15)) {
      const key = BLIPS[((bar >> 3) + (p === 15 ? 2 : 0)) % BLIPS.length];
      note('triangle', key + pitch, t + dur * 0.16, dur * 0.27, 0.035, echo);
    }
    const melody = NOTES[step];
    if (melody?.key) {
      const length = dur * (melody.duration - 0.24), key = melody.key + pitch;
      note('narrow', key, t, length, bridge ? 0.1 : 0.145, echo);
      if (bar >= 8 && bar < 16) note('sine', key + 12, t, length * 0.64, 0.033, echo);
    }
  };
}
