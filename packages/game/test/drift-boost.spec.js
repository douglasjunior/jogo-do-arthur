import { afterAll, beforeAll, describe, expect, it, rs } from '@rstest/core';

const DT = 1 / 60, BEND = 0.02;
let cancelInvalidDriftBoost, driftBoostSpeed, driftLevel, isDriftBoosting, updateDriftBoost;

beforeAll(async () => {
  rs.stubGlobal('navigator', { userAgent: '' });
  rs.stubGlobal('localStorage', { getItem: () => null });
  ({ cancelInvalidDriftBoost, driftBoostSpeed, driftLevel, isDriftBoosting, updateDriftBoost } = await import('../src/race/drift-boost.js'));
});

afterAll(() => rs.unstubAllGlobals());

const kart = (state) => ({ id: 0, hero: { speed: 1 }, d: 0, h: 0, v: 37, steering: 1, driver: 'local', knockback: 0, ...state });

function steps(k, count, { bend = BEND, brake = false } = {}) {
  const events = [];
  for (let i = 0; i < count; i++) {
    const event = updateDriftBoost(k, bend, DT, brake);
    if (event) events.push(event);
  }
  return events;
}

describe('drift boost', () => {
  it.each([
    [1, 24, 18],
    [2, 48, 36],
    [3, 72, 54],
  ])('charges level %i and releases for the corresponding duration', (level, charge, boost) => {
    const k = kart({ d: 19.5 });
    expect(steps(k, 8 + charge - 1)).toEqual(Array.from({ length: level - 1 }, (_, i) => ({ level: i + 1 })));
    expect(driftLevel(k)).toBe(level - 1);
    expect(steps(k, 1)).toEqual([{ level }]);
    expect(driftLevel(k)).toBe(level);
    expect(driftBoostSpeed(k)).toBe(0);

    k.steering = -1;
    expect(steps(k, 1)).toEqual([{ released: true }]);
    expect(driftBoostSpeed(k)).toBeCloseTo(37 * 1.18);
    expect(steps(k, boost - 1)).toEqual([]);
    expect(isDriftBoosting(k)).toBe(true);
    steps(k, 1);
    expect(driftLevel(k)).toBe(0);
    expect(isDriftBoosting(k)).toBe(false);
  });

  it('keeps charge through keyboard taps but only builds it while following a bend', () => {
    const k = kart({ steering: -1 });
    steps(k, 8 + 12, { bend: -BEND });
    k.steering = 0;
    expect(steps(k, 36, { bend: -BEND })).toEqual([]);
    k.steering = -0.2;
    expect(steps(k, 30, { bend: -0.005 })).toEqual([]);
    expect(steps(k, 12, { bend: -BEND })).toEqual([{ level: 1 }]);
    k.steering = 0;
    expect(steps(k, 4, { bend: 0 })).toEqual([]);
    expect(steps(k, 1, { bend: 0 })).toEqual([{ released: true }]);
  });

  it('releases inside a long bend after the player stops turning', () => {
    const k = kart();
    steps(k, 32);
    k.steering = 0;
    expect(steps(k, 39)).toEqual([]);
    expect(steps(k, 1)).toEqual([{ released: true }]);
  });

  it('requires a sustained hard turn with the road before charging', () => {
    const k = kart();
    steps(k, 100, { bend: -BEND });
    k.steering = 0.9;
    steps(k, 100);
    k.steering = 1;
    steps(k, 7);
    k.steering = 0.2;
    expect(steps(k, 100)).toEqual([]);
    k.steering = 1;
    steps(k, 8 + 23);
    k.steering = -1;
    expect(steps(k, 1)).toEqual([]);
    expect(isDriftBoosting(k)).toBe(false);
  });

  it('cannot charge by zigzagging on a straight', () => {
    const k = kart();
    for (let i = 0; i < 8; i++) {
      k.steering *= -1;
      expect(steps(k, 60, { bend: 0 })).toEqual([]);
    }
    expect(driftLevel(k)).toBe(0);
    expect(isDriftBoosting(k)).toBe(false);
  });

  it.each([
    ['grass', { d: 20.1 }],
    ['low speed', { v: 25 }],
    ['a knock', { knockback: -9 }],
    ['dizziness', { dizzy: 1 }],
    ['being stuck', { stuck: 1 }],
    ['being squashed', { squashed: 1 }],
    ['tumbling', { tumble: 1 }],
    ['a rocket', { rocket: 1 }],
    ['finishing', { finished: 1 }],
  ])('cancels a charge on %s', (_, state) => {
    const k = kart();
    steps(k, 32);
    expect(driftLevel(k)).toBe(1);
    Object.assign(k, state, { steering: -1 });
    expect(steps(k, 1)).toEqual([]);
    expect(driftLevel(k)).toBe(0);
    expect(isDriftBoosting(k)).toBe(false);
  });

  it('cancels for braking and ends an active push as soon as it reaches grass', () => {
    const k = kart();
    steps(k, 32);
    k.steering = -1;
    expect(steps(k, 1, { brake: true })).toEqual([]);
    expect(driftLevel(k)).toBe(0);
    expect(isDriftBoosting(k)).toBe(false);

    steps(k, 32, { bend: -BEND });
    k.steering = 1;
    steps(k, 1);
    expect(isDriftBoosting(k)).toBe(true);
    k.d = 20.1;
    cancelInvalidDriftBoost(k);
    expect(isDriftBoosting(k)).toBe(false);
  });

  it('lets skilled rivals build charge from curvature with little steering', () => {
    const skilled = kart({ driver: 'bot', skill: 1, steering: 0 });
    const clumsy = kart({ driver: 'bot', skill: 0.1, steering: 0 });
    steps(skilled, 80, { bend: 1 / 35 });
    steps(clumsy, 80, { bend: 1 / 35 });
    expect(driftLevel(skilled)).toBe(3);
    expect(driftLevel(clumsy)).toBe(0);
    expect(steps(skilled, 19, { bend: 0 })).toEqual([{ released: true }]);
    expect(steps(clumsy, 19, { bend: 0 })).toEqual([]);
  });

  it('keeps rivals from drifting where the road is almost straight', () => {
    const k = kart({ driver: 'bot', skill: 1, steering: 0 });
    expect(steps(k, 300, { bend: 1 / 60 })).toEqual([]);
    steps(k, 32, { bend: -1 / 35 });
    expect(driftLevel(k)).toBe(1);
    expect(steps(k, 6, { bend: -1 / 60 })).toEqual([{ released: true }]);
  });

  it('leaves the end of a reported drift to the device that drives the kart', () => {
    const k = kart({ driver: 'remote', d: 20.1, drift: { reported: true, level: 2, remaining: 0.1 } });
    cancelInvalidDriftBoost(k);
    expect(isDriftBoosting(k)).toBe(true);
  });

  it('starts over when this device takes a kart from another one', () => {
    const k = kart({ driver: 'bot', skill: 1, drift: { reported: true, level: 3, remaining: 0.1 } });
    expect(isDriftBoosting(k)).toBe(true);
    expect(steps(k, 1, { bend: 0 })).toEqual([]);
    expect(driftLevel(k)).toBe(0);
  });

  it('starts fresh with a new kart in the same grid slot', () => {
    const first = kart();
    steps(first, 80);
    first.steering = -1;
    steps(first, 1);
    expect(isDriftBoosting(first)).toBe(true);

    const replay = kart({ steering: 0 });
    expect(steps(replay, 20)).toEqual([]);
    expect(driftLevel(replay)).toBe(0);
    expect(isDriftBoosting(replay)).toBe(false);
  });
});
