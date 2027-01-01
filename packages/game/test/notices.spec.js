import { describe, expect, it } from '@rstest/core';

import { raceNotice, wrongWay } from '../src/race/notices.js';

const kart = { driver: 'local', a: 2.8, v: 10 };
const warning = wrongWay(undefined, kart, 0.8, true);

describe('wrong way', () => {
  it('waits for continuous driving at different frame rates', () => {
    for (const fps of [30, 60, 120]) {
      let state;
      for (let i = 0; i < fps * 0.8; i++) {
        state = wrongWay(state, kart, 1 / fps, true);
        expect(state.turn).toBe(i === fps * 0.8 - 1 ? 'left' : '');
      }
    }
  });

  it('chooses the shorter turn once, even across the angle wrap', () => {
    expect(warning.turn).toBe('left');
    const other = { ...kart, a: -2.8 };
    expect(wrongWay(undefined, other, 1, true).turn).toBe('right');
    expect(wrongWay(warning, other, 1, true).turn).toBe('left');
  });

  it('keeps the warning through a stop and the sideways dead band', () => {
    const sideways = { ...kart, a: 1.65, v: 0 };
    expect(wrongWay(warning, sideways, 1, true).turn).toBe('left');
    expect(wrongWay(warning, { ...sideways, a: 1.5 }, 0.01, true).turn).toBe('');
  });

  it('requires sustained reversing to clear', () => {
    const reverse = { ...kart, v: -5 };
    const brief = wrongWay(warning, reverse, 0.1, true);
    expect(brief.turn).toBe('left');
    expect(wrongWay(brief, kart, 0.1, true)).toEqual(warning);
    expect(wrongWay(brief, reverse, 0.1, true).turn).toBe('');
  });

  it('resets the wait on slow driving, sideways travel and backing up', () => {
    for (const change of [{ v: 3 }, { a: 1.65 }, { a: 0, v: -8 }, { v: -8 }]) {
      const pending = wrongWay(undefined, kart, 0.7, true);
      const reset = wrongWay(pending, { ...kart, ...change }, 1, true);
      expect(reset.turn).toBe('');
      expect(wrongWay(reset, kart, 0.2, true).turn).toBe('');
    }
  });

  it('clears both pending and visible warnings outside local driving', () => {
    const pending = wrongWay(undefined, kart, 0.7, true);
    for (const state of [pending, warning]) {
      for (const change of [{ finished: 1 }, { driver: 'bot' }, { driver: 'remote' }, { dizzy: 1 }, { tumble: 1 }, { rocket: 1 }, { squashed: 1 }]) {
        expect(wrongWay(state, { ...kart, ...change }, 1, true)).toEqual({ seconds: 0, turn: '' });
      }
      expect(wrongWay(state, kart, 1, false)).toEqual({ seconds: 0, turn: '' });
    }
  });
});

describe('race notice', () => {
  it('gives the turn priority without extending the last lap deadline', () => {
    const player = { ...kart, wrongWay: { turn: '' }, lastLapUntil: 12 };
    expect(raceNotice({ ...player, wrongWay: warning }, 10)).toBe('wrongWay');
    expect(raceNotice(player, 11)).toBe('lastLap');
    expect(raceNotice(player, 12)).toBe('');
    expect(raceNotice({ ...player, driver: 'bot' }, 10)).toBe('');
    expect(raceNotice({ ...player, finished: 1 }, 10)).toBe('');
  });
});
