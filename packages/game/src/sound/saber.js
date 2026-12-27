// The shield sounds like a laser sword, with a hum on activation and an electric crack when it blocks a hit.
import { createHiss } from './hiss.js';

const ACTIVATION_VOLUME = 0.5, IMPACT_VOLUME = 0.45; // At the same level as the other powers.

// `exit` returns where the sound goes, which depends on how far away the kart is.
export function createSaber(ctx, exit) {
  const noise = createHiss(ctx);

  // Volume and brightness follow lists of [seconds, value].
  const follow = (param, points, t) => points.forEach(([at, v], i) => (i ? param.exponentialRampToValueAtTime(v, t + at) : param.setValueAtTime(v, t + at)));
  function bus(kind, glow, volume, t, q, level) {
    const filter = ctx.createBiquadFilter(), g = ctx.createGain();
    filter.type = kind;
    filter.Q.value = q;
    follow(filter.frequency, glow, t);
    follow(g.gain, volume.map(([at, v]) => [at, v * level]), t);
    filter.connect(g).connect(exit());
    return filter;
  }
  // Two nearly matched waves beat against each other to make the hum waver.
  function buzz(tones, destination, t, dur) {
    const wobble = ctx.createGain(), wave = ctx.createOscillator(), depth = ctx.createGain();
    wobble.gain.value = 0.8;
    wave.frequency.value = 13;
    depth.gain.value = 0.2;
    wave.connect(depth).connect(wobble.gain);
    wobble.connect(destination);
    wave.start(t); wave.stop(t + dur);
    for (const times of [1, 1.013, 2.006]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      follow(o.frequency, tones.map(([at, f]) => [at, f * times]), t);
      o.connect(wobble);
      o.start(t); o.stop(t + dur);
    }
  }
  function breath(destination, t, dur) {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.connect(destination);
    s.start(t); s.stop(t + dur);
  }

  return {
    enable() {
      const t = ctx.currentTime;
      buzz([[0, 62], [0.2, 172], [0.42, 118], [1.5, 112]], bus('lowpass', [[0, 350], [0.2, 3000], [0.5, 1300], [1.5, 500]], [[0, 0.001], [0.05, 0.17], [0.45, 0.13], [1, 0.08], [1.5, 0.001]], t, 3, ACTIVATION_VOLUME), t, 1.55);
      breath(bus('bandpass', [[0, 500], [0.24, 3600], [0.5, 1500]], [[0, 0.001], [0.08, 0.2], [0.5, 0.001]], t, 1.6, ACTIVATION_VOLUME), t, 0.55);
    },
    bump() {
      const t = ctx.currentTime;
      buzz([[0, 420], [0.1, 165], [0.6, 95]], bus('lowpass', [[0, 5000], [0.15, 2200], [0.6, 500]], [[0, 0.2], [0.12, 0.13], [0.6, 0.001]], t, 4, IMPACT_VOLUME), t, 0.65);
      breath(bus('bandpass', [[0, 5200], [0.3, 1300]], [[0, 0.42], [0.07, 0.12], [0.13, 0.26], [0.34, 0.001]], t, 0.9, IMPACT_VOLUME), t, 0.36);
    },
  };
}
