// The parts that the sounds are built from. Each one is already connected to its destination.
import { createHiss } from './hiss.js';

export function createParts(ctx) {
  const noise = createHiss(ctx);
  return {
    gain(value, destination) {
      const g = ctx.createGain();
      g.gain.value = value;
      g.connect(destination);
      return g;
    },
    filter(kind, f, q, destination) {
      const b = ctx.createBiquadFilter();
      b.type = kind; b.frequency.value = f; b.Q.value = q;
      b.connect(destination);
      return b;
    },
    wind(destination) {
      const s = ctx.createBufferSource();
      s.buffer = noise; s.loop = true;
      s.connect(destination);
      return s;
    },
    wave(kind, f, destination) {
      const o = ctx.createOscillator();
      o.type = kind; o.frequency.value = f;
      o.connect(destination);
      return o;
    },
  };
}

// Volume and brightness follow lists of [seconds, value].
export const follow = (param, points, t) => points.forEach(([at, v], i) => (i ? param.exponentialRampToValueAtTime(v, t + at) : param.setValueAtTime(v, t + at)));
