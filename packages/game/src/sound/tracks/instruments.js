// Track instruments use synthesized waves and noise.
export const freq = (key) => 440 * 2 ** ((key - 69) / 12);

// Expand each bar of [note, duration in steps] pairs into one slot per step. Zero means a rest.
export const expandSteps = (bars) => bars.flatMap((c) => c.flatMap(([key, duration]) => [{ key, duration }, ...Array(duration - 1).fill(null)]));

export function createInstruments(ctx, exit, volume) {
  const destination = ctx.createGain();
  destination.gain.value = volume;
  destination.connect(exit);
  const filter = (type, frequency) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; return f; };
  // The sweet filter softens harsh highs. The bass filter is for bass and chords.
  const sweet = filter('lowpass', 3000), bass = filter('lowpass', 1500);
  sweet.connect(destination);
  bass.connect(destination);
  // Decaying echoes give the impression of a large space.
  const echo = ctx.createGain(), delay = ctx.createDelay(1), lap = ctx.createGain(), dampen = filter('lowpass', 1800);
  delay.delayTime.value = 0.36;
  lap.gain.value = 0.36;
  echo.connect(destination);
  echo.connect(delay).connect(dampen).connect(lap).connect(delay);
  lap.connect(destination);

  // Narrow pulse wave used by old video games.
  const H = 16, sine = new Float32Array(H), cos = new Float32Array(H);
  for (let n = 1; n < H; n++) cos[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25);
  const narrow = ctx.createPeriodicWave(cos, sine);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate), data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  // A sustained note with a breath-like attack.
  function note(kind, key, t, duration, vol, to = sweet) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    if (kind === 'narrow') o.setPeriodicWave(narrow); else o.type = kind;
    o.frequency.value = freq(key);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.setTargetAtTime(vol * 0.55, t + 0.006, 0.05);
    g.gain.setTargetAtTime(0, t + duration, 0.018);
    o.connect(g).connect(to);
    o.start(t);
    o.stop(t + duration + 0.12);
  }
  // A note that starts strong and fades. Timbre uses [frequency multiplier, volume] pairs.
  function touch(harmonics, key, t, duration, vol, to = sweet) {
    for (const [times, part] of harmonics) {
      const o = ctx.createOscillator(), g = ctx.createGain(), decayTime = duration / Math.sqrt(times);
      o.frequency.value = freq(key) * times;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * part, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0004, t + decayTime);
      o.connect(g).connect(to);
      o.start(t);
      o.stop(t + decayTime + 0.02);
    }
  }
  function kick(t, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.1);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.13);
    o.connect(g).connect(destination);
    o.start(t);
    o.stop(t + 0.15);
  }
  function collision(t, kind, f, duration, vol) {
    const b = ctx.createBufferSource(), g = ctx.createGain(), cut = filter(kind, f);
    b.buffer = noise;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + duration);
    b.connect(cut).connect(g).connect(destination);
    b.start(t);
    b.stop(t + duration + 0.02);
  }
  return { note, touch, kick, collision, sweet, bass, echo };
}
export const PIANO = [[1, 1], [2, 0.32], [3, 0.12], [4, 0.05]];
export const BELL = [[1, 1], [2.76, 0.28], [5.4, 0.1]];
export const PIZZICATO = [[1, 1], [2, 0.5], [3, 0.2]];
export const WOOD = [[1, 1], [4, 0.3]];
