import { describe, expect, it } from '@rstest/core';

import { createClock } from '../src/net/clock.js';

describe('clock', () => {
  it('starts with no measurements and zero offset', () => {
    let time = 500;
    const clock = createClock(() => time);

    expect(clock.rtt()).toBeNull();
    expect(clock.jitter()).toBeNull();
    expect(clock.offset()).toBe(0);
    expect(clock.toRemote()).toBe(500);
    expect(clock.toLocal(500)).toBe(500);
  });

  it('computes smoothed rtt, jitter, and offset from samples', () => {
    let time = 120;
    const clock = createClock(() => time);

    // Remote clock is 1000 ms ahead of local clock.
    // Sent at 100, received at 120 -> rtt = 20, midpoint = 110, remote = 1110 -> offset = 1000.
    expect(clock.sample(100, 1110)).toBe(true);
    expect(clock.rtt()).toBe(20);
    expect(clock.jitter()).toBe(0);
    expect(clock.offset()).toBe(1000);
    expect(clock.toRemote(200)).toBe(1200);
    expect(clock.toLocal(1200)).toBe(200);

    // Second sample with rtt = 40 -> smoothed rtt = 20 + (40 - 20) * 0.2 = 24, jitter = 20 * 0.25 = 5.
    expect(clock.sample(200, 1220, 240)).toBe(true);
    expect(clock.rtt()).toBe(24);
    expect(clock.jitter()).toBe(5);
  });

  it('keeps the lowest-rtt offset across a slow outlier and rolls the 16-sample window', () => {
    const clock = createClock(() => 0);

    // Good fast sample: rtt = 10, offset = 500.
    clock.sample(100, 605, 110);
    expect(clock.offset()).toBe(500);

    // One slow outlier with rtt = 300 and skewed offset = 900 must not move the offset.
    clock.sample(200, 1250, 500);
    expect(clock.offset()).toBe(500);

    // Push 15 more samples at offset = 700, rtt = 20 so the original 10 ms sample ages out of the 16-sample window.
    for (let i = 0; i < 15; i++) {
      const sent = 1000 + i * 100;
      clock.sample(sent, sent + 10 + 700, sent + 20);
    }
    expect(clock.offset()).toBe(700);

    // A faster sample inside the window takes over immediately.
    clock.sample(5000, 5003 + 750, 5006);
    expect(clock.offset()).toBe(750);
  });

  it('ignores invalid or negative-rtt samples', () => {
    const clock = createClock(() => 50);

    expect(clock.sample(100, 200, 90)).toBe(false);
    expect(clock.sample(NaN, 200, 100)).toBe(false);
    expect(clock.sample(100, Infinity, 120)).toBe(false);
    expect(clock.rtt()).toBeNull();
  });

  it('uses performance.now by default when no clock function is passed', () => {
    const clock = createClock();
    expect(typeof clock.toRemote()).toBe('number');
  });
});
