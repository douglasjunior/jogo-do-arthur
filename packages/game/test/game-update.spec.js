import { describe, expect, it } from '@rstest/core';
import { forgetUpdate, planUpdate } from '../src/net/game-update.js';

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

describe('game update', () => {
  it('should reload at most three times, giving the site time between them', () => {
    const storage = createStorage();
    expect(planUpdate(storage, 0)).toBe('reload');
    expect(planUpdate(storage, 19_999)).toBe('wait');
    expect(planUpdate(storage, 20_000)).toBe('reload');
    expect(planUpdate(storage, 40_000)).toBe('reload');
    expect(planUpdate(storage, 59_999)).toBe('wait');
    expect(planUpdate(storage, 60_000)).toBe('give-up');
  });

  it('should start over after the device caught up', () => {
    const storage = createStorage();
    planUpdate(storage, 0);
    forgetUpdate(storage);
    expect(planUpdate(storage, 1)).toBe('reload');
  });
});
