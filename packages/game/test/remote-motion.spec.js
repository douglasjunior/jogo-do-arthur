import { describe, expect, it } from '@rstest/core';

import { STALE_AFTER, createRemoteMotion } from '../src/net/remote-motion.js';

function makeSample(overrides = {}) {
  return {
    time: 1000,
    s: 100,
    d: 0,
    a: 0,
    v: 30,
    steering: 0,
    h: 0,
    turbo: false,
    ...overrides,
  };
}

describe('remote-motion', () => {
  it('returns null before the first sample and ignores old or repeated samples', () => {
    const motion = createRemoteMotion();
    expect(motion.state()).toBeNull();
    expect(motion.step(0.016)).toBeNull();

    expect(motion.push(makeSample({ time: 1000, s: 100 }), 1000)).toBe(true);
    expect(motion.push(makeSample({ time: 1000, s: 200 }), 1000)).toBe(false);
    expect(motion.push(makeSample({ time: 950, s: 200 }), 1000)).toBe(false);
    expect(motion.state().s).toBeCloseTo(100, 5);
  });

  it('keeps the last drift reported through a sample that does not carry it', () => {
    const motion = createRemoteMotion();
    const drift = () => { const { driftLevel, driftBoost } = motion.state(); return [driftLevel, driftBoost]; };
    motion.push(makeSample({ driftLevel: 2, driftBoost: true }));
    motion.push(makeSample({ time: 1050 }));
    expect(drift()).toEqual([2, true]);
    motion.push(makeSample({ time: 1100, driftLevel: 0, driftBoost: false }));
    expect(drift()).toEqual([0, false]);
  });

  it('predicts forward from sample time using track curvature and stays inside track limits', () => {
    const motion = createRemoteMotion({
      curvatureAt: () => 0.01,
      limitAt: () => 15,
    });

    // 100 ms in the past: should predict 0.1 s forward immediately.
    motion.push(makeSample({ time: 1000, s: 50, d: 10, a: 0, v: 40, turbo: true }), 1100);
    const s0 = motion.state();
    expect(s0.s).toBeGreaterThan(54);
    expect(s0.a).toBeLessThan(0);
    expect(s0.turbo).toBe(true);

    // Pushing toward the wall clamps d to the track limit.
    const clamped = createRemoteMotion({ limitAt: () => 15 });
    clamped.push(makeSample({ time: 1200, s: 60, d: 14, a: Math.PI / 2, v: 30 }), 1200);
    const s1 = clamped.step(0.2);
    expect(s1.d).toBe(15);

    // Non-positive dt returns current state without advancing.
    expect(clamped.step(0).s).toBe(s1.s);
  });

  it('fades small corrections smoothly and jumps immediately above the threshold', () => {
    const motion = createRemoteMotion({ jumpThreshold: 10, fadeRate: 10 });

    motion.push(makeSample({ time: 1000, s: 100, d: 0, v: 0 }), 1000);
    // Small correction (4 m): visible position starts at previous (100) and fades toward 104.
    motion.push(makeSample({ time: 1050, s: 104, d: 2, a: 0.2, h: 1, v: 0 }), 1050);
    expect(motion.state().s).toBeCloseTo(100, 5);

    const mid = motion.step(0.1);
    expect(mid.s).toBeGreaterThan(102);
    expect(mid.s).toBeLessThan(104);

    // After enough time, error decays to zero.
    const settled = motion.step(2);
    expect(settled.s).toBe(104);
    expect(settled.d).toBe(2);
    expect(settled.h).toBe(1);

    // Large correction (25 m > 10 m threshold): snaps immediately.
    motion.push(makeSample({ time: 1200, s: 129, d: 0, v: 0 }), 1200);
    expect(motion.state().s).toBe(129);
  });

  it('slows down to a stop after 0.5 s without news and resets cleanly', () => {
    const motion = createRemoteMotion();
    motion.push(makeSample({ time: 1000, s: 0, v: 36 }));

    const beforeStale = motion.step(STALE_AFTER);
    expect(beforeStale.v).toBe(36);

    const slowing = motion.step(0.4);
    expect(slowing.v).toBeGreaterThan(0);
    expect(slowing.v).toBeLessThan(36);

    const stopped = motion.step(5);
    expect(stopped.v).toBe(0);
    const sAtStop = stopped.s;
    expect(motion.step(1).s).toBe(sAtStop);

    motion.reset();
    expect(motion.state()).toBeNull();
  });

  it('keeps a bot angle on a curve, and turns a player kart with the wheel and the curve', () => {
    const angleAfter = (sample) => {
      const motion = createRemoteMotion({ curvatureAt: () => 0.02, steeringRate: 2 });
      motion.push(makeSample({ v: 30, ...sample }), 1000);
      motion.step(0.2);
      return motion.target().a;
    };
    expect(angleAfter({ guided: true, steering: 1 })).toBe(0);
    expect(angleAfter({ steering: 0 })).toBeLessThan(-0.1);
    expect(angleAfter({ steering: 1 })).toBeGreaterThan(angleAfter({ steering: 0 }));
  });

  it('exposes the prediction without the correction that is still fading', () => {
    const motion = createRemoteMotion();
    expect(motion.target()).toBeNull();
    motion.push(makeSample({ time: 1000, d: 0 }), 1000);
    motion.push(makeSample({ time: 1050, d: 4 }), 1050);
    expect(motion.state().d).toBeCloseTo(0, 5);
    expect(motion.target().d).toBeCloseTo(4, 5);
  });
});
