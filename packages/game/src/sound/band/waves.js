// Building blocks for drawing instrument samples: single-cycle waves, filters, noise and seamless loops.
export const RATE = 32000; // Samples per second. Plenty for music under the engines, and light on memory.
const SIZE = 2048, TAU = Math.PI * 2;
export const hertz = (key) => 440 * 2 ** ((key - 69) / 12);

// Always the same noise, so an instrument sounds alike on every device.
export function createNoise(seed = 1) {
  let s = seed * 7919;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return s / 2147483648; };
}

// One cycle of a wave, from the strength of each harmonic. Harmonics too high for the sample rate are left out.
export function cycle(f, strength) {
  const wave = new Float32Array(SIZE), top = Math.min(60, Math.floor(RATE * 0.45 / f));
  for (let n = 1; n <= top; n++) {
    const a = strength(n);
    if (a) for (let i = 0; i < SIZE; i++) wave[i] += a * Math.sin(TAU * n * i / SIZE);
  }
  return wave;
}
export const saw = (n) => 0.6 / n;
export const square = (n) => (n % 2 ? 0.8 / n : 0);
export const pulse = (width) => (n) => 0.9 / n * Math.sin(Math.PI * n * width);

// Reads a cycle at a frequency that may change along the note.
export function createOscillator(wave, phase = 0) {
  let at = phase * SIZE;
  return (f) => {
    at = (at + f * SIZE / RATE) % SIZE;
    const i = at | 0, next = i + 1 === SIZE ? 0 : i + 1;
    return wave[i] + (wave[next] - wave[i]) * (at - i);
  };
}
// Lowpass, bandpass and highpass in one, with a frequency that may change along the note.
export function createFilter(kind = 'low', q = 0.7) {
  let low = 0, band = 0;
  return (x, f) => {
    const g = Math.tan(Math.PI * Math.min(f, RATE * 0.45) / RATE), k = 1 / q, high = (x - low - (g + k) * band) / (1 + g * (g + k));
    const b = band + g * high, l = low + g * b;
    band = b + g * high;
    low = l + g * b;
    return kind === 'low' ? l : kind === 'band' ? b * k : high;
  };
}

export function draw(seconds, sampleAt) {
  const data = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < data.length; i++) data[i] = sampleAt(i / RATE, i);
  return data;
}
export function normalize(data, peak = 0.9) {
  let top = 0;
  for (const x of data) top = Math.max(top, Math.abs(x));
  if (top) for (let i = 0; i < data.length; i++) data[i] *= peak / top;
  return data;
}
export function fadeOut(data, seconds = 0.02) {
  const n = Math.min(data.length, Math.round(seconds * RATE));
  for (let i = 0; i < n; i++) data[data.length - 1 - i] *= i / n;
  return data;
}
// Makes the end of the sample flow into the start of its loop, so a held note never clicks.
export function loop(data, from) {
  const start = Math.round(from * RATE), fade = Math.min(start, data.length - start) >> 1, end = data.length;
  for (let i = 0; i < fade; i++) {
    const part = i / fade, a = end - fade + i;
    data[a] = data[a] * Math.cos(part * Math.PI / 2) + data[start - fade + i] * Math.sin(part * Math.PI / 2);
  }
  return { data, loop: [start / RATE, end / RATE] };
}
// A plucked string: a burst of noise runs around a loop that softens it on each turn.
export function pluck(key, seconds, { bright = 0.5, sustain = 0.996, seed = 3, position = 0.18 }) {
  const f = hertz(key), length = RATE / f - 0.5, size = Math.floor(length), rest = length - size, noise = createNoise(seed), line = new Float32Array(size + 1);
  let soft = 0;
  for (let i = 0; i < size; i++) { soft += (noise() - soft) * bright; line[i] = soft; }
  const picked = Float32Array.from(line, (x, i) => x - line[(i + Math.floor(size * position)) % size]); // Where the finger touches the string.
  let at = 0, before = 0;
  return draw(seconds, () => {
    const next = (at + 1) % size, x = picked[at] * (1 - rest) + picked[next] * rest, y = (x + before) * 0.5;
    before = x;
    picked[at] = y * sustain;
    at = next;
    return x;
  });
}
// A struck body, such as a bar or a bell. Each mode is [frequency multiplier, strength, seconds to fade].
export function strike(key, seconds, modes, click = 0) {
  const f = hertz(key), noise = createNoise(5);
  const parts = modes.filter(([times]) => f * times < RATE * 0.45).map(([times, strength, decay]) => ({ w: TAU * f * times, strength, decay }));
  return draw(seconds, (t) => {
    let x = click ? noise() * click * Math.exp(-t * 400) : 0;
    for (const { w, strength, decay } of parts) x += strength * Math.sin(w * t) * Math.exp(-t / decay);
    return x * Math.min(1, t * 1500);
  });
}
