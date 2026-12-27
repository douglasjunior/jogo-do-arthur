// Powers keep sounding while they last: missiles, boomerangs, shields, and comets. Each is louder the closer it is.
import { createHiss } from './hiss.js';
import { loudness } from './distance.js';

const SPIN = 5.4; // Beats per second, two for each turn that the boomerang makes on screen.
const FADE = 0.05, SILENCE = 0.4; // Seconds.

// Range in meters. The volume stands out over the engine and music up close without covering them.
function createVoice(ctx, exit, build, { range, high }) {
  let parts = null;
  // The sources exist only while the power lasts, so an idle race spends nothing on them.
  return function update(distance) {
    const t = ctx.currentTime, level = loudness(distance, range) * high;
    if (level && !parts) {
      const volume = ctx.createGain();
      volume.gain.value = 0;
      volume.connect(exit);
      parts = { volume, sources: build(volume) };
      for (const source of parts.sources) source.start(t);
    }
    if (!parts) return;
    parts.volume.gain.setTargetAtTime(level, t, FADE);
    if (level) return;
    for (const source of parts.sources) source.stop(t + SILENCE);
    parts = null;
  };
}

export function createNearbySounds(ctx, exit) {
  const noise = createHiss(ctx);
  const gain = (value, destination) => { const g = ctx.createGain(); g.gain.value = value; g.connect(destination); return g; };
  const filter = (kind, f, q, destination) => {
    const b = ctx.createBiquadFilter();
    b.type = kind; b.frequency.value = f; b.Q.value = q;
    b.connect(destination);
    return b;
  };
  const wind = (destination) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(destination); return s; };
  const wave = (kind, f, destination) => { const o = ctx.createOscillator(); o.type = kind; o.frequency.value = f; o.connect(destination); return o; };

  // Each arm of the boomerang cuts the air once per turn: vum, vum, vum.
  function boomerang(exit) {
    const beat = gain(0.5, exit), depth = gain(0.5, beat.gain);
    const breeze = filter('bandpass', 620, 1.4, gain(1.5, beat));
    const body = gain(0.3, beat), low = wave('triangle', 175, body);
    const swing = wave('sine', SPIN, depth);
    swing.connect(gain(330, breeze.frequency));
    swing.connect(gain(45, low.frequency));
    return [swing, low, wind(breeze)];
  }
  // A small rocket: a rushing flame and a wavering whistle.
  function missile(exit) {
    const flame = wind(filter('bandpass', 1100, 0.7, gain(0.42, exit)));
    const whistle = wave('triangle', 760, gain(0.1, exit)), buzz = wave('sawtooth', 128, filter('lowpass', 900, 1, gain(0.16, exit)));
    const flutter = wave('sine', 11, gain(38, whistle.frequency));
    return [flame, whistle, buzz, flutter];
  }
  // The energy sword of the shield stays lit: a steady hum from two nearly matched waves, with a little crackle.
  function shield(exit) {
    const glow = filter('lowpass', 950, 2, gain(0.5, exit)), sources = [112, 113.4, 224.6].map((f) => wave('sawtooth', f, glow));
    const sway = wave('sine', 0.9, gain(320, glow.frequency));
    return [...sources, sway, wind(filter('bandpass', 3400, 2, gain(0.05, exit)))];
  }
  // A comet rushes by with a trembling shimmer.
  function comet(exit) {
    const tremble = gain(0.65, exit), flicker = wave('sine', 9, gain(0.35, tremble.gain));
    const chime = [1047, 1319, 1568].map((f) => wave('triangle', f, gain(0.09, tremble)));
    return [flicker, ...chime, wind(filter('highpass', 2600, 0.7, gain(0.16, tremble)))];
  }

  const voices = {
    boomerang: createVoice(ctx, exit, boomerang, { range: 110, high: 0.65 }),
    missile: createVoice(ctx, exit, missile, { range: 110, high: 0.65 }),
    shield: createVoice(ctx, exit, shield, { range: 45, high: 0.12 }),
    comet: createVoice(ctx, exit, comet, { range: 70, high: 0.6 }),
  };
  // Distances in meters from the closest one of each kind. Infinity means that there is none.
  return (distances) => { for (const kind in voices) voices[kind](distances[kind]); };
}
