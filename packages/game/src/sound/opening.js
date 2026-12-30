// The sounds of the logo arriving when the game opens: the engine and the fire come closer, each letter plays a note and the wheel brakes.
import { createLiveEngine } from './engine-synth.js';
import { createHiss } from './hiss.js';

const LETTERS = [67, 71, 74, 77, 79, 83, 86]; // G7, which leads into the music of the menu.
const pitch = (key) => 440 * 2 ** ((key - 69) / 12);

// `at` holds the moments of the opening, in seconds from its start, and `elapsed` how much of it has already gone by in silence. Returns a function that silences what is left.
export function playArrival(ctx, exit, at, elapsed) {
  const start = ctx.currentTime + 0.02 - elapsed, bus = ctx.createGain(), noise = createHiss(ctx);
  bus.connect(exit);
  function volume(level, t, dur, attack, destination = bus) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, t);
    g.gain.exponentialRampToValueAtTime(level, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    g.connect(destination);
    return g;
  }
  function tone(kind, from, to, bend, when, dur, level, attack = 0.006) {
    if (when < elapsed) return;
    const t = start + when, o = ctx.createOscillator();
    o.type = kind;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + bend);
    o.connect(volume(level, t, dur, attack));
    o.start(t); o.stop(t + dur);
  }
  function air(kind, from, to, when, dur, level, attack = 0.005) {
    if (when < elapsed) return;
    const t = start + when, source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    source.buffer = noise; source.loop = true;
    filter.type = kind; filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + dur);
    source.connect(filter).connect(volume(level, t, dur, attack));
    source.start(t); source.stop(t + dur);
  }

  // The engine crosses from the left with the wheel.
  const engineVolume = ctx.createGain(), side = ctx.createStereoPanner(), engine = createLiveEngine(ctx, engineVolume);
  engineVolume.connect(side).connect(bus);
  if (elapsed < at.brake) {
    side.pan.setValueAtTime(-0.8 + 1.25 * elapsed / at.land, start + elapsed);
    side.pan.linearRampToValueAtTime(0.45, start + at.land);
    engineVolume.gain.setValueAtTime(0.0005, start + elapsed);
    engineVolume.gain.exponentialRampToValueAtTime(1.25, start + Math.max(at.firstLetter * 0.8, elapsed + 0.05));
    engineVolume.gain.setValueAtTime(1.25, start + Math.max(at.brake, elapsed + 0.05));
    engineVolume.gain.exponentialRampToValueAtTime(0.0005, start + at.land + 0.25);
  } else engineVolume.gain.value = 0;
  for (let t = elapsed; t < at.land + 0.3; t += 1 / 60)
    engine.update({ speed: t < at.brake ? 24 + 16 * t / at.brake : 0, throttle: t < at.brake, active: t < at.land + 0.1 }, start + t);
  air('bandpass', 260, 1500, 0, at.firstLetter, 0.2, at.firstLetter * 0.95);

  LETTERS.forEach((key, i) => {
    const when = at.firstLetter + i * at.letterGap, f = pitch(key);
    tone('triangle', f * 0.7, f, 0.035, when, 0.34, 0.3);
    tone('sine', f * 1.4, f * 2, 0.035, when, 0.2, 0.12);
    air('bandpass', 2400, 2400, when, 0.03, 0.12, 0.002);
  });
  // The tires squeal, and the wheel lands with a thump and a cymbal.
  for (const f of [1750, 2130, 2620]) tone('sawtooth', f, f * 0.8, 0.36, at.brake, 0.36, 0.02, 0.06);
  air('bandpass', 2600, 1700, at.brake, 0.36, 0.12);
  tone('sine', 135, 46, 0.1, at.land, 0.16, 0.75, 0.003);
  air('highpass', 4200, 6500, at.land, 1.1, 0.17);

  setTimeout(() => bus.disconnect(), (at.land + 1.5 - elapsed) * 1000); // An engine never stops by itself.
  return () => bus.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
}
