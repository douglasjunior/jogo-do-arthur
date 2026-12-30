import { describe, expect, it } from '@rstest/core';

import { readySeconds, roomReadyGate } from '../src/net/room-ready.js';

describe('room readiness', () => {
  it('waits for both host seats before starting a 15-second countdown', () => {
    expect(roomReadyGate(null, 1000, false, false)).toEqual({ deadline: null, forced: false, canChoose: false });
    const gate = roomReadyGate(null, 3000, true, false);
    expect(gate).toEqual({ deadline: 18_000, forced: false, canChoose: false });
    expect(readySeconds(gate.deadline, 3000)).toBe(15);
    expect(readySeconds(gate.deadline, 10_200)).toBe(8);
    expect(readySeconds(gate.deadline, 17_999)).toBe(1);
    expect(readySeconds(gate.deadline, 18_000)).toBe(0);
  });

  it('opens tracks early if everyone confirms and keeps the deadline if someone backs out', () => {
    expect(roomReadyGate(18_000, 4000, true, true).canChoose).toBe(true);
    expect(roomReadyGate(18_000, 5000, true, false)).toEqual({ deadline: 18_000, forced: false, canChoose: false });
  });

  it('starts the countdown if the tracks opened before a guest was missing', () => {
    const first = roomReadyGate(null, 1000, true, true);
    expect(first).toEqual({ deadline: null, forced: false, canChoose: true });
    expect(readySeconds(first.deadline, 1000)).toBeNull();
    expect(roomReadyGate(first.deadline, 5000, true, false).deadline).toBe(20_000);
  });

  it('keeps the grid open to guests who change heroes or arrive after the deadline', () => {
    expect(roomReadyGate(18_000, 17_999, true, false).canChoose).toBe(false);
    for (const now of [18_000, 22_000, 50_000]) {
      expect(roomReadyGate(18_000, now, true, false)).toEqual({ deadline: 18_000, forced: true, canChoose: true });
    }
  });

  it('starts a fresh countdown after the host takes back a local confirmation', () => {
    const reset = roomReadyGate(18_000, 22_000, false, false);
    expect(reset).toEqual({ deadline: null, forced: false, canChoose: false });
    expect(roomReadyGate(reset.deadline, 25_000, true, false).deadline).toBe(40_000);
  });
});
