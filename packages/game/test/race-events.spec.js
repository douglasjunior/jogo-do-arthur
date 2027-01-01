import { describe, expect, it } from '@rstest/core';

import { KIND_EVENT, decodeEvent, encodeEvent, validateEvent } from '../src/net/race-events.js';

function makeStart() {
  return {
    type: 'start', epoch: 1,
    race: 1,
    track: 'candy',
    laps: 3,
    grid: [
      { id: 0, character: 0, bot: true },
      { id: 1, character: 1, bot: true },
      { id: 2, character: 2, bot: true },
      { id: 3, character: 3, bot: true },
      { id: 4, character: 4, device: 'dev-1', seat: 0, number: 1 },
      { id: 5, character: 5, device: 'dev-1', seat: 1, number: 2 },
    ],
  };
}

function makeResults() {
  return {
    type: 'results',
    race: 1,
    standings: [
      { id: 4, finished: 1, time: 80.12 },
      { id: 0, finished: 2, time: 81.5 },
      { id: 5, finished: 3, time: 85.0 },
      { id: 1, finished: 0, time: 0 },
      { id: 2, finished: 0, time: 0 },
      { id: 3, finished: 0, time: 0 },
    ],
  };
}

function roomScreen(screen) {
  const base = { type: 'room-screen', epoch: 2, revision: 4, laps: 3, screen };
  if (screen === 'menu') return base;
  if (screen === 'tracks' || screen === 'loading') return { ...base, track: 'candy' };
  const active = { ...base, raceHost: 'dev-1', start: makeStart() };
  return screen === 'race' ? active : { ...active, results: makeResults() };
}

describe('race-events', () => {
  it('encodes and decodes the reliable event types and strips extra keys', () => {
    const events = [
      { type: 'chars', chars: [0, 3], ready: [true, false], extra: 'ignored' },
      makeStart(),
      { ...roomScreen('race'), extra: 'ignored' },
      { type: 'ready', race: 2 },
      { type: 'go', race: 2, greenLightAt: 12345.6 },
      { type: 'cancel', race: 2 },
      { type: 'finish', race: 2, id: 4, time: 91.25, control: 0 },
      makeResults(),
    ];

    for (const event of events) {
      const bytes = encodeEvent(event);
      expect(bytes[0]).toBe(KIND_EVENT);
      expect(bytes[0]).toBeGreaterThanOrEqual(16);
      const decoded = decodeEvent(bytes);
      expect(decoded).not.toBeNull();
      expect(decoded.type).toBe(event.type);
      expect(decoded.extra).toBeUndefined();
    }
  });

  it('round-trips the current room screen, with final standings for late peers', () => {
    for (const screen of ['menu', 'tracks', 'loading', 'race', 'results', 'podium']) {
      const state = roomScreen(screen);
      expect(decodeEvent(encodeEvent(state))).toEqual(state);
    }
  });

  it('round-trips the ready deadline in the host clock and rejects invalid deadlines', () => {
    for (const screen of ['menu', 'tracks', 'loading', 'race']) {
      const state = { ...roomScreen(screen), readyDeadline: 15_123.45 };
      expect(decodeEvent(encodeEvent(state))).toEqual(state);
    }
    for (const readyDeadline of [-1, Infinity, NaN, '15000', null, Number.MAX_SAFE_INTEGER + 1]) {
      expect(validateEvent({ ...roomScreen('menu'), readyDeadline })).toBeNull();
    }
    expect(validateEvent({ ...roomScreen('podium'), readyDeadline: 15_000 })).toBeNull();
    expect(validateEvent({ ...roomScreen('results'), readyDeadline: 15_000 })).toBeNull();
  });

  it('ties the selected track to the screen where the host chooses it', () => {
    expect(() => encodeEvent({ ...roomScreen('tracks'), track: undefined })).toThrow(RangeError);
    expect(() => encodeEvent({ ...roomScreen('tracks'), track: 'nowhere' })).toThrow(RangeError);
    expect(() => encodeEvent({ ...roomScreen('menu'), track: 'candy' })).toThrow(RangeError);
  });

  it('rejects malformed room screens and mismatched race data', () => {
    for (const state of [
      { ...roomScreen('menu'), epoch: 0 },
      { ...roomScreen('menu'), revision: 1.1 },
      { ...roomScreen('menu'), laps: 4 },
      { ...roomScreen('menu'), raceHost: 'dev-1' },
      { ...roomScreen('tracks'), start: makeStart() },
      { ...roomScreen('tracks'), results: makeResults() },
      { ...roomScreen('race'), screen: 'paused' },
      { ...roomScreen('race'), raceHost: '' },
      { ...roomScreen('race'), raceHost: 'absent' },
      { ...roomScreen('race'), start: [] },
      { ...roomScreen('race'), start: { ...makeStart(), epoch: 0 } },
      { ...roomScreen('race'), start: { ...makeStart(), epoch: 3 } },
      { ...roomScreen('race'), start: { ...makeStart(), race: 0 } },
      { ...roomScreen('race'), start: { ...makeStart(), laps: 6 } },
      { ...roomScreen('race'), results: makeResults() },
      { ...roomScreen('results'), results: null },
      { ...roomScreen('results'), results: { ...makeResults(), race: 2 } },
    ]) expect(validateEvent(state)).toBeNull();
  });

  it('throws RangeError when encoding an invalid event', () => {
    expect(() => encodeEvent({ type: 'unknown' })).toThrow(RangeError);
    expect(() => encodeEvent({ type: 'ready', race: 0 })).toThrow(RangeError);
  });

  it('rejects malformed frames on decode without throwing', () => {
    expect(decodeEvent(null)).toBeNull();
    expect(decodeEvent(new Uint8Array(0))).toBeNull();
    expect(decodeEvent(new Uint8Array([KIND_EVENT]))).toBeNull();
    expect(decodeEvent(new Uint8Array([16, 123, 125]))).toBeNull();
    expect(decodeEvent(new Uint8Array(5000).fill(KIND_EVENT))).toBeNull();
    // Invalid UTF-8
    expect(decodeEvent(new Uint8Array([KIND_EVENT, 0xff, 0xfe]))).toBeNull();
    // Invalid JSON
    expect(decodeEvent(new Uint8Array([KIND_EVENT, 123]))).toBeNull();
  });

  it('strictly validates every event type', () => {
    expect(validateEvent(null)).toBeNull();
    expect(validateEvent([])).toBeNull();
    expect(validateEvent({ type: 123 })).toBeNull();
    expect(validateEvent({ type: 'nope' })).toBeNull();

    // chars
    expect(validateEvent({ type: 'chars', chars: [], ready: [] })).toBeNull();
    expect(validateEvent({ type: 'chars', chars: [0, 1, 2], ready: [true, true, true] })).toBeNull();
    expect(validateEvent({ type: 'chars', chars: [-1], ready: [true] })).toBeNull();
    expect(validateEvent({ type: 'chars', chars: [999], ready: [true] })).toBeNull();
    for (const ready of [undefined, [], [true, true], [1]]) expect(validateEvent({ type: 'chars', chars: [0], ready })).toBeNull();

    // start
    const badStart = (mutate) => {
      const s = makeStart();
      mutate(s);
      return validateEvent(s);
    };
    expect(badStart((s) => { s.race = 0; })).toBeNull();
    expect(badStart((s) => { s.track = 'unknown'; })).toBeNull();
    expect(badStart((s) => { s.laps = 0; })).toBeNull();
    expect(badStart((s) => { s.laps = 10; })).toBeNull();
    expect(badStart((s) => { s.grid.pop(); })).toBeNull();
    expect(badStart((s) => { s.grid[0] = null; })).toBeNull();
    expect(badStart((s) => { s.grid[0].id = 1; })).toBeNull();
    expect(badStart((s) => { s.grid[1].character = 0; })).toBeNull();
    expect(badStart((s) => { s.grid[0].device = 'dev-1'; })).toBeNull();
    expect(badStart((s) => { s.grid[4].bot = 'yes'; })).toBeNull();
    expect(badStart((s) => { s.grid[4].device = ''; })).toBeNull();
    expect(badStart((s) => { s.grid[4].seat = 2; })).toBeNull();
    expect(badStart((s) => { s.grid[5].seat = 0; })).toBeNull();
    expect(badStart((s) => { s.grid[0].number = 1; })).toBeNull();
    expect(badStart((s) => { delete s.grid[4].number; })).toBeNull();
    expect(badStart((s) => { s.grid[4].number = 11; })).toBeNull();
    expect(badStart((s) => { s.grid[5].number = 1; })).toBeNull();
    // Explicit bot: false on human is allowed and normalized out
    const withBotFalse = makeStart();
    withBotFalse.grid[4].bot = false;
    expect(validateEvent(withBotFalse).grid[4]).toEqual({ id: 4, character: 4, device: 'dev-1', seat: 0, number: 1 });

    // ready
    expect(validateEvent({ type: 'ready', race: -1 })).toBeNull();

    // go
    expect(validateEvent({ type: 'go', race: 0, greenLightAt: 10 })).toBeNull();
    expect(validateEvent({ type: 'go', race: 1, greenLightAt: -5 })).toBeNull();
    expect(validateEvent({ type: 'go', race: 1, greenLightAt: Infinity })).toBeNull();

    // finish
    expect(validateEvent({ type: 'cancel', race: 0 })).toBeNull();
    expect(validateEvent({ type: 'finish', race: 0, id: 0, time: 10, control: 0 })).toBeNull();
    expect(validateEvent({ type: 'finish', race: 1, id: 6, time: 10, control: 0 }, 6)).toBeNull();
    expect(validateEvent({ type: 'finish', race: 1, id: 0, time: -1, control: 0 })).toBeNull();
    expect(validateEvent({ type: 'finish', race: 1, id: 0, time: 10, control: 256 })).toBeNull();

    // results
    const badResults = (mutate) => {
      const r = makeResults();
      mutate(r);
      return validateEvent(r);
    };
    expect(badResults((r) => { r.race = 0; })).toBeNull();
    expect(badResults((r) => { r.standings.pop(); })).toBeNull();
    expect(badResults((r) => { r.standings[0] = null; })).toBeNull();
    expect(badResults((r) => { r.standings[1].id = 4; })).toBeNull();
    expect(badResults((r) => { r.standings[0].finished = 7; })).toBeNull();
    expect(badResults((r) => { r.standings[0].time = -1; })).toBeNull();
    expect(badResults((r) => { r.standings[1].finished = 3; })).toBeNull();
    expect(badResults((r) => { r.standings[4].finished = 5; })).toBeNull();
  });
});

describe('power events', () => {
  const position = { s: -21, d: 3.5, h: 0 };
  const missile = { kind: 'burst', n: 8, owner: 4, withPower: 'missile', ...position, h: 1 };
  const boomerang = { ...missile, withPower: 'boomerang', h: 1.5 };
  const power = (event) => ({ type: 'power', race: 1, event });

  it('accepts exactly the fields of each rule notification', () => {
    for (const event of [
      { kind: 'picked', who: 1, ...position },
      { kind: 'launched', withPower: 'missile', n: 1, owner: 1, target: -1 },
      { kind: 'launched', withPower: 'boomerang', owner: 3 },
      { kind: 'launched', withPower: 'web', owner: 4 },
      { kind: 'targeted', n: 1, who: 0 },
      { kind: 'bounced', ...position, h: 1.5 },
      { ...missile, who: -1 }, { ...missile, barrier: 3 },
      { ...boomerang, collided: false }, { ...boomerang, collided: true },
      { ...missile, air: true, other: 7, boomerangOwner: -1 },
      { ...missile, air: true, other: -1, boomerangOwner: 3 },
      { ...boomerang, air: true, other: -1, boomerangOwner: -1 },
      { kind: 'landed', withPower: 'web', ...position },
      { kind: 'recovered', withPower: 'trap', ...position },
      { kind: 'hit', withPower: 'web', who: 5, owner: 3, ...position, h: 0.6 },
      { kind: 'hit', withPower: 'rocket', who: 0, owner: 3 },
      { kind: 'hit', withPower: 'comet', who: 0, owner: 3 },
      { kind: 'struck', who: 0, owner: 3 },
      { kind: 'blocked', who: 2, ...position, h: 1.6 },
      { kind: 'activated', who: 2, withPower: 'shield' },
      { kind: 'activated', who: 1, withPower: 'turbo' },
      { kind: 'activated', who: 1, withPower: 'giant' },
      { kind: 'activated', who: 1, withPower: 'comet' },
      { kind: 'activated', who: 1, withPower: 'boomerang3' },
      { kind: 'activated', who: 1, withPower: 'missile3' },
      { kind: 'activated', who: 0, withPower: 'rocket', ...position, h: 1.4 },
      { kind: 'ended', who: 0, withPower: 'rocket', ...position, h: 1.4 },
      { kind: 'ended', who: 0, owner: 2, withPower: 'squashed' },
      { kind: 'lost', who: 1 },
    ]) {
      expect(decodeEvent(encodeEvent(power(event)))).toEqual(power(event));
      expect(validateEvent(power({ ...event, extra: true }))).toBeNull();
      for (const key of Object.keys(event)) {
        const incomplete = { ...event };
        delete incomplete[key];
        expect(validateEvent(power(incomplete))).toBeNull();
      }
    }
  });

  it('rejects bad ids, non-finite values, invalid variants and malformed requests', () => {
    for (const event of [null, { kind: '__proto__' }, { kind: 'lost', who: -1 }, { kind: 'lost', who: 6 },
      { ...missile, who: -2 }, { ...missile, barrier: -1 }, { ...missile, who: 2, s: NaN },
      { ...missile, who: 2, d: Infinity }, { ...missile, who: 2, n: 0 }, { ...boomerang, collided: 1 },
      { ...missile, air: true, other: 3, boomerangOwner: 1 }]) expect(validateEvent(power(event), 6)).toBeNull();
    const use = { type: 'use', orbit: false, race: 1, id: 0, control: 0, seq: 1, aim: -1 };
    for (const patch of [{ orbit: 1 }, { race: 0 }, { id: 6 }, { control: -1 }, { aim: 0.5 }, { seq: 0 }, { seq: 256 }])
      expect(validateEvent({ ...use, ...patch }, 6)).toBeNull();
    expect(validateEvent({ type: 'pick', race: 1, id: 4, control: 0, box: 24 }, 6)).toBeNull();
  });
});

it('validates ten-kart screens, standings and race events against their own grid', () => {
  const screen = roomScreen('results');
  expect(decodeEvent(encodeEvent(screen), 10)).toBeNull();
  for (let id = 6; id < 10; id++) screen.start.grid.push({ id, character: id, bot: true });
  expect(validateEvent(screen)).toBeNull();
  for (let id = 6; id < 10; id++) screen.results.standings.push({ id, finished: 0, time: 0 });
  expect(decodeEvent(encodeEvent(screen), 10)).toEqual(screen);
  expect(decodeEvent(encodeEvent(screen), 6)).toBeNull();
  expect(decodeEvent(encodeEvent(screen.results), 6)).toBeNull();
  const pick = { type: 'pick', race: 1, id: 9, control: 0, box: 23 };
  expect(decodeEvent(encodeEvent(pick), 10)).toEqual(pick);
  expect(decodeEvent(encodeEvent(pick), 6)).toBeNull();
  const effect = { type: 'power', race: 1, event: { kind: 'lost', who: 9 } };
  expect(decodeEvent(encodeEvent(effect), 10)).toEqual(effect);
  expect(decodeEvent(encodeEvent(effect), 6)).toBeNull();
});

function cupScreen() {
  const state = { ...roomScreen('table'), tableDeadline: 17000 };
  const entrants = state.start.grid.map(({ id, character, device, seat }) => ({ id, character, points: 0, ...(device ? { device, seat } : {}) }));
  state.start.cup = { id: 'arthur', index: 0, tracks: ['candy', 'motherboard', 'waterfalls', 'blocks'], entrants };
  return state;
}

it('validates the live draft and its matching preview', () => {
  const state = roomScreen('tracks');
  const picker = { id: 'mine', mine: [], draft: ['blocks', 'stars'] };
  expect(decodeEvent(encodeEvent({ ...state, picker })).picker).toEqual(picker);
  for (const bad of [null, {}, { ...picker, id: 'arthur' }, { ...picker, mine: ['stars'] }, { ...picker, draft: ['stars', 'stars'] },
    { ...picker, draft: ['bad'] }, { id: 'stars', mine: [] }]) expect(validateEvent({ ...state, picker: bad })).toBeNull();
  expect(validateEvent({ ...roomScreen('menu'), picker })).toBeNull();
  expect(validateEvent({ ...state, picker: { id: 'arthur', mine: [] } })).toBeTruthy();
});

it('validates the table against the start and limits points, tracks and owners', () => {
  const state = cupScreen();
  expect(decodeEvent(encodeEvent(state))).toEqual(state);
  for (const change of [
    (s) => { delete s.tableDeadline; delete s.results; s.screen = 'race'; s.readyDeadline = 1000; },
    (s) => { s.tableDeadline = -1; }, (s) => { delete s.start.cup; }, (s) => { s.start.cup = null; },
    (s) => { s.start.track = 'stars'; }, (s) => { s.start.cup.tracks[2] = 'stars'; },
    (s) => { s.start.cup.entrants.pop(); }, (s) => { s.start.cup.entrants[0].points = 1; },
    (s) => { s.start.cup.entrants[5].seat = 0; }, (s) => { Object.assign(s.start.cup.entrants[0], { device: 'dev-1', seat: 0 }); },
    (s) => { delete s.tableDeadline; s.screen = 'podium'; }, (s) => { s.start.laps = 2; },
  ]) {
    const invalid = cupScreen();
    change(invalid);
    expect(validateEvent(invalid)).toBeNull();
  }
});

it('carries a full ten-seat table with maximum length device ids', () => {
  const state = cupScreen();
  const grid = state.start.grid = Array.from({ length: 10 }, (_, id) => ({ id, character: id, device: String.fromCharCode(id).repeat(64), seat: 0, number: id + 1 }));
  state.raceHost = grid[0].device;
  state.start.cup.entrants = grid.map(({ id, character, device, seat }) => ({ id, character, device, seat, points: 0 }));
  state.results.standings = grid.map(({ id }) => ({ id, finished: id + 1, time: 100 + id }));
  expect(decodeEvent(encodeEvent(state), 10)).toEqual(state);
  expect(decodeEvent(new Uint8Array(13000))).toBeNull();
});
