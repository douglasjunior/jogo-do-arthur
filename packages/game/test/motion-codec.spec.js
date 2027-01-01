import { describe, expect, it } from '@rstest/core';

import {
  KIND_CLIENT,
  KIND_HOST,
  decodeMotion,
  encodeClientMotion,
  encodeHostMotion,
} from '../src/net/motion-codec.js';

function makeKart(overrides = {}) {
  return {
    id: 4,
    control: 3,
    lap: 2,
    turbo: false,
    guided: false, burnout: false, driftLevel: 0, driftBoost: false,
    s: 1234.5,
    d: -8.25,
    a: 0.35,
    v: 38.5,
    steering: -0.5,
    h: 1.25,
    ...overrides,
  };
}

describe('motion-codec', () => {
  it('round-trips client motion packets for one or two karts around 24 bytes per kart', () => {
    const bytes = encodeClientMotion({
      race: 7,
      time: 123456.789,
      karts: [
        makeKart({ id: 4, control: 12, turbo: true, guided: true, burnout: true, driftLevel: 3, driftBoost: true, steering: 1, h: 0 }),
        makeKart({ id: 5, control: 255, turbo: false, steering: -1, h: 4.5 }),
      ],
    });

    expect(bytes[0]).toBe(KIND_CLIENT);
    expect(bytes[0]).toBeGreaterThanOrEqual(16);
    expect(bytes.byteLength).toBe(13 + 2 * 24);

    const decoded = decodeMotion(bytes);
    expect(decodeMotion(bytes, 10)).toBeNull();
    expect(decoded.kind).toBe('client');
    expect(decoded.race).toBe(7);
    expect(decoded.time).toBe(123456.789);
    expect(decoded.karts).toHaveLength(2);
    expect(decoded.karts[0].id).toBe(4);
    expect(decoded.karts[0].control).toBe(12);
    expect(decoded.karts[0].lap).toBe(2);
    expect(decoded.karts[0].turbo).toBe(true);
    expect(decoded.karts[0].guided).toBe(true);
    expect(decoded.karts[1].guided).toBe(false);
    expect(decoded.karts.map((kart) => kart.burnout)).toEqual([true, false]);
    expect(decoded.karts.map(({ driftLevel, driftBoost }) => [driftLevel, driftBoost])).toEqual([[3, true], [0, false]]);
    expect(decoded.karts[0].s).toBeCloseTo(1234.5, 4);
    expect(decoded.karts[0].d).toBeCloseTo(-8.25, 4);
    expect(decoded.karts[0].a).toBeCloseTo(0.35, 4);
    expect(decoded.karts[0].v).toBeCloseTo(38.5, 4);
    expect(decoded.karts[0].steering).toBeCloseTo(1, 4);
    expect(decoded.karts[0].h).toBe(0);
    expect(decoded.karts[1].steering).toBeCloseTo(-1, 4);
    expect(decoded.karts[1].h).toBeCloseTo(4.5, 3);
  });

  it.each([6, 10])('round-trips %i-kart host motion including lap and finish place in a subarray', (size) => {
    const karts = Array.from({ length: size }, (_, id) => makeKart({
      id,
      control: id,
      turbo: id % 2 === 0,
      lap: Math.min(9, id + 1),
      finished: id < 2 ? id + 1 : 0,
    }));
    const raw = encodeHostMotion({ race: 1, time: 9876.5, karts });
    expect(raw[0]).toBe(KIND_HOST);
    expect(raw.byteLength).toBe(13 + size * 25);

    const padded = new Uint8Array(raw.byteLength + 4);
    padded.set(raw, 2);
    const decoded = decodeMotion(padded.subarray(2, 2 + raw.byteLength));

    expect(decodeMotion(raw, size === 6 ? 10 : 6)).toBeNull();
    expect(decoded.kind).toBe('host');
    expect(decoded.karts).toHaveLength(size);
    expect(decoded.karts[0].lap).toBe(1);
    expect(decoded.karts[0].finished).toBe(1);
    expect(decoded.karts[5].lap).toBe(6);
    expect(decoded.karts[5].finished).toBe(0);
  });

  it('throws RangeError when encoding invalid packets', () => {
    const valid = makeKart();
    expect(() => encodeClientMotion(null)).toThrow(RangeError);
    expect(() => encodeClientMotion({ race: 1, time: 0, karts: [] })).toThrow(RangeError);
    expect(() => encodeClientMotion({ race: 1, time: 0, karts: [valid, makeKart({ id: 1 }), makeKart({ id: 2 })] })).toThrow(RangeError);
    expect(() => encodeClientMotion({ race: 0, time: 0, karts: [valid] })).toThrow(RangeError);
    expect(() => encodeClientMotion({ race: 1, time: -1, karts: [valid] })).toThrow(RangeError);
    expect(() => encodeClientMotion({ race: 1, time: 0, karts: [null] })).toThrow(RangeError);
    expect(() => encodeClientMotion({ race: 1, time: 0, karts: [valid, valid] })).toThrow(RangeError);
    expect(() => encodeClientMotion({ race: 1, time: 0, karts: [makeKart({ id: 10 })] })).toThrow(RangeError);
    expect(() => encodeClientMotion({ race: 1, time: 0, karts: [makeKart({ turbo: 1 })] })).toThrow(RangeError);
    expect(() => encodeClientMotion({ race: 1, time: 0, karts: [makeKart({ steering: 1.5 })] })).toThrow(RangeError);
    const host = (patch) => encodeHostMotion({ race: 1, time: 0, karts: Array.from({ length: 6 }, (_, id) => makeKart({ id, finished: 0, ...patch })) });
    expect(() => host({ lap: 0 })).toThrow(RangeError);
    expect(() => host({ finished: 7 })).toThrow(RangeError);
    expect(() => encodeHostMotion({ race: 1, time: 0, karts: [valid] })).toThrow(RangeError);
  });

  it('returns null without throwing for malformed, truncated, oversized, out-of-range, or duplicate packets', () => {
    expect(decodeMotion(null)).toBeNull();
    expect(decodeMotion(new Uint8Array(0))).toBeNull();
    expect(decodeMotion(new Uint8Array(11))).toBeNull();

    const baseClient = encodeClientMotion({ race: 1, time: 50, karts: [makeKart()] });
    const mutate = (src, fn) => {
      const copy = src.slice();
      fn(new DataView(copy.buffer), copy);
      return copy;
    };

    // Unknown kind (including ping=1, pong=2, full state=3)
    expect(decodeMotion(mutate(baseClient, (v) => v.setUint8(0, 1)))).toBeNull();
    expect(decodeMotion(mutate(baseClient, (v) => v.setUint8(0, 2)))).toBeNull();
    expect(decodeMotion(mutate(baseClient, (v) => v.setUint8(0, 99)))).toBeNull();

    // Truncated and too long
    expect(decodeMotion(baseClient.subarray(0, baseClient.byteLength - 1))).toBeNull();
    const tooLong = new Uint8Array(baseClient.byteLength + 1);
    tooLong.set(baseClient);
    expect(decodeMotion(tooLong)).toBeNull();

    // Invalid header fields
    expect(decodeMotion(mutate(baseClient, (v) => v.setUint16(1, 0, true)))).toBeNull();
    expect(decodeMotion(mutate(baseClient, (v) => v.setFloat64(3, NaN, true)))).toBeNull();
    expect(decodeMotion(mutate(baseClient, (v) => v.setFloat64(3, -1, true)))).toBeNull();
    expect(decodeMotion(mutate(baseClient, (v) => v.setUint8(11, 0)))).toBeNull();
    expect(decodeMotion(mutate(baseClient, (v) => v.setUint8(11, 3)))).toBeNull();

    expect(decodeMotion(mutate(baseClient, (v) => v.setUint8(12, 7)))).toBeNull();

    // Invalid per-kart fields
    expect(decodeMotion(mutate(baseClient, (v) => v.setUint8(13, 10)))).toBeNull();
    expect(decodeMotion(mutate(baseClient, (v) => v.setUint8(15, 64)))).toBeNull();
    expect(decodeMotion(mutate(baseClient, (v) => v.setUint8(15, 32)))).toBeNull(); // A push without a drift.
    expect(decodeMotion(mutate(baseClient, (v) => v.setFloat32(16, NaN, true)))).toBeNull();
    expect(decodeMotion(mutate(baseClient, (v) => v.setFloat32(20, 999, true)))).toBeNull();
    expect(decodeMotion(mutate(baseClient, (v) => v.setFloat32(24, 5, true)))).toBeNull();
    expect(decodeMotion(mutate(baseClient, (v) => v.setFloat32(28, Infinity, true)))).toBeNull();
    expect(decodeMotion(mutate(baseClient, (v) => v.setInt16(32, -32768, true)))).toBeNull();
    expect(decodeMotion(mutate(baseClient, (v) => v.setUint16(34, 60000, true)))).toBeNull();

    // Duplicate ids
    const twoKarts = encodeClientMotion({ race: 1, time: 50, karts: [makeKart({ id: 2 }), makeKart({ id: 3 })] });
    expect(decodeMotion(mutate(twoKarts, (v) => v.setUint8(13 + 24, 2)))).toBeNull();

    // Host-specific invalid lap / finished
    const baseHost = encodeHostMotion({ race: 1, time: 50, karts: Array.from({ length: 6 }, (_, id) => makeKart({ id, lap: 1, finished: 0 })) });
    expect(decodeMotion(mutate(baseHost, (v) => v.setUint8(13 + 23, 0)))).toBeNull();
    expect(decodeMotion(mutate(baseHost, (v) => v.setUint8(13 + 23, 10)))).toBeNull();
    expect(decodeMotion(mutate(baseHost, (v) => v.setUint8(13 + 24, 7)))).toBeNull();
  });
});
