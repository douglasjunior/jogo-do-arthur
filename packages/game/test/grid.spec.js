import { describe, expect, it } from '@rstest/core';

import { RACERS, buildGrid, shuffle } from '../src/race/grid.js';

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
    const grid = buildGrid(people, 10, () => 0);

    expect(grid).toHaveLength(RACERS);
    expect(grid.map((entry) => entry.id)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(grid.slice(0, 4).every((entry) => entry.bot === true)).toBe(true);
    expect(grid.slice(4)).toEqual([
      { device: 'd1', seat: 0, character: 2, id: 4 },
      { device: 'd2', seat: 0, character: 5, id: 5 },
    ]);
    expect(new Set(grid.map((entry) => entry.character)).size).toBe(RACERS);
  });

  it('supports six people with no bots', () => {
    const people = Array.from({ length: RACERS }, (_, i) => ({ device: `d${i}`, seat: 0, character: i }));
    const grid = buildGrid(people, 10);

    expect(grid).toHaveLength(RACERS);
    expect(grid.every((entry) => !entry.bot)).toBe(true);
    expect(grid.map((entry) => entry.id)).toEqual([0, 1, 2, 3, 4, 5]);
  });
});
