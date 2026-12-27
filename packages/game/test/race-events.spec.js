import { describe, expect, it } from '@rstest/core';

import { KIND_EVENT, decodeEvent, encodeEvent, validateEvent } from '../src/net/race-events.js';

function makeStart() {
  return {
    type: 'start',
    race: 1,
    track: 'clouds',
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
  if (screen === 'menu' || screen === 'tracks') return base;
  const active = { ...base, raceHost: 'dev-1', start: makeStart() };
  return screen === 'race' ? active : { ...active, results: makeResults() };
}

describe('race-events', () => {
  it('encodes and decodes the reliable event types and strips extra keys', () => {
    const events = [
      { type: 'chars', chars: [0, 3], extra: 'ignored' },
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
    for (const screen of ['menu', 'tracks', 'race', 'results', 'podium']) {
      const state = roomScreen(screen);
      expect(decodeEvent(encodeEvent(state))).toEqual(state);
    }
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
    expect(validateEvent({ type: 'chars', chars: [] })).toBeNull();
    expect(validateEvent({ type: 'chars', chars: [0, 1, 2] })).toBeNull();
    expect(validateEvent({ type: 'chars', chars: [-1] })).toBeNull();
    expect(validateEvent({ type: 'chars', chars: [999] })).toBeNull();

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
    expect(badStart((s) => { s.grid[4].number = 7; })).toBeNull();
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
    expect(validateEvent({ type: 'finish', race: 1, id: 6, time: 10, control: 0 })).toBeNull();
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
