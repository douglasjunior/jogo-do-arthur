import { expect, it } from '@rstest/core';

import { acceptRoomScreen, rankingKey, roomPlayers, roomScreenAction, seatsThisDevice } from '../src/net/room-screen.js';

it('numbers people in room order, including both seats of a disconnected device', () => {
  expect(roomPlayers([
    { id: 'ana', self: false, seats: 2, online: false },
    { id: 'bia', self: true, seats: 1, online: true },
  ])).toEqual([
    { device: 'ana', self: false, seat: 0, number: 1 },
    { device: 'ana', self: false, seat: 1, number: 2 },
    { device: 'bia', self: true, seat: 0, number: 3 },
  ]);
});

it('checks that a race seats each player of this device', () => {
  const grid = [{ device: 'ana', seat: 0 }, { device: 'ana', seat: 1 }, { bot: true }];
  expect(seatsThisDevice(grid, 'ana', 2)).toBe(true);
  expect(seatsThisDevice(grid, 'bia', 1)).toBe(false);
  expect(seatsThisDevice(grid.slice(1), 'ana', 1)).toBe(false);
});

it('accepts only the elected host and newer revisions within its epoch', () => {
  const first = { epoch: 1, revision: 5 }, next = { epoch: 1, revision: 6 };
  expect(acceptRoomScreen(null, first, 'ana', 'ana', 1)).toBe(true);
  expect(acceptRoomScreen(first, next, 'ana', 'ana', 1)).toBe(true);
  expect(acceptRoomScreen(next, first, 'ana', 'ana', 1)).toBe(false);
  expect(acceptRoomScreen(first, first, 'ana', 'ana', 1)).toBe(false);
  expect(acceptRoomScreen(first, next, 'bia', 'ana', 1)).toBe(false);
  expect(acceptRoomScreen(first, next, 'bia', 'bia', 2)).toBe(false);
  expect(acceptRoomScreen(next, { epoch: 2, revision: 1 }, 'bia', 'bia', 2)).toBe(true);
});

it('changes the ranking key when a person passes a rival', () => {
  const players = [{ number: 1, place: 4 }, { number: 3, place: 2 }];
  expect(rankingKey(players)).toBe('1:4,3:2');
  expect(rankingKey([{ ...players[0], place: 3 }, players[1]])).toBe('1:3,3:2');
});

it('follows the current screen after a gap without restarting a cancelled race', () => {
  const grid = [{ device: 'bia', seat: 0 }];
  const race = { epoch: 1, raceHost: 'ana', start: { epoch: 1, race: 3, grid }, screen: 'race' };
  const podium = { ...race, epoch: 2, screen: 'podium', results: {} };
  const replay = { ...race, epoch: 2, raceHost: 'bia', start: { epoch: 2, race: 4, grid } };
  const menu = { epoch: 2, screen: 'menu' };
  const unseated = { ...replay, start: { epoch: 2, race: 4, grid: [] } };
  const follow = (state, active = null, previous = active) => roomScreenAction(state, 2, active, previous, 'bia', 1);

  expect(follow(null)).toBeNull();
  expect(follow(race)).toBeNull();
  expect(follow({ ...race, epoch: 2 }, race)).toBeNull();
  const reloaded = { ...race, epoch: 2, start: { ...race.start, epoch: 2 } };
  expect(follow(reloaded, null, race)).toBe('start');
  expect(follow(podium)).toBe('start');
  expect(follow(podium, race)).toBe('results');
  expect(follow(replay, race)).toBe('start');
  expect(follow(menu, race)).toBe('menu');
  expect(follow(menu)).toBeNull();
  expect(follow(unseated, race)).toBe('menu');
  expect(follow(unseated)).toBeNull();
  expect(follow(podium, null, race)).toBeNull();
});
