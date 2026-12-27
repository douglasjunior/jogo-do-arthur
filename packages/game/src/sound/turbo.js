// The turbo sound layers an ignition pop, rushing flame, and a toy engine revving up.
import { createHiss } from './hiss.js';

const VOLUME = 0.8;

// `exit` returns where the sound goes, which depends on how far away the kart is.
export function createTurbo(ctx, exit) {
  const noise = createHiss(ctx);
  const follow = (param, points, t) => points.forEach(([at, v], i) => (i ? param.exponentialRampToValueAtTime(v, t + at) : param.setValueAtTime(v, t + at)));
  function volume(points, t) {
    const g = ctx.createGain();
    follow(g.gain, points.map(([at, v]) => [at, v * VOLUME]), t);
    g.connect(exit());
    return g;
  }
  function filter(kind, q, tones, t, destination) {
    const f = ctx.createBiquadFilter();
    f.type = kind;
    f.Q.value = q;
    follow(f.frequency, tones, t);
    f.connect(destination);
    return f;
  }
  function play(font, destination, t, dur) {
    font.connect(destination);
    font.start(t); font.stop(t + dur);
  }
  function wave(kind, tones, t) {
    const o = ctx.createOscillator();
    o.type = kind;
    follow(o.frequency, tones, t);
    return o;
  }
  function wind() {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    return s;
  }

  // Ignition pairs a short rounded hit with a sharp click.
  function ignition(t) {
    play(wave('sine', [[0, 230], [0.13, 62]], t), volume([[0, 0.001], [0.008, 0.5], [0.18, 0.001]], t), t, 0.2);
    play(wind(), filter('highpass', 0.7, [[0, 1800]], t, volume([[0, 0.16], [0.06, 0.001]], t)), t, 0.07);
  }
  // The flame noise opens quickly, flickers, and fades.
  function flame(t) {
    const wobble = ctx.createGain(), depth = ctx.createGain();
    wobble.gain.value = 0.82;
    depth.gain.value = 0.18;
    play(wave('sine', [[0, 31], [1.1, 19]], t), depth, t, 1.2);
    depth.connect(wobble.gain);
    wobble.connect(volume([[0, 0.001], [0.05, 0.24], [0.4, 0.17], [1.15, 0.001]], t));
    play(wind(), filter('lowpass', 2.5, [[0, 450], [0.16, 3600], [0.5, 1900], [1.15, 420]], t, wobble), t, 1.2);
  }
  // Two nearly matched high notes and their fifth rise together through a filter.
  function engine(t) {
    const f = filter('lowpass', 1, [[0, 900], [0.35, 2600], [0.95, 900]], t, volume([[0, 0.001], [0.07, 0.05], [0.45, 0.04], [0.95, 0.001]], t));
    for (const times of [1, 1.008, 1.5]) play(wave('sawtooth', [[0, 262 * times], [0.38, 587 * times], [0.95, 659 * times]], t), f, t, 1);
  }
  return () => {
    const t = ctx.currentTime;
    ignition(t); flame(t); engine(t);
  };
}
