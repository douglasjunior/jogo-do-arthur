import { describe, expect, it } from '@rstest/core';

import { createBadNetwork, isLocalHost, parseBadNetwork } from '../src/net/bad-network.js';

function createFakeScheduler() {
  let clock = 0;
  let nextId = 1;
  const tasks = new Map();

  return {
    now: () => clock,
    setTimeout(fn, delay) {
      const id = nextId++;
      tasks.set(id, { at: clock + delay, fn });
      return id;
    },
    clearTimeout(id) {
      tasks.delete(id);
    },
    advance(ms) {
      const end = clock + ms;
      while (true) {
        let earliestId = null;
        let earliestAt = Infinity;
        for (const [id, task] of tasks) {
          if (task.at <= end && task.at < earliestAt) {
            earliestAt = task.at;
            earliestId = id;
          }
        }
        if (earliestId === null) break;
        const task = tasks.get(earliestId);
        tasks.delete(earliestId);
        clock = task.at;
        task.fn();
      }
      clock = end;
    },
    fireInReverseOrder() {
      const list = [...tasks.entries()].reverse();
      tasks.clear();
      for (const [, task] of list) task.fn();
    },
  };
}

describe('bad-network', () => {
  it('recognizes local and private hostnames only', () => {
    expect(isLocalHost('')).toBe(false);
    expect(isLocalHost('douglasjunior.work')).toBe(false);
    expect(isLocalHost('172.15.0.1')).toBe(false);

    expect(isLocalHost('localhost')).toBe(true);
    expect(isLocalHost('127.0.0.1')).toBe(true);
    expect(isLocalHost('::1')).toBe(true);
    expect(isLocalHost('[::1]')).toBe(true);
    expect(isLocalHost('game.localhost')).toBe(true);
    expect(isLocalHost('ipad.local')).toBe(true);
    expect(isLocalHost('10.0.0.5')).toBe(true);
    expect(isLocalHost('192.168.1.42')).toBe(true);
    expect(isLocalHost('172.16.0.1')).toBe(true);
    expect(isLocalHost('172.31.255.254')).toBe(true);
  });

  it('parses delay, jitter, and loss only on local addresses', () => {
    expect(parseBadNetwork('?delay=150&jitter=50&loss=5', 'douglasjunior.work')).toBeNull();
    expect(parseBadNetwork('?online', 'localhost')).toBeNull();
    expect(parseBadNetwork('?delay=-5&jitter=abc&loss=', 'localhost')).toBeNull();
    expect(parseBadNetwork('?delay=150&jitter=50&loss=5', 'localhost')).toEqual({
      delay: 150,
      jitter: 50,
      loss: 5,
    });
    expect(parseBadNetwork('?delay=99999&loss=250', '127.0.0.1')).toEqual({
      delay: 10_000,
      jitter: 0,
      loss: 100,
    });
  });

  it('drops only state packets according to loss and delivers state with delay and jitter', () => {
    const scheduler = createFakeScheduler();
    const rolls = [0.02, 0.5, 0.9, 0.5, 0.1];
    let i = 0;
    const net = createBadNetwork({
      delay: 100,
      jitter: 40,
      loss: 10,
      random: () => rolls[i++],
      now: scheduler.now,
      setTimeout: scheduler.setTimeout,
      clearTimeout: scheduler.clearTimeout,
    });

    const delivered = [];
    // Roll 0.02 * 100 = 2 < 10 -> dropped.
    expect(net.send('state', () => delivered.push('dropped'))).toBe(false);
    // Roll 0.5 -> kept; jitter roll 0.9 -> +32 ms => 132 ms.
    expect(net.send('state', () => delivered.push('first'))).toBe(true);
    // Roll 0.5 -> kept; jitter roll 0.1 -> -32 ms => 68 ms (reorders ahead of first).
    expect(net.send('state', () => delivered.push('second'))).toBe(true);
    expect(net.pending()).toBe(2);

    scheduler.advance(70);
    expect(delivered).toEqual(['second']);
    scheduler.advance(70);
    expect(delivered).toEqual(['second', 'first']);
    expect(net.pending()).toBe(0);
  });

  it('keeps events in order and never drops them even with 100% loss and high jitter', () => {
    const scheduler = createFakeScheduler();
    const rolls = [1, 0, 0.5];
    let i = 0;
    const net = createBadNetwork({
      delay: 100,
      jitter: 80,
      loss: 100,
      random: () => rolls[i++],
      now: scheduler.now,
      setTimeout: scheduler.setTimeout,
      clearTimeout: scheduler.clearTimeout,
    });

    const delivered = [];
    expect(net.send('events', () => delivered.push(1))).toBe(true);
    expect(net.send('events', () => delivered.push(2))).toBe(true);
    expect(net.send('events', () => delivered.push(3))).toBe(true);

    scheduler.advance(179);
    expect(delivered).toEqual([]);
    scheduler.advance(1);
    expect(delivered).toEqual([1, 2, 3]);
  });

  it('preserves event FIFO order even if timers fire in reverse and cancels pending work on clear', () => {
    const scheduler = createFakeScheduler();
    const net = createBadNetwork({
      delay: 50,
      now: scheduler.now,
      setTimeout: scheduler.setTimeout,
      clearTimeout: scheduler.clearTimeout,
    });

    const delivered = [];
    net.send('events', () => delivered.push('a'));
    net.send('events', () => delivered.push('b'));
    scheduler.fireInReverseOrder();
    expect(delivered).toEqual(['a', 'b']);

    net.send('state', () => delivered.push('c'));
    net.send('events', () => delivered.push('d'));
    expect(net.pending()).toBe(2);
    net.clear();
    expect(net.pending()).toBe(0);
    scheduler.advance(500);
    expect(delivered).toEqual(['a', 'b']);
  });

  it('uses default options when none are passed', () => {
    const net = createBadNetwork();
    expect(net.pending()).toBe(0);
    net.send('events', () => {});
    expect(net.pending()).toBe(1);
    net.clear();
    expect(net.pending()).toBe(0);
  });
});
