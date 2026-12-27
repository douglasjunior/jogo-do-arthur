import { beforeAll, describe, expect, it } from '@rstest/core';

import { encodeClientMotion, encodeHostMotion } from '../src/net/motion-codec.js';
import { HOST_SILENCE_MS, START_DELAY_MS, START_SILENCE_MS, createOnlineRace } from '../src/net/online-race.js';
import { encodeEvent } from '../src/net/race-events.js';

import { initialPowers, loadPowerRules } from './power-fixture.js';

let createPowers;
beforeAll(async () => { createPowers = await loadPowerRules(); });

const FRAME = 1 / 60;
const GRID = [
  { id: 0, character: 0, bot: true },
  { id: 1, character: 1, bot: true },
  { id: 2, character: 2, bot: true },
  { id: 3, character: 3, device: 'host', seat: 0 },
  { id: 4, character: 4, device: 'ana', seat: 0 },
  { id: 5, character: 5, device: 'bia', seat: 0 },
];

// A room whose devices share one clock and exchange messages instantly unless they are cut off.
function createRoom(names = ['host', 'ana', 'bia'], startAt = 1000) {
  let time = startAt;
  const devices = {}, offline = new Set();
  const send = (from) => (to, channel, bytes) => {
    if (offline.has(from) || offline.has(to)) return;
    devices[to]?.online.receive(from, channel, bytes);
  };
  for (const name of names) {
    const calls = { results: 0, cancelled: 0, lost: 0 };
    devices[name] = { calls, karts: [], online: createOnlineRace({
      number: 7, grid: GRID, me: name, host: 'host', now: () => time + (devices[name]?.skew ?? 0), localNow: () => time, send: send(name),
      track: { curvatureAt: () => 0, limitAt: () => 20 },
      estimateTimes: (karts, elapsed) => karts.map((kart, i) => kart.time || elapsed + i),
      onResults: () => { calls.results++; }, onCancelled: () => { calls.cancelled++; }, onLost: () => { calls.lost++; },
    }) };
  }
  const attach = (name) => {
    const device = devices[name];
    device.karts = GRID.map(({ id, bot, device: owner }) => ({
      id, ...initialPowers(), local: owner === name, driver: owner === name ? 'local' : bot && name === 'host' ? 'bot' : 'remote',
      s: -6 - id * 4, d: 0, a: 0, v: 0, h: 0, steering: 0, turbo: 0, knockback: 0, lap: 1, finished: 0, time: 0,
    }));
    const powers = createPowers(() => device.karts, () => true, () => true, () => {});
    powers.prepareReset();
    device.online.attach(device.karts, powers);
  };
  function frame(sleeping = []) {
    time += FRAME * 1000;
    for (const [name, { online, karts }] of Object.entries(devices)) {
      if (sleeping.includes(name) || !karts.length) continue;
      online.update();
      for (const kart of karts) {
        if (kart.driver === 'remote') online.moveRemote(kart, FRAME);
        else if (online.untilGreen() !== null && online.untilGreen() < 0) { kart.v = 30; kart.s += 30 * FRAME; }
      }
      online.share(FRAME);
    }
  }
  const run = (seconds, sleeping) => { for (let i = 0; i < seconds * 60; i++) frame(sleeping); };
  const start = () => { names.forEach(attach); run(START_DELAY_MS / 1000 + 0.1); };
  return { devices, attach, frame, run, start, offline, now: () => time, advance: (ms) => { time += ms; } };
}

describe('online race start', () => {
  it('turns green at the same moment everywhere once every device is ready', () => {
    const { devices, attach, run } = createRoom();
    attach('host');
    attach('ana');
    run(1);
    expect(devices.host.online.untilGreen()).toBeNull();
    expect(devices.host.online.missing()).toBe(1);
    attach('bia');
    run(0.1);
    expect(devices.host.online.untilGreen()).toBeGreaterThan(3.6);
    expect(devices.ana.online.untilGreen()).toBe(devices.host.online.untilGreen());
    expect(devices.bia.online.untilGreen()).toBe(devices.host.online.untilGreen());
  });

  it('starts without a slow device, drives its kart, and hands it over when the device is ready', () => {
    const { devices, attach, run } = createRoom();
    attach('host');
    attach('ana');
    run(20.1 + START_DELAY_MS / 1000 + 1);
    expect(devices.host.karts[5].driver).toBe('bot');
    expect(devices.host.karts[4].driver).toBe('remote');
    const ahead = devices.host.karts[5].s;
    expect(ahead).toBeGreaterThan(0);
    attach('bia');
    run(0.3);
    expect(devices.host.karts[5].driver).toBe('remote');
    expect(devices.bia.karts[5].driver).toBe('local');
    expect(devices.bia.karts[5].s).toBeGreaterThan(ahead);
  });

  it('waits for its own track even after the deadline', () => {
    const { devices, attach, run, advance } = createRoom();
    attach('ana');
    advance(25_000);
    run(0.1);
    expect(devices.host.online.untilGreen()).toBeNull();
    attach('host');
    run(0.1);
    expect(devices.ana.online.untilGreen()).not.toBeNull();
  });
});

describe('online race motion', () => {
  it('shows every kart close to where its owner has it', () => {
    const { devices, start, run } = createRoom();
    start();
    devices.ana.karts[4].turbo = 1;
    run(1);
    for (const name of ['host', 'bia']) {
      expect(Math.abs(devices[name].karts[4].s - devices.ana.karts[4].s)).toBeLessThan(1);
      expect(devices[name].karts[4].turbo).toBeGreaterThan(0);
    }
    expect(Math.abs(devices.ana.karts[0].s - devices.host.karts[0].s)).toBeLessThan(1);
  });

  it('drives a silent device with a bot and gives the kart back from the host position', () => {
    const { devices, start, run } = createRoom();
    start();
    const before = devices.ana.karts[4].s;
    run(4, ['ana']);
    expect(devices.host.karts[4].driver).toBe('bot');
    expect(devices.ana.karts[4].s).toBe(before);
    const host = devices.host.karts[4].s;
    run(0.2);
    expect(devices.host.karts[4].driver).toBe('remote');
    expect(devices.ana.karts[4].driver).toBe('local');
    expect(devices.ana.karts[4].s).toBeGreaterThan(host - 1);
  });

  it('ignores motion for karts of other devices, other races, the future, and unknown packets', () => {
    const { devices, start, run, now } = createRoom();
    start();
    const { online, karts } = devices.host, before = karts[5].s;
    const fake = { control: 0, s: 900, d: 0, a: 0, v: 0, h: 0, turbo: false, guided: false, steering: 0, lap: 1, finished: 6 };
    online.receive('ana', 'state', encodeClientMotion({ race: 7, time: now(), karts: [{ ...fake, id: 5 }] }));
    online.receive('bia', 'state', encodeClientMotion({ race: 8, time: now(), karts: [{ ...fake, id: 5 }] }));
    online.receive('bia', 'state', encodeClientMotion({ race: 7, time: now() + 60_000, karts: [{ ...fake, id: 5 }] }));
    online.receive('bia', 'state', new Uint8Array([16, 1, 2]));
    online.receive('bia', 'events', new Uint8Array([18, 1, 2]));
    devices.bia.online.receive('ana', 'state', encodeHostMotion({ race: 7, time: now(), karts: [{ ...fake, id: 3 }] }));
    run(0.1);
    expect(Math.abs(karts[5].s - before)).toBeLessThan(10);
    expect(devices.bia.karts[3].finished).toBe(0);
  });

  it('does nothing with karts before this device has built them', () => {
    const { devices, attach, now } = createRoom();
    const { host, ana } = devices, motion = { id: 3, control: 0, s: 1, d: 0, a: 0, v: 0, h: 0, turbo: false, guided: false, steering: 0, lap: 1, finished: 0 };
    ana.online.update();
    ana.online.share(1);
    ana.online.receive('host', 'state', encodeHostMotion({ race: 7, time: now(), karts: [motion] }));
    host.online.receive('ana', 'state', encodeClientMotion({ race: 7, time: now(), karts: [{ ...motion, id: 4 }] }));
    attach('ana');
    const kart = ana.karts[3];
    ana.online.moveRemote(kart, FRAME);
    expect(kart.s).toBe(-18);
  });

  it('lets a bot drive during a pause while the race goes on', () => {
    const { devices, start } = createRoom();
    start();
    const { online, karts } = devices.ana;
    online.pause(true);
    expect(online.paused).toBe(true);
    expect(karts[4].driver).toBe('bot');
    online.pause(false);
    expect(karts[4].driver).toBe('local');
    expect(karts[5].driver).toBe('remote');
  });
});

describe('online race finish', () => {
  it('orders finishers by the moment they crossed, not by when the news arrives', () => {
    const { devices, start, run } = createRoom();
    start();
    run(1);
    const { host, ana, bia } = devices;
    host.online.crossed(host.karts[3], 0.2);
    expect(host.karts[3].finished).toBe(1);
    ana.online.lag = 0.1;
    ana.online.crossed(ana.karts[4], 0.3);
    expect(host.karts[4].finished).toBe(1);
    expect(host.karts[3].finished).toBe(2);
    run(0.2);
    expect(bia.karts[4].finished).toBe(1);
    bia.online.crossed(bia.karts[5], 0);
    expect(bia.karts[5].finished).toBe(3);
    run(0.1);
    for (const { online, karts, calls } of Object.values(devices)) {
      expect(calls.results).toBe(1);
      expect(online.ended).toBe(true);
      expect(online.order.map((kart) => kart.id)).toEqual(host.online.order.map((kart) => kart.id));
      expect(online.order.map((kart) => kart.time)).toEqual(host.online.order.map((kart) => kart.time));
      expect(online.order.map((kart) => kart.finished)).toEqual([1, 2, 3, 0, 0, 0]);
      expect(karts.filter((kart) => kart.driver === 'local')).toEqual([]);
      online.crossed(karts[0], 0);
      online.pause(true);
      expect(karts[0].finished).toBe(0);
    }
  });

  it('rejects a finish from the future or for a kart of someone else', () => {
    const { devices, start } = createRoom();
    start();
    const { online, karts } = devices.host;
    online.receive('ana', 'events', encodeEvent({ type: 'finish', race: 7, id: 4, time: 500, control: 0 }));
    online.receive('ana', 'events', encodeEvent({ type: 'finish', race: 7, id: 5, time: 0, control: 0 }));
    online.receive('ana', 'events', encodeEvent({ type: 'finish', race: 9, id: 4, time: 0, control: 0 }));
    expect(karts.every((kart) => !kart.finished)).toBe(true);
  });

  it('rejects a finish during the countdown', () => {
    const { devices, attach, run } = createRoom();
    ['host', 'ana', 'bia'].forEach(attach);
    run(1);
    devices.host.online.receive('ana', 'events', encodeEvent({ type: 'finish', race: 7, id: 4, time: 0.5, control: 0 }));
    expect(devices.host.karts[4].finished).toBe(0);
  });

  it('ignores a place from an older packet', () => {
    const { devices, start, run, now } = createRoom();
    start();
    run(0.2);
    const old = { control: 0, s: 1, d: 0, a: 0, v: 0, h: 0, turbo: false, guided: false, steering: 0, lap: 1, finished: 1 };
    devices.ana.online.receive('host', 'state', encodeHostMotion({ race: 7, time: now() - 5000, karts: [{ ...old, id: 3 }, { ...old, id: 4 }] }));
    expect(devices.ana.karts[3].finished).toBe(0);
    expect(devices.ana.karts[4].finished).toBe(0);
  });

  it('keeps the first finish when the same kart reports another', () => {
    const { devices, start, run } = createRoom();
    start();
    run(2);
    const { online, karts } = devices.host;
    online.receive('ana', 'events', encodeEvent({ type: 'finish', race: 7, id: 4, time: 1, control: 0 }));
    online.receive('ana', 'events', encodeEvent({ type: 'finish', race: 7, id: 4, time: 0.5, control: 0 }));
    expect(karts[4].time).toBe(1);
  });

  it('ends half a minute after the first person even if the others never arrive', () => {
    const { devices, start, run } = createRoom();
    start();
    devices.host.online.crossed(devices.host.karts[3], 0);
    run(29);
    expect(devices.host.online.ended).toBe(false);
    run(1.5);
    expect(devices.ana.calls.results).toBe(1);
    expect(devices.ana.online.order[0].id).toBe(3);
    expect(devices.ana.online.order.at(-1).finished).toBe(0);
  });
});

describe('losing the host', () => {
  it('gives up after a few silent seconds during the race and only once', () => {
    const { devices, start, run } = createRoom();
    start();
    run(HOST_SILENCE_MS / 1000 - 0.5, ['host']);
    expect(devices.ana.calls.lost).toBe(0);
    run(1, ['host']);
    expect(devices.ana.calls.lost).toBe(1);
  });

  it('gives up when a race never starts', () => {
    const { devices, attach, run, offline } = createRoom();
    offline.add('host');
    attach('ana');
    run(0.1);
    expect(devices.ana.calls.lost).toBe(0);
    run(START_SILENCE_MS / 1000);
    expect(devices.ana.calls.lost).toBe(1);
  });

  it('does not mistake a clock that has just synchronized for silence', () => {
    const { devices, start, run } = createRoom();
    start();
    devices.ana.skew = 60_000;
    run(0.5);
    expect(devices.ana.calls.lost).toBe(0);
  });

  it('drops a race that finished while this device was still building the track', () => {
    const { devices, attach, run } = createRoom();
    attach('host');
    attach('ana');
    run(26);
    devices.host.online.crossed(devices.host.karts[3], 0);
    run(31);
    expect(devices.bia.online.ended).toBe(true);
    expect(devices.bia.calls.results).toBe(0);
  });

  it('repeats the green light to a device that was cut off when it was announced', () => {
    const { devices, attach, run, offline } = createRoom();
    ['host', 'ana'].forEach(attach);
    run(0.1);
    offline.add('ana');
    attach('bia');
    run(0.5);
    offline.delete('ana');
    run(1.2);
    expect(devices.ana.online.untilGreen()).toBe(devices.host.online.untilGreen());
  });

  it('repeats the results to a device that was cut off at the end', () => {
    const { devices, start, run, offline } = createRoom();
    start();
    for (const id of [3, 4, 5]) devices.host.online.receive(GRID[id].device, 'events', encodeEvent({ type: 'finish', race: 7, id, time: 0.05, control: 0 }));
    devices.host.online.crossed(devices.host.karts[3], 0);
    offline.add('ana');
    run(0.1);
    expect(devices.host.online.ended).toBe(true);
    expect(devices.ana.online.ended).toBe(false);
    offline.delete('ana');
    run(1.2);
    expect(devices.ana.calls.results).toBe(1);
    expect(devices.host.calls.results).toBe(1);
  });

  it('repeats a finish that was lost on the way', () => {
    const { devices, start, run, offline } = createRoom();
    start();
    run(1);
    offline.add('ana');
    devices.ana.online.crossed(devices.ana.karts[4], 0);
    const { time } = devices.ana.karts[4];
    run(0.2);
    offline.delete('ana');
    run(1.2);
    expect(devices.host.karts[4].finished).toBe(1);
    expect(devices.host.karts[4].time).toBe(time);
  });

  it('drops a finish from before the host took the kart over', () => {
    const { devices, start, run, offline } = createRoom();
    start();
    run(1);
    offline.add('ana');
    run(1.5);
    devices.ana.online.crossed(devices.ana.karts[4], 0);
    offline.delete('ana');
    run(1.5);
    expect(devices.host.karts[4].finished).toBe(0);
    expect(devices.ana.karts[4].finished).toBe(0);
    expect(devices.ana.karts[4].time).toBe(0);
    expect(devices.host.karts[4].driver).toBe('remote');
  });

  it('does not mistake its own sleep for a silent host', () => {
    const { devices, start, run, advance } = createRoom();
    start();
    run(1);
    advance(HOST_SILENCE_MS + 3000);
    devices.ana.online.update();
    expect(devices.ana.calls.lost).toBe(0);
  });

  it('ends the race everywhere, without results, when the host cancels it', () => {
    const { devices, attach, run } = createRoom();
    ['host', 'ana'].forEach(attach);
    run(1);
    devices.host.online.cancel();
    for (const name of ['ana', 'bia']) expect(devices[name].calls).toEqual({ results: 0, cancelled: 1, lost: 0 });
    devices.ana.online.receive('host', 'events', encodeEvent({ type: 'cancel', race: 7 }));
    expect(devices.ana.calls.cancelled).toBe(1);
  });

  it('ignores a cancellation from anyone but the host', () => {
    const { devices, start } = createRoom();
    start();
    const news = encodeEvent({ type: 'cancel', race: 7 });
    devices.ana.online.receive('bia', 'events', news);
    devices.host.online.receive('ana', 'events', news);
    expect(devices.ana.online.ended).toBe(false);
    expect(devices.host.online.ended).toBe(false);
  });
});

it('recovers final standings from the new room host and applies them only once', () => {
  const { devices, attach } = createRoom();
  const { online, calls } = devices.ana;
  const standings = GRID.map(({ id }) => ({ id, finished: 0, time: id + 10 }));
  online.followResults(standings);
  expect(calls.results).toBe(0);
  attach('ana');
  online.followResults(standings);
  online.followResults(standings);
  expect(online.results).toEqual(standings);
  expect(online.order.map(({ id, time }) => ({ id, time }))).toEqual(standings.map(({ id, time }) => ({ id, time })));
  expect(calls.results).toBe(1);
});
