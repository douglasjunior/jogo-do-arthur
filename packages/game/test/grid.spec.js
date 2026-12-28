import { describe, expect, it } from '@rstest/core';

import { DEFAULT_KARTS, KART_COUNTS, MAX_KARTS, buildGrid, shuffle, startPosition } from '../src/race/grid.js';

describe('grid', () => {
  it('shuffles a copy without mutating the original list', () => {
    const original = [0, 1, 2, 3, 4];
    const sequence = [0.1, 0.9, 0.2, 0.5];
    let index = 0;
    const result = shuffle(original, () => sequence[index++]);

    expect(original).toEqual([0, 1, 2, 3, 4]);
    expect(result).toHaveLength(5);
    expect([...result].sort((a, b) => a - b)).toEqual(original);
  });

  it('uses Math.random by default', () => {
    const result = shuffle([1, 2, 3]);
    expect([...result].sort((a, b) => a - b)).toEqual([1, 2, 3]);
  });

  it('places bot rivals ahead of people and assigns sequential ids', () => {
    const people = [
      { device: 'd1', seat: 0, character: 2 },
      { device: 'd2', seat: 0, character: 5 },
    ];
    const grid = buildGrid(people, 11, DEFAULT_KARTS, () => 0);

    expect(grid).toHaveLength(DEFAULT_KARTS);
    expect(grid.map((entry) => entry.id)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(grid.slice(0, 4).every((entry) => entry.bot === true)).toBe(true);
    expect(grid.slice(4)).toEqual([
      { device: 'd1', seat: 0, character: 2, id: 4 },
      { device: 'd2', seat: 0, character: 5, id: 5 },
    ]);
    expect(new Set(grid.map((entry) => entry.character)).size).toBe(DEFAULT_KARTS);
  });

  it.each(KART_COUNTS)('supports a full grid of %i people with no bots', (size) => {
    const people = Array.from({ length: size }, (_, i) => ({ device: `d${i}`, seat: 0, character: i }));
    const grid = buildGrid(people, 11, size);

    expect(grid).toHaveLength(size);
    expect(grid.every((entry) => !entry.bot)).toBe(true);
    expect(grid.map((entry) => entry.id)).toEqual(people.map((_, i) => i));
  });
});

it('lines the karts up in two staggered columns', () => {
  const spots = Array.from({ length: MAX_KARTS }, (_, kart) => startPosition(kart, 19));

  expect(new Set(spots.map(({ d }) => d)).size).toBe(2);
  for (const [i, spot] of spots.slice(1).entries()) {
    expect(spot.s).toBeLessThan(spots[i].s);
    expect(spot.d).toBe(-spots[i].d);
  }
});

it('keeps the ten starting positions behind the painted line and clear on every track', async () => {
  globalThis.localStorage = { getItem: () => null };
  const [P, { TRACKS }] = await Promise.all([import('../src/world/track.js'), import('../src/world/tracks.js')]);
  delete globalThis.localStorage;
  for (const [index, { id }] of TRACKS.entries()) {
    const track = P.trackLayout(index);
    const spots = Array.from({ length: MAX_KARTS }, (_, kart) => {
      const { s, d } = startPosition(kart, track.ROAD_HALF_WIDTH);
      const frame = P.newFrame();
      track.frame(s, frame);
      expect(s + 3, id).toBeLessThan(0);
      expect(Math.abs(d) + 1.65, id).toBeLessThan(track.ROAD_HALF_WIDTH);
      return frame.p.addScaledVector(frame.r, d);
    });
    for (const [i, spot] of spots.entries()) {
      for (const other of spots.slice(i + 1)) expect(spot.distanceTo(other), id).toBeGreaterThan(4);
    }
  }
});
