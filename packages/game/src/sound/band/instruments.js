// The band. Each instrument is drawn once into short samples, as in the consoles of the 32-bit era, and every note replays one of them.
import { RATE, createFilter, createNoise, createOscillator, cycle, draw, fadeOut, hertz, loop, normalize, pluck, pulse, saw, square, strike } from './waves.js';

const TAU = Math.PI * 2, exp = Math.exp;
const decaying = (data) => ({ data: fadeOut(normalize(data)) });

// Several players in unison, each a little out of tune and with a vibrato of their own. It becomes one held note.
function section(key, seconds, from, { wave = saw, players = 4, spread = 0.006, vibrato = 0.003, speed = 5.2, delay = 0.2, filter, breath = 0, level = () => 1 }) {
  const f = hertz(key), shape = cycle(f, wave), noise = createNoise(key), hiss = createFilter('band', 1.2);
  const voices = Array.from({ length: players }, (_, i) => {
    const side = players > 1 ? i / (players - 1) * 2 - 1 : 0;
    return { read: createOscillator(shape, (i * 0.37) % 1), tune: 1 + side * spread, speed: speed * (1 + side * 0.13), phase: i * 1.9 };
  });
  return loop(normalize(draw(seconds, (t) => {
    let x = 0;
    const depth = vibrato * Math.min(1, Math.max(0, (t - delay) * 4));
    for (const v of voices) x += v.read(f * v.tune * (1 + depth * Math.sin(TAU * v.speed * t + v.phase)));
    if (breath) x += hiss(noise(), Math.min(6000, f * 3)) * breath * (0.4 + exp(-t * 14));
    return filter(x, t, f) * level(t);
  })), from);
}
// Resonances of a mouth or a horn body, as [frequency, strength, narrowness].
function formants(shape, dry = 0) {
  const parts = shape.map(([f, strength, q]) => [f, strength, createFilter('band', q)]);
  return (x) => parts.reduce((sum, [f, strength, pass]) => sum + pass(x, f) * strength, x * dry);
}
const lowpass = (cutoff, q) => { const pass = createFilter('low', q); return (x, t, f) => pass(x, cutoff(t, f)); };

function electricPiano(key) {
  const f = hertz(key), low = Math.max(0.4, 1.4 - (key - 40) / 50);
  return decaying(draw(2.4, (t) => {
    const body = Math.sin(TAU * f * t + low * exp(-t * 3.2) * Math.sin(TAU * f * t)), tine = Math.sin(TAU * f * t + 0.5 * exp(-t * 18) * Math.sin(TAU * f * 14 * t));
    return (body * 0.75 + tine * 0.35) * exp(-t * (1.1 + key / 90)) * Math.min(1, t * 700);
  }));
}
function piano(key) {
  const f = hertz(key), stiff = 0.0004 * 2 ** ((key - 60) / 18), noise = createNoise(9), felt = createFilter('band', 0.8), modes = [];
  for (let n = 1; n <= 14; n++) {
    const at = f * n * Math.sqrt(1 + stiff * n * n);
    if (at < 14000) modes.push([TAU * at, (n % 7 ? 1 : 0.35) / n ** (key > 66 ? 1.5 : 1.15), 0.9 + n * 0.65 + (key - 40) * 0.022]);
  }
  // Two strings per note, slightly apart, give the slow beating of a real piano.
  return decaying(draw(2.6, (t) => {
    let x = felt(noise(), 1800) * 0.5 * exp(-t * 90);
    for (const [w, a, fall] of modes) x += a * (Math.sin(w * t) + 0.6 * Math.sin(w * 1.0009 * t + 1)) * (0.75 * exp(-t * fall) + 0.25 * exp(-t * fall * 0.3));
    return x * Math.min(1, t * 900);
  }));
}
function fingerBass(key) {
  const f = hertz(key), read = createOscillator(cycle(f, (n) => (n === 1 ? 1 : 0.75 / n))), cut = createFilter('low', 1.1), noise = createNoise(4);
  return decaying(draw(1.6, (t) => (cut(read(f) + noise() * 0.5 * exp(-t * 160), 260 + 1500 * exp(-t * 11)) + 0.35 * Math.sin(TAU * f * t)) * exp(-t * 1.5) * Math.min(1, t * 400)));
}
function slapBass(key) {
  const string = pluck(key, 1.4, { bright: 0.85, sustain: 0.994, seed: 8, position: 0.1 }), f = hertz(key), cut = createFilter('low', 1.6), snap = createFilter('high', 0.8);
  return decaying(draw(1.4, (t, i) => Math.tanh(cut(string[i], 900 + 4200 * exp(-t * 16)) * 2.4 + snap(string[i], 2600) * exp(-t * 40) * 2 + 0.7 * Math.sin(TAU * f * t) * exp(-t * 2.2)) * Math.min(1, t * 900)));
}
function synthBass(key) {
  const f = hertz(key), a = createOscillator(cycle(f, saw)), b = createOscillator(cycle(f, square), 0.3), cut = createFilter('low', 3.2);
  return decaying(draw(1.2, (t) => Math.tanh(cut(a(f) + b(f * 1.004) * 0.6, 180 + 2600 * exp(-t * 13)) * 1.5 + 0.5 * Math.sin(TAU * f * t)) * exp(-t * 1.1) * Math.min(1, t * 500)));
}
function acid(key) {
  const f = hertz(key), read = createOscillator(cycle(f, saw)), cut = createFilter('low', 7);
  return decaying(draw(0.7, (t) => Math.tanh(cut(read(f), 320 + 3400 * exp(-t * 15)) * 1.6) * exp(-t * 3.5) * Math.min(1, t * 500)));
}
function nylonGuitar(key) {
  const string = pluck(key, 1.9, { bright: 0.42, sustain: 0.9975 - (key - 40) * 0.00004, seed: key }), wood = formants([[190, 0.5, 2.5], [410, 0.35, 3]], 1);
  return decaying(string.map((x) => wood(x)));
}
function steelGuitar(key) {
  const a = pluck(key, 1.8, { bright: 0.8, sustain: 0.998, seed: key + 1, position: 0.12 }), b = pluck(key + 0.05, 1.8, { bright: 0.8, sustain: 0.998, seed: key + 2, position: 0.12 });
  const wood = formants([[230, 0.4, 2], [2600, 0.35, 1.2]], 0.9);
  return decaying(a.map((x, i) => wood(x + b[i])));
}
// A whole power chord through an amplifier: root, fifth and octave distort together.
function powerChord(key) {
  const strings = [0, 7, 12].map((up, i) => pluck(key + up, 2, { bright: 0.7, sustain: 0.9992, seed: 20 + i, position: 0.14 }));
  const cabinet = createFilter('low', 0.9), rumble = createFilter('high', 0.7);
  return decaying(strings[0].map((x, i) => cabinet(rumble(Math.tanh((x + strings[1][i] + strings[2][i]) * 9), 110), 3300) * exp(-i / 60000)));
}
function rockGuitar(key) {
  const drive = lowpass(() => 3400, 0.9), throat = formants([[1100, 0.7, 1.4]], 0.7);
  return section(key, 1.6, 0.8, { players: 2, spread: 0.0016, vibrato: 0.007, speed: 5.6, delay: 0.22, filter: (x, t) => drive(throat(Math.tanh(x * (3 + 6 * exp(-t * 4)))), t) });
}
// Plucked steel string with magnetic pickup comb, pick-on-winding transient and optional late finger vibrato.
function steelString(key, seconds, { bright = 0.72, sustain = 0.9988, damp = 0.24, seed = 11, position = 0.12, pickGain = 0.38, vibDepth = 0, vibRate = 5.3, vibDelay = 0.25 }) {
  const f = hertz(key), base = RATE / f - damp, size = Math.floor(base), bufLen = Math.ceil(RATE / (f * 0.96)) + 4;
  const noise = createNoise(seed), init = new Float32Array(size), line = new Float32Array(bufLen);
  let soft = 0;
  for (let i = 0; i < size; i++) { soft += (noise() - soft) * bright; init[i] = soft; }
  const offset = Math.max(1, Math.floor(size * position));
  for (let i = 0; i < size; i++) line[i] = init[i] - init[(i + offset) % size];
  const pickHi = createFilter('band', 1.6), pickLo = createFilter('band', 1.2), scratch = createNoise(seed + 17);
  let w = size % bufLen, prev = 0, delay = base;
  return draw(seconds, (t, i) => {
    if (vibDepth && (i & 15) === 0) {
      const vib = vibDepth * Math.min(1, Math.max(0, (t - vibDelay) * 3.5)) * Math.sin(TAU * vibRate * t);
      delay = RATE / (f * (1 + vib)) - damp;
    }
    let r = w - delay;
    if (r < 0) r += bufLen;
    const ri = r | 0, frac = r - ri, x = line[ri] + (line[(ri + 1) % bufLen] - line[ri]) * frac;
    line[w] = (x * (1 - damp) + prev * damp) * sustain;
    prev = x;
    w = (w + 1) % bufLen;
    const n = i < 700 ? scratch() : 0;
    const click = i < 700 ? (pickHi(n, 3100) * 0.65 + pickLo(n, 1450) * 0.55) * pickGain * (exp(-t * 220) + 0.35 * exp(-Math.abs(t - 0.002) * 500)) : 0;
    return (x + click) * (i < 24 ? i / 24 : 1);
  });
}
// Nearly clean strummed rock chord sent into a live shared tube amp in band.js. Variants alternate downstroke and upstroke.
function openRockChord(voicing, { seconds, strum, bright, sustain, damp, seed, position, decay = 0.55, pickGain = 0.45 }) {
  return (key, variant = 0) => {
    const up = variant % 2 === 1;
    const order = up ? [...voicing].reverse() : voicing;
    const strings = order.map(([semi, weight], idx) => ({
      offset: Math.round(idx * strum * (up ? 0.72 : 1) * RATE),
      weight: weight * (up && idx === 0 ? 1.12 : 1),
      wave: steelString(key + semi + (idx % 2 ? 0.025 : -0.025), seconds, {
        bright: bright * (up ? 1.06 : 1), sustain, damp, seed: seed + variant * 29 + idx * 7,
        position: position + (up ? -0.015 : 0), pickGain: pickGain * 0.5,
      }),
    }));
    const scrape = createFilter('band', 1.3), noise = createNoise(seed + variant * 43 + 5);
    return decaying(draw(seconds, (t, i) => {
      let sum = i < 900 ? scrape(noise(), up ? 2700 : 1950) * pickGain * exp(-t * 165) : 0;
      for (const s of strings) if (i >= s.offset) sum += s.wave[i - s.offset] * s.weight;
      return sum * exp(-t * decay);
    }));
  };
}
// Nearly clean single electric guitar string with alternating pick angle and late finger vibrato, driven by its live channel amp.
function electricLead({ seconds, bright, sustain, damp, seed, position, pickGain, vibDepth, vibRate, vibDelay, decay = 0.48 }) {
  return (key, variant = 0) => {
    const alt = variant % 2 === 1;
    const raw = steelString(key, seconds, {
      bright: bright * (alt ? 0.94 : 1.03), sustain, damp, seed: seed + variant * 31,
      position: position + (alt ? 0.03 : 0), pickGain: pickGain * (alt ? 0.9 : 1.1),
      vibDepth, vibRate: vibRate * (alt ? 0.96 : 1.03), vibDelay,
    });
    return decaying(raw.map((x, i) => x * exp(-(i / RATE) * decay)));
  };
}
// Warm picked rock bass without resonant synth-filter sweep; variants alternate pick strokes.
function rockBass(key, variant = 0) {
  const alt = variant % 2 === 1, f = hertz(key), cut = createFilter('low', 0.65), body = createFilter('band', 1.1);
  const raw = steelString(key, 0.62, { bright: alt ? 0.32 : 0.38, sustain: 0.995, damp: 0.44, seed: 211 + variant * 19, position: alt ? 0.25 : 0.21, pickGain: 0.24 });
  return decaying(draw(0.62, (t, i) => {
    const warm = cut(raw[i], 880 + 550 * exp(-t * 16)) + body(raw[i], 130) * 0.35 + Math.sin(TAU * f * t) * 0.24 * exp(-t * 2.2);
    return Math.tanh(warm * 1.45) * exp(-t * 1.5);
  }));
}
// Deeper, woodier rock snare with three subtly different stick hits and darker wires.
function rockSnare(_, variant = 0) {
  const pitches = [[245, 158], [255, 165], [238, 152]][variant % 3];
  const wireTop = [4300, 4700, 3950][variant % 3];
  const body = falling(pitches[0], pitches[1], 32), shell = falling(pitches[0] * 1.9, pitches[1] * 1.92, 42);
  const noise = createNoise(307 + variant * 37), wiresHi = createFilter('high', 0.7), wiresLo = createFilter('low', 0.75), wood = createFilter('band', 2.2);
  return decaying(draw(0.36, (t) => {
    const n = noise();
    const drumBody = body(t) * exp(-t * 18) * 1.05 + shell(t) * exp(-t * 36) * 0.28 + wood(n, 620) * exp(-t * 55) * 0.35;
    const snares = wiresLo(wiresHi(n, 850), wireTop) * exp(-t * 14.5) * 0.85;
    return Math.tanh((drumBody + snares) * 1.35);
  }));
}
// Root, fifth and octave carry the distortion; a soft upper major third rings in the open strings without organ reediness.
const crunchLeft = openRockChord([[0, 1], [7, 0.92], [12, 0.85], [16, 0.26]], { seconds: 1.05, strum: 0.0052, bright: 0.74, sustain: 0.9988, damp: 0.24, seed: 31, position: 0.14, decay: 0.55 });
const crunchRight = openRockChord([[0, 1], [7, 0.9], [12, 0.82], [16, 0.28], [19, 0.18]], { seconds: 1.05, strum: 0.0064, bright: 0.8, sustain: 0.9989, damp: 0.22, seed: 53, position: 0.11, decay: 0.55 });
const palmLeft = openRockChord([[0, 1], [7, 0.88], [12, 0.58]], { seconds: 0.32, strum: 0.003, bright: 0.56, sustain: 0.968, damp: 0.44, seed: 71, position: 0.15, decay: 3.5, pickGain: 0.52 });
const palmRight = openRockChord([[0, 1], [7, 0.88], [12, 0.58]], { seconds: 0.32, strum: 0.0036, bright: 0.62, sustain: 0.97, damp: 0.42, seed: 89, position: 0.12, decay: 3.5, pickGain: 0.52 });
const bluesLead = electricLead({ seconds: 1.15, bright: 0.82, sustain: 0.999, damp: 0.22, seed: 101, position: 0.11, pickGain: 0.55, vibDepth: 0.0065, vibRate: 5.3, vibDelay: 0.25, decay: 0.48 });
const riffGuitar = electricLead({ seconds: 0.85, bright: 0.78, sustain: 0.9984, damp: 0.25, seed: 127, position: 0.15, pickGain: 0.52, vibDepth: 0.0035, vibRate: 5.1, vibDelay: 0.3, decay: 0.65 });

// Three live tube-amp buses (left rhythm, right rhythm, center-right lead) so overlapping notes and chords growl together.
const AMP_LEFT = { bus: 'ampLeft', pre: 5.3, drive: 2.3, asym: 0.15, lowCut: 115, mid: 780, midDb: 4.2, body: 185, bodyDb: 3.6, notch: 1620, notchDb: -3.2, tone: 2850 };
const AMP_RIGHT = { bus: 'ampRight', pre: 6.0, drive: 2.6, asym: 0.18, lowCut: 125, mid: 900, midDb: 4.8, body: 195, bodyDb: 3.2, notch: 1720, notchDb: -3.0, tone: 3100 };
const AMP_LEAD = { bus: 'ampLead', pre: 7.1, drive: 3.0, asym: 0.2, lowCut: 165, mid: 1020, midDb: 5.6, body: 210, bodyDb: 2.4, notch: 1750, notchDb: -3.4, tone: 2950 };
const clang = (seconds, modes, click) => (key) => decaying(strike(key, seconds, modes, click));

const strings = (key) => section(key, 2.4, 1.2, { players: 6, spread: 0.0075, vibrato: 0.0035, delay: 0, filter: lowpass((t, f) => Math.min(5200, 1400 + f * 3.2), 0.6), level: (t) => 1 - exp(-t * 13) });
const shortStrings = (key) => {
  const cut = createFilter('low', 0.8), f = hertz(key), wave = cycle(f, saw), players = [0.994, 0.999, 1.004, 1.008].map((tune, i) => [tune, createOscillator(wave, i * 0.27)]), noise = createNoise(12);
  return decaying(draw(0.6, (t) => cut(players.reduce((sum, [tune, read]) => sum + read(f * tune), noise() * 0.5 * exp(-t * 60)), 900 + 4200 * exp(-t * 9)) * exp(-t * 7) * Math.min(1, t * 130)));
};
const plucked = (key) => decaying(pluck(key, 0.7, { bright: 0.35, sustain: 0.982, seed: key + 7, position: 0.3 }));
const brass = (key) => section(key, 1.8, 0.9, { players: 4, spread: 0.005, vibrato: 0.002, delay: 0.3, filter: lowpass((t, f) => f * 1.5 + (900 + f * 3.4) * (1 - exp(-t * 26)) * (0.62 + 0.38 * exp(-t * 5)), 0.9), level: (t) => 1 - exp(-t * 55) });
const trumpet = (key) => {
  const bell = formants([[1250, 0.5, 1.6], [2500, 0.25, 1.8]], 0.7), cut = lowpass((t, f) => f * 1.6 + 5200 * (1 - exp(-t * 32)) * (0.7 + 0.3 * exp(-t * 6)), 0.8);
  return section(key, 1.6, 0.8, { players: 2, spread: 0.0012, vibrato: 0.005, delay: 0.26, breath: 0.06, filter: (x, t, f) => bell(cut(x, t, f)), level: (t) => 1 - exp(-t * 60) });
};
const saxophone = (key) => {
  const horn = formants([[620, 0.9, 1.8], [1350, 0.75, 2.4], [2700, 0.3, 2]], 0.35), cut = lowpass((t, f) => f * 2 + 3600 * (1 - exp(-t * 24)), 0.8);
  return section(key, 1.6, 0.8, { wave: (n) => (n === 1 ? 0.55 : 0.75 / n ** 0.9), players: 1, vibrato: 0.007, speed: 5, delay: 0.24, breath: 0.22, filter: (x, t, f) => horn(cut(Math.tanh(x * 1.5), t, f)), level: (t) => 1 - exp(-t * 48) });
};
const flute = (key) => section(key, 1.6, 0.8, { wave: (n) => [0, 1, 0.34, 0.13, 0.05, 0.02][n] ?? 0, players: 1, vibrato: 0.005, speed: 5, delay: 0.16, breath: 0.5, filter: (x) => x, level: (t) => (1 - exp(-t * 32)) * (1 + 0.05 * Math.sin(TAU * 5 * t)) });
const clarinet = (key) => section(key, 1.4, 0.7, { wave: (n) => (n % 2 ? 1 / n ** 1.15 : 0.08 / n), players: 1, vibrato: 0.002, delay: 0.3, breath: 0.12, filter: lowpass((t, f) => f * 2 + 2400, 0.7), level: (t) => 1 - exp(-t * 42) });
const whistle = (key) => section(key, 1.4, 0.7, { wave: (n) => [0, 1, 0.05][n] ?? 0, players: 1, vibrato: 0.009, speed: 5.8, delay: 0.1, breath: 0.35, filter: (x) => x, level: (t) => 1 - exp(-t * 30) });
const choir = (key) => {
  const mouth = formants([[720, 1, 3.2], [1150, 0.6, 4], [2800, 0.22, 4]], 0.12);
  return section(key, 2.4, 1.2, { players: 6, spread: 0.008, vibrato: 0.006, speed: 4.7, delay: 0, breath: 0.12, filter: (x) => mouth(x), level: (t) => 1 - exp(-t * 9) });
};
const pad = (key) => section(key, 2.6, 1.3, { players: 5, spread: 0.009, vibrato: 0.0015, delay: 0, filter: lowpass((t) => 900 + 700 * Math.sin(t * 1.1), 0.9), level: (t) => 1 - exp(-t * 6) });
const superSaw = (key) => section(key, 1.6, 0.8, { players: 7, spread: 0.011, vibrato: 0, delay: 9, filter: lowpass((t, f) => 2400 + f * 3, 0.8), level: (t) => 1 - exp(-t * 180) });
const lead = (key) => section(key, 1.4, 0.7, { wave: pulse(0.3), players: 3, spread: 0.0042, vibrato: 0.006, speed: 5.8, delay: 0.18, filter: lowpass((t, f) => 1500 + f * 3 + 2200 * exp(-t * 12), 1.1), level: (t) => 1 - exp(-t * 200) });
const organ = (key) => section(key, 1.2, 0.6, { wave: (n) => ({ 1: 1, 2: 0.7, 3: 0.55, 4: 0.3, 6: 0.18, 8: 0.2 })[n] ?? 0, players: 2, spread: 0.0015, vibrato: 0.004, speed: 6.4, delay: 0, filter: (x) => Math.tanh(x), level: (t) => 1 - exp(-t * 300) });

// Drums and percussion. The key only changes the pitch of toms, timpani and the like.
const drum = (seconds, make) => () => decaying(draw(seconds, make()));
const falling = (from, to, speed) => { let phase = 0, last = 0; return (t) => { phase += (to + (from - to) * exp(-t * speed)) * (t - last); last = t; return Math.sin(TAU * phase); }; };
const metal = (seed, kind, f, q = 0.8) => { // Six clashing squares, the recipe of a cymbal.
  const noise = createNoise(seed), pass = createFilter(kind, q), ratios = [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523];
  return (t) => pass(ratios.reduce((sum, r) => sum + Math.sign(Math.sin(TAU * 523 * r * t)), 0) * 0.16 + noise() * 0.8, f);
};
const kick = drum(0.42, () => { const body = falling(210, 48, 34), noise = createNoise(2); return (t) => Math.tanh(body(t) * exp(-t * 8.5) * 1.8 + noise() * exp(-t * 260) * 0.5); });
const deepKick = drum(0.5, () => { const body = falling(330, 44, 30); return (t) => Math.tanh(body(t) * exp(-t * 6.5) * 2.6) + Math.sin(TAU * 3200 * t) * exp(-t * 500) * 0.4; });
const snare = drum(0.34, () => { const body = falling(290, 185, 40), noise = createNoise(6), wires = createFilter('high', 0.7), air = createFilter('low', 0.7); return (t) => Math.tanh(body(t) * exp(-t * 22) * 0.9 + air(wires(noise(), 1300), 9000) * exp(-t * 15) * 1.3); });
const tightSnare = drum(0.2, () => { const body = falling(420, 240, 50), noise = createNoise(16), wires = createFilter('high', 0.7); return (t) => Math.tanh(body(t) * exp(-t * 34) + wires(noise(), 2200) * exp(-t * 26) * 1.4); });
const rim = drum(0.09, () => { const click = createFilter('band', 3), noise = createNoise(7); return (t) => (Math.sin(TAU * 1720 * t) * 0.8 + Math.sin(TAU * 910 * t) * 0.5 + click(noise(), 2600)) * exp(-t * 80); });
const clap = drum(0.3, () => { const pass = createFilter('band', 1.5), noise = createNoise(8); return (t) => pass(noise(), 1500) * ([0, 0.011, 0.022].reduce((sum, at) => sum + (t >= at ? exp(-(t - at) * 260) : 0), 0) + (t > 0.03 ? exp(-(t - 0.03) * 17) * 0.8 : 0)); });
const hat = drum(0.07, () => { const ring = metal(9, 'high', 7600); return (t) => ring(t) * exp(-t * 75); });
const openHat = drum(0.42, () => { const ring = metal(9, 'high', 7000); return (t) => ring(t) * exp(-t * 11); });
const ride = drum(0.9, () => { const ring = metal(10, 'band', 5600, 0.9); return (t) => ring(t) * exp(-t * 6) * 0.6 + Math.sin(TAU * 3450 * t) * exp(-t * 9) * 0.25; });
const crash = drum(2.2, () => { const ring = metal(11, 'high', 3600), noise = createNoise(13), air = createFilter('high', 0.7); return (t) => (ring(t) + air(noise(), 5200)) * exp(-t * 2.3) * Math.min(1, t * 400); });
const riser = drum(1.5, () => { const ring = metal(14, 'high', 3000), noise = createNoise(15), air = createFilter('band', 1.4); return (t) => (ring(t) * 0.5 + air(noise(), 700 + 4200 * (t / 1.5) ** 2)) * (t / 1.5) ** 2.4; });
const shaker = drum(0.11, () => { const pass = createFilter('band', 1), noise = createNoise(17); return (t) => pass(noise(), 6800) * Math.sin(Math.min(1, t / 0.09) * Math.PI) ** 1.5; });
const tambourine = drum(0.24, () => { const ring = metal(18, 'high', 8200); return (t) => ring(t) * (exp(-t * 60) + 0.4 * exp(-t * 17)); });
const sleighBells = drum(0.5, () => {
  const bells = [4210, 5130, 6340, 7420, 8890].map((f, i) => [f, i * 0.007]), noise = createNoise(19), air = createFilter('high', 0.7);
  return (t) => bells.reduce((sum, [f, late]) => sum + (t > late ? Math.sin(TAU * f * t) * exp(-(t - late) * 16) : 0), 0) * 0.3 + air(noise(), 8000) * exp(-t * 34) * 0.5;
});
const tom = (key) => { const f = hertz(key), body = falling(f * 1.7, f, 26), noise = createNoise(20), skin = createFilter('low', 0.7); return decaying(draw(0.55, (t) => Math.tanh(body(t) * exp(-t * 7.5) * 1.6 + skin(noise(), 1800) * exp(-t * 60)))); };
const conga = (key) => { const f = hertz(key), body = falling(f * 1.25, f, 60), noise = createNoise(21), skin = createFilter('band', 1); return decaying(draw(0.36, (t) => body(t) * exp(-t * 13) + skin(noise(), 2100) * exp(-t * 130))); };
const timpani = clang(1.9, [[1, 1, 0.75], [1.504, 0.6, 0.5], [1.742, 0.35, 0.35], [2, 0.4, 0.4], [2.245, 0.2, 0.25], [2.494, 0.18, 0.2]], 0.35);

// Each instrument has a level and place in the mix, the keys sampled, and how long a note takes to fade after it is released.
// `room` is how much of it goes into the shared reverb.
export const INSTRUMENTS = {
  piano: { make: piano, keys: [41, 53, 65, 77, 89], level: 0.37, pan: -0.12, room: 0.22, release: 0.12 },
  electricPiano: { make: electricPiano, keys: [40, 52, 64, 76], level: 0.32, pan: -0.25, room: 0.2, release: 0.1 },
  organ: { make: organ, keys: [48, 60, 72, 84], level: 0.19, pan: 0.2, room: 0.15, release: 0.03 },
  bass: { make: fingerBass, keys: [28, 36, 45], level: 0.72, pan: 0, room: 0.02, release: 0.04 },
  slapBass: { make: slapBass, keys: [28, 36, 45], level: 0.49, pan: 0, room: 0.03, release: 0.03 },
  synthBass: { make: synthBass, keys: [28, 36, 45], level: 0.6, pan: 0, room: 0.02, release: 0.03 },
  acid: { make: acid, keys: [36, 48, 60], level: 0.42, pan: 0.18, room: 0.18, release: 0.03 },
  nylonGuitar: { make: nylonGuitar, keys: [43, 52, 61, 70, 79], level: 0.5, pan: 0.28, room: 0.2, release: 0.1 },
  steelGuitar: { make: steelGuitar, keys: [43, 52, 61, 70], level: 0.36, pan: -0.35, room: 0.16, release: 0.08 },
  powerChord: { make: powerChord, keys: [33, 40, 47], level: 0.34, pan: -0.3, room: 0.1, release: 0.04 },
  rockGuitar: { make: rockGuitar, keys: [57, 66, 75, 84], level: 0.25, pan: 0.12, room: 0.25, release: 0.07 },
  crunchLeft: { make: crunchLeft, keys: [40, 40, 48, 48], level: 0.067, pan: -0.52, room: 0.14, release: 0.04, amp: AMP_LEFT },
  crunchRight: { make: crunchRight, keys: [40, 40, 48, 48], level: 0.067, pan: 0.52, room: 0.14, release: 0.04, amp: AMP_RIGHT },
  palmLeft: { make: palmLeft, keys: [40, 40, 48, 48], level: 0.067, pan: -0.52, room: 0.14, release: 0.03, amp: AMP_LEFT },
  palmRight: { make: palmRight, keys: [40, 40, 48, 48], level: 0.067, pan: 0.52, room: 0.14, release: 0.03, amp: AMP_RIGHT },
  bluesLead: { make: bluesLead, keys: [54, 54, 66, 66], level: 0.076, pan: 0.22, room: 0.2, release: 0.07, amp: AMP_LEAD },
  riffGuitar: { make: riffGuitar, keys: [52, 52, 62, 62], level: 0.067, pan: -0.52, room: 0.14, release: 0.06, amp: AMP_LEFT },
  rockBass: { make: rockBass, keys: [31, 31, 41, 41], level: 0.78, pan: 0, room: 0.03, release: 0.04 },
  rockSnare: { make: rockSnare, keys: [60, 60, 60], fixed: true, level: 0.64, pan: 0.04, room: 0.22 },
  strings: { make: strings, keys: [45, 55, 65, 75, 85], level: 0.36, pan: 0.2, room: 0.4, release: 0.18 },
  shortStrings: { make: shortStrings, keys: [45, 55, 65, 75, 85], level: 0.42, pan: 0.25, room: 0.3, release: 0.08 },
  plucked: { make: plucked, keys: [43, 53, 63, 73, 83], level: 0.6, pan: -0.2, room: 0.3, release: 0.1 },
  brass: { make: brass, keys: [48, 58, 68, 78], level: 0.57, pan: -0.18, room: 0.25, release: 0.06 },
  trumpet: { make: trumpet, keys: [60, 69, 78, 87], level: 0.45, pan: 0.05, room: 0.28, release: 0.06 },
  saxophone: { make: saxophone, keys: [56, 65, 74, 83], level: 0.40, pan: 0.05, room: 0.24, release: 0.06 },
  flute: { make: flute, keys: [67, 76, 85], level: 0.23, pan: 0.1, room: 0.32, release: 0.07 },
  clarinet: { make: clarinet, keys: [55, 65, 75, 85], level: 0.20, pan: -0.1, room: 0.24, release: 0.05 },
  whistle: { make: whistle, keys: [74, 84, 94], level: 0.24, pan: 0.08, room: 0.35, release: 0.06 },
  choir: { make: choir, keys: [50, 60, 70, 80], level: 0.3, pan: -0.15, room: 0.5, release: 0.25 },
  pad: { make: pad, keys: [45, 57, 69, 81], level: 0.34, pan: 0, room: 0.4, release: 0.3 },
  superSaw: { make: superSaw, keys: [48, 57, 66, 75, 84], level: 0.52, pan: 0, room: 0.22, release: 0.06 },
  lead: { make: lead, keys: [60, 69, 78, 87], level: 0.44, pan: 0.06, room: 0.28, release: 0.06 },
  marimba: { make: clang(0.9, [[1, 1, 0.3], [3.98, 0.35, 0.06], [9.2, 0.12, 0.025]], 0.2), keys: [48, 60, 72, 84], level: 0.31, pan: 0.3, room: 0.22, release: 0.2 },
  vibraphone: { make: clang(2.4, [[1, 1, 1.1], [3.99, 0.28, 0.3], [10.1, 0.07, 0.06]], 0.06), keys: [53, 65, 77, 89], level: 0.31, pan: 0.3, room: 0.3, release: 0.3 },
  glockenspiel: { make: clang(1.8, [[1, 1, 0.7], [2.76, 0.4, 0.3], [5.4, 0.2, 0.12]], 0.15), keys: [72, 84, 96], level: 0.27, pan: 0.35, room: 0.35, release: 0.4 },
  musicBox: { make: clang(1.7, [[1, 1, 0.55], [2, 0.18, 0.3], [4.1, 0.3, 0.2], [6.8, 0.14, 0.08]], 0.12), keys: [65, 77, 89], level: 0.4, pan: 0.2, room: 0.35, release: 0.4 },
  kalimba: { make: clang(1.2, [[1, 1, 0.4], [2.01, 0.12, 0.2], [5.9, 0.22, 0.05], [6.3, 0.16, 0.04]], 0.22), keys: [55, 67, 79], level: 0.55, pan: 0.3, room: 0.28, release: 0.25 },
  bell: { make: clang(3, [[0.5, 0.4, 1.8], [1, 1, 1.2], [1.19, 0.5, 0.9], [1.5, 0.35, 0.7], [2, 0.5, 0.6], [2.74, 0.25, 0.35], [4.1, 0.12, 0.2]], 0.1), keys: [50, 62, 74], level: 0.34, pan: -0.3, room: 0.45, release: 0.8 },

  kick: { make: kick, level: 1.01, pan: 0, room: 0.03 },
  deepKick: { make: deepKick, level: 0.78, pan: 0, room: 0.03 },
  snare: { make: snare, level: 0.79, pan: 0.04, room: 0.16 },
  tightSnare: { make: tightSnare, level: 0.52, pan: 0.04, room: 0.12 },
  rim: { make: rim, level: 0.51, pan: 0.2, room: 0.2 },
  clap: { make: clap, level: 0.73, pan: -0.06, room: 0.18 },
  hat: { make: hat, level: 0.63, pan: 0.3, room: 0.04 },
  openHat: { make: openHat, level: 0.48, pan: 0.3, room: 0.06 },
  ride: { make: ride, level: 0.43, pan: -0.35, room: 0.1 },
  crash: { make: crash, level: 0.42, pan: -0.25, room: 0.2 },
  riser: { make: riser, level: 0.34, pan: 0, room: 0.2 },
  shaker: { make: shaker, level: 0.43, pan: -0.4, room: 0.06 },
  tambourine: { make: tambourine, level: 0.60, pan: 0.4, room: 0.1 },
  sleighBells: { make: sleighBells, level: 0.33, pan: -0.35, room: 0.2 },
  tom: { make: tom, keys: [45], level: 0.6, pan: 0.15, room: 0.15, release: 0.3 },
  conga: { make: conga, keys: [58], level: 0.4, pan: 0.35, room: 0.12, release: 0.3 },
  timpani: { make: timpani, keys: [43], level: 0.6, pan: -0.1, room: 0.3, release: 0.5 },
};
