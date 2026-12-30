import { describe, expect, it } from '@rstest/core';

import {
  FINISH_GRACE,
  READY_SILENCE_MS,
  READY_TIMEOUT_MS,
  createFinishBook,
  createReadyGate,
  giveWay,
  resolveCharacters,
} from '../src/net/host.js';

describe('host', () => {
  it('resolves duplicate character picks in room order and wraps around total', () => {
    const people = resolveCharacters(
      [
        { id: 'd1', chars: [0, 3] },
        { id: 'd2', chars: [0] },
        { id: 'd3', chars: [3] },
      ],
      4,
    );

    expect(people).toEqual([
      { device: 'd1', seat: 0, character: 0 },
      { device: 'd1', seat: 1, character: 3 },
      { device: 'd2', seat: 0, character: 1 },
      { device: 'd3', seat: 0, character: 2 },
    ]);
  });

  it('moves only the later device off a taken character, to one nobody has', () => {
    expect(giveWay([0, 2], new Set([0]), new Set([0, 1]), 5)).toEqual([3, 2]);
    expect(giveWay([4], new Set([4]), new Set([4, 0]), 5)).toEqual([1]);
    expect(giveWay([1], new Set([0]), new Set([0, 1]), 5)).toEqual([1]);
  });

  it('tracks readiness per device and opens when all are ready or silent', () => {
    const gate = createReadyGate(['d1', 'd2'], 1000);

    expect(gate.isReady('d1')).toBe(false);
    expect(gate.missing()).toEqual(['d1', 'd2']);
    expect(gate.due(1000)).toBe(false);
    expect(gate.due(1000 + READY_SILENCE_MS - 1)).toBe(false);
    expect(gate.due(1000 + READY_SILENCE_MS)).toBe(true);

    expect(gate.ready('unknown')).toBe(false);
    expect(gate.ready('d1')).toBe(true);
    expect(gate.ready('d1')).toBe(false);
    expect(gate.isReady('d1')).toBe(true);
    expect(gate.missing()).toEqual(['d2']);
    expect(gate.due(1500)).toBe(false);

    expect(gate.ready('d2')).toBe(true);
    expect(gate.missing()).toEqual([]);
    expect(gate.due(1500)).toBe(true);
  });

  it('waits for a device that still says it is loading, but not forever', () => {
    const gate = createReadyGate(['d1', 'd2'], 0);
    gate.ready('d1');

    gate.heard('d2', READY_SILENCE_MS);
    expect(gate.due(READY_SILENCE_MS * 2 - 1)).toBe(false);
    expect(gate.due(READY_SILENCE_MS * 2)).toBe(true);

    gate.heard('d2', READY_TIMEOUT_MS - 1);
    expect(gate.due(READY_TIMEOUT_MS - 1)).toBe(false);
    expect(gate.due(READY_TIMEOUT_MS)).toBe(true);
  });

  it('orders finishers by crossing time regardless of arrival order and applies finish grace', () => {
    const book = createFinishBook([4, 5]);

    expect(book.has(4)).toBe(false);
    expect(book.time(4)).toBeUndefined();
    expect(book.over(100)).toBe(false);

    // Kart 5 arrives first with a later time, then kart 4 arrives with an earlier time.
    expect(book.cross(5, 82.5)).toBe(true);
    expect(book.cross(5, 80.0)).toBe(false);
    expect(book.cross(1, 81.0)).toBe(true);
    expect(book.cross(4, 81.0)).toBe(true);

    expect(book.has(4)).toBe(true);
    expect(book.time(4)).toBe(81.0);
    expect([...book.places()]).toEqual([
      [1, 1],
      [4, 2],
      [5, 3],
    ]);
    expect(book.over(83)).toBe(true);

    const order = book.finalOrder(new Map([
      [0, 4200],
      [1, 4650],
      [2, 4300],
      [3, 4300],
      [4, 4650],
      [5, 4650],
    ]));
    expect(order).toEqual([1, 4, 5, 2, 3, 0]);
  });

  it('ends the race after the grace period even when another human has not finished', () => {
    const book = createFinishBook([4, 5]);
    book.cross(0, 70);
    expect(book.over(70 + FINISH_GRACE + 10)).toBe(false);

    book.cross(4, 80);
    expect(book.over(80 + FINISH_GRACE - 0.1)).toBe(false);
    expect(book.over(80 + FINISH_GRACE)).toBe(true);
  });
});
