import { describe, expect, it } from '@rstest/core';
import { createAdvanceLimit } from '../src/net/advance.js';

const create = (curvatureAt = () => 0) => {
  const limit = createAdvanceLimit({ curvatureAt, finishLine: 1000 });
  limit.reset(0);
  return limit;
};

describe('advance limit', () => {
  it('gives room for bumps and grows with the time between positions', () => {
    const limit = create();
    expect(limit.move({ s: 0, d: 0, time: 1000 }, 40)).toBe(25);
    expect(limit.move({ s: 40, d: 0, time: 2000 }, 40)).toBe(75);
    // Room that was not used does not add up.
    expect(limit.move({ s: 40, d: 0, time: 3000 }, 40)).toBe(115);
    expect(limit.move({ s: 40, d: 0, time: 3000 }, 40)).toBe(65);
  });

  it('keeps the limit behind a kart that jumped until it could have come that far', () => {
    const limit = create();
    limit.move({ s: 0, d: 0, time: 0 }, 40);
    expect(limit.move({ s: 300, d: 0, time: 100 }, 40)).toBe(30);
    expect(limit.move({ s: 340, d: 0, time: 1100 }, 40)).toBe(80);
    expect(limit.move({ s: 360, d: 0, time: 9100 }, 40)).toBeGreaterThan(360);
  });

  it('allows more on the inside of a curve, even one between two positions', () => {
    const limit = create((s) => (s > 10 && s < 20 ? 0.03 : 0));
    limit.move({ s: 0, d: 15, time: 0 }, 40);
    expect(limit.move({ s: 40, d: 15, time: 1000 }, 40)).toBeCloseTo(25 + 50 / 0.55);
    expect(limit.move({ s: 80, d: 15, time: 2000 }, 40)).toBeCloseTo(65 + 50);
  });

  it('remembers when the kart was last seen before the line', () => {
    const limit = create();
    limit.move({ s: 980, d: 0, time: 500 }, 40);
    expect(limit.crossedAfter).toBe(null);
    expect(limit.furthestAt(1500, 40, 0)).toBe(75);
    limit.move({ s: 1010, d: 0, time: 1200 }, 40);
    expect(limit.crossedAfter).toBe(500);
  });
});
