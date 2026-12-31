import { expect, it } from '@rstest/core';
import { CUPS, scoreRace, startCup, validTracks } from '../src/race/cup.js';
import { buildGrid } from '../src/race/grid.js';
import { TRACKS } from '../src/world/tracks.js';

const available = TRACKS.map(({ id }) => id);
const selection = { id: 'arthur', tracks: CUPS.arthur };

it('offers four complete cups and a blank one', () => {
  expect(Object.keys(CUPS)).toEqual(['arthur', 'clouds', 'dinosaurs', 'stars', 'mine']);
  for (const [id, tracks] of Object.entries(CUPS)) expect(validTracks(tracks, available)).toBe(id !== 'mine');
  expect(validTracks(['stars', 'stars', 'blocks', 'candy'], available)).toBe(false);
  expect(validTracks(['stars', 'missing', 'blocks', 'candy'], available)).toBe(false);
});

it.each([[6, [10, 7, 5, 3, 2, 1]], [10, [15, 12, 10, 8, 6, 5, 4, 3, 2, 1]]])('scores four races with the same %i karts', (size, points) => {
  const grid = buildGrid([{ character: 3, seat: 0 }, { character: 5, seat: 1 }], 12, size);
  const start = startCup(selection, grid), order = grid.map(({ id }) => id).reverse();
  let cup = JSON.parse(JSON.stringify(start));
  for (let i = 0; i < 4; i++) {
    expect(cup.tracks[cup.index]).toBe(['candy', 'motherboard', 'waterfalls', 'blocks'][i]);
    const { table, next } = scoreRace(cup, order);
    expect(table.map((row) => row.gained)).toEqual(points);
    expect(table.map((row) => row.total)).toEqual(points.map((n) => n * (i + 1)));
    expect(startCup(cup, cup.entrants)).toEqual(start);
    cup = next;
  }
  expect(cup).toBeNull();
  expect(start.entrants.every((entry) => entry.points === 0)).toBe(true);
});

it('breaks ties by the latest finish, keeping points with the kart id', () => {
  const start = startCup(selection, buildGrid([], 6, 6));
  const { next } = scoreRace(start, [0, 1, 2, 3, 4, 5]);
  const { table } = scoreRace(next, [1, 0, 5, 4, 3, 2]);
  expect(table.map(({ id }) => id)).toEqual([1, 0, 5, 2, 4, 3]);
  expect(table[0]).toEqual({ id: 1, gained: 10, total: 17 });
});
