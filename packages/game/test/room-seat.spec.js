import { describe, expect, it } from '@rstest/core';
import { forgetSeat, readSeat, saveSeat } from '../src/net/room-seat.js';

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

const identity = { code: 'BCDFGH', deviceId: 'dev-1', token: 'tok-1' };

describe('room seat', () => {
  it('should return the saved seat only to the same room and number of players', () => {
    const storage = createStorage();
    saveSeat(storage, { ...identity, seats: 2 });
    expect(readSeat(storage, 'BCDFGH', 2)).toEqual(identity);
    expect(readSeat(storage, 'BCDFGH', 1)).toBeNull();
    expect(readSeat(storage, 'NPVWXZ', 2)).toBeNull();
    expect(readSeat(storage, null, 2)).toBeNull();
  });

  it('should find nothing once forgotten or when the saved text is broken', () => {
    const storage = createStorage();
    saveSeat(storage, { ...identity, seats: 1 });
    forgetSeat(storage);
    expect(readSeat(storage, 'BCDFGH', 1)).toBeNull();
    storage.setItem('room-seat', '{');
    expect(readSeat(storage, 'BCDFGH', 1)).toBeNull();
  });
});
