import { afterEach, describe, expect, it, rs } from '@rstest/core';
import { download, insist } from '../src/insist.js';
import { planUpdate, reloadGame } from '../src/net/game-update.js';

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
    storage.setItem('game-update', JSON.stringify({ version: -1, attempts: 3, at: 0 }));
    expect(planUpdate(storage, 1)).toBe('reload');
  });
});

describe('missing files', () => {
  afterEach(() => {
    rs.useRealTimers();
    rs.unstubAllGlobals();
    rs.restoreAllMocks();
  });

  it('retries temporary failures and shares the reload guard across files and room updates', async () => {
    rs.useFakeTimers();
    rs.stubGlobal('sessionStorage', createStorage());
    rs.stubGlobal('location', { reload: rs.fn() });
    rs.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchFile = rs.fn().mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ status: 503 }).mockResolvedValueOnce({ status: 404 }).mockResolvedValue({ ok: true });
    rs.stubGlobal('fetch', fetchFile);
    const file = insist('sky', () => download('sky'));
    await rs.advanceTimersByTimeAsync(3999);
    expect(location.reload).not.toHaveBeenCalled();
    await rs.advanceTimersByTimeAsync(1);
    expect(location.reload).toHaveBeenCalledTimes(1);
    reloadGame();
    await rs.advanceTimersByTimeAsync(2000);
    expect(await file).toEqual({ ok: true });
    expect(location.reload).toHaveBeenCalledTimes(1);
  });

  it('stops retrying an abandoned track after a PlayCanvas 404', async () => {
    rs.useFakeTimers();
    rs.stubGlobal('sessionStorage', createStorage());
    rs.stubGlobal('location', { reload: rs.fn() });
    const get = rs.fn().mockRejectedValue(404), controller = new AbortController();
    const file = insist('track', get, controller.signal);
    await rs.advanceTimersByTimeAsync(0);
    expect(location.reload).toHaveBeenCalledOnce();
    controller.abort();
    const stopped = expect(file).rejects.toMatchObject({ name: 'AbortError' });
    await rs.advanceTimersByTimeAsync(2000);
    await stopped;
    expect(get).toHaveBeenCalledOnce();
  });
});
