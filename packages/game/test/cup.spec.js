import { expect, it } from '@rstest/core';
import { CUPS, scoreRace, seatCup, startCup, validTracks } from '../src/race/cup.js';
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

const player = (device, character, seat = 0, number = 1) => ({ device, character, seat, number });
const field = { ...selection, index: 2, entrants: [4, 7, 2, 6, 1, 15].map((points, id) =>
  ({ id, character: id, points, ...(id === 4 ? player('away', id) : id === 5 ? player('home', id) : {}) })) };

it('holds the missing hero with a bot and restores the original seat even after a different menu choice', () => {
  const { cup, grid } = seatCup(field, [player('home', 0)], 12);
  expect(grid[4]).toEqual({ id: 4, bot: true, character: 4 });
  expect(grid[5].character).toBe(5);
  const back = seatCup(cup, [player('away', 1)], 12);
  expect(back.grid[4].device).toBe('away');
  expect(back.cup.entrants[4].points).toBe(1);
});

it('returns points to a reclaimed hero and starts a new seat at zero in the weakest original bot slot', () => {
  const { cup, grid } = seatCup(field, [player('new', 4), player('new', 9, 1, 2)], 12);
  expect(grid[4].device).toBe('new');
  expect(cup.entrants[4].points).toBe(1);
  expect(cup.entrants[2]).toMatchObject({ seat: 1, points: 0, character: 9 });
});

it('reserves chosen rivals before resolving a collision with a returning person', () => {
  const { cup } = seatCup(field, [player('new', 5), player('home', 1), player('another', 1)], 12);
  expect(cup.entrants[1]).toMatchObject({ device: 'another', points: 0 });
  expect(cup.entrants[2]).toMatchObject({ device: 'new', character: 6, points: 0 });
  expect(cup.entrants[5].points).toBe(15);
});

it('uses the weakest vacant seat when every hero has had a person', () => {
  const entrants = field.entrants.map((e) => ({ ...e, device: String(e.id), seat: 0 }));
  expect(seatCup({ ...field, entrants }, [player('new', 9)], 12).grid[4].character).toBe(9);
});
