// Short sounds for releasing, deploying, and transforming powers.
import { createHiss } from './hiss.js';

// `exit` returns where the sound goes, which depends on how far away the kart is.
export function createReleases(ctx, exit) {
  const noise = createHiss(ctx);
  function volume(level, t, dur, attack) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(exit());
    return g;
  }
  function tone(kind, from, to, level, { at = 0, dur = 0.2, attack = 0.006 } = {}) {
    const t = ctx.currentTime + at, o = ctx.createOscillator();
    o.type = kind;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    o.connect(volume(level, t, dur, attack));
    o.start(t); o.stop(t + dur);
  }
  function air(from, to, level, { at = 0, dur = 0.2, attack = 0.01, q = 1.2 } = {}) {
    const t = ctx.currentTime + at, source = ctx.createBufferSource(), band = ctx.createBiquadFilter();
    source.buffer = noise; source.loop = true;
    band.type = 'bandpass'; band.Q.value = q;
    band.frequency.setValueAtTime(from, t);
    band.frequency.exponentialRampToValueAtTime(to, t + dur);
    source.connect(band).connect(volume(level, t, dur, attack));
    source.start(t); source.stop(t + dur);
  }
  return {
    // The thread shoots out and sticks: "fwip, tup".
    web() {
      air(1100, 4200, 1.3, { dur: 0.17, attack: 0.05, q: 2.5 });
      tone('triangle', 900, 300, 0.2, { at: 0.13, dur: 0.12 });
      air(700, 420, 0.6, { at: 0.14, dur: 0.1 });
    },
    // A hollow box knocks twice on the road.
    trap() {
      for (const [at, level] of [[0, 1], [0.12, 0.55]]) {
        tone('triangle', 330, 170, 0.3 * level, { at, dur: 0.13 });
        air(1500, 700, 0.28 * level, { at, dur: 0.05, attack: 0.003 });
      }
    },
    deployOrbit() {
      air(600, 3200, 0.75, { dur: 0.26, attack: 0.035 });
      [510, 690, 930].forEach((f, i) => tone('triangle', f, f * 1.12, 0.16, { at: i * 0.055, dur: 0.12 }));
    },
    // The kart swells in three deep steps.
    giant() {
      [98, 131, 175].forEach((f, i) => {
        tone('sawtooth', f, f * 1.5, 0.11, { at: i * 0.12, dur: 0.24, attack: 0.03 });
        tone('triangle', f * 2, f * 3, 0.24, { at: i * 0.12, dur: 0.24, attack: 0.03 });
      });
    },
    // A sparkle that climbs as the kart lights up.
    comet() {
      [784, 1047, 1319, 1568, 2093].forEach((f, i) => tone('triangle', f, f * 1.01, 0.15, { at: i * 0.055, dur: 0.3 }));
      air(900, 5200, 0.3, { dur: 0.5, attack: 0.25 });
    },
  };
}
