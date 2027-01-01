import { beforeAll, describe, expect, it } from '@rstest/core';
import { CUPS, scoreRace, seatCup, startCup } from '../src/race/cup.js';

import { encodeClientMotion, encodeHostMotion } from '../src/net/motion-codec.js';
import { START_DELAY_MS, createOnlineRace } from '../src/net/online-race.js';
import { encodeEvent } from '../src/net/race-events.js';

import { createBadNetwork } from './bad-network.js';
import { takeSnapshot } from '../src/race/snapshot.js';
import { packState, unpackState, unwrapRace, wrapRace } from '../src/net/race-packet.js';
import { raceWorld, initialPowers, loadPowerRules } from './power-fixture.js';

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

const gridOfSize = (size) => [...GRID, ...Array.from({ length: size - GRID.length }, (_, i) => ({ id: GRID.length + i, bot: true }))];

// A room whose devices share one clock and exchange messages instantly unless they are cut off.
function hostSamples(sample, overrides = [sample]) {
  return GRID.map(({ id }) => overrides.find((kart) => kart.id === id) ?? { ...sample, id, finished: 0 });
}

function createRoom(names = ['host', 'ana', 'bia'], startAt = 1000, { finishLine = 0, grid = GRID, cup, delay = false, offsets = {}, drop } = {}) {
  let time = startAt;
  const reports = [], handovers = [], penalties = [];
  const devices = {}, offline = new Set();
  const queue = [], dropped = [];
  let seed = 27;
  const network = delay && createBadNetwork({
    delay: 150, jitter: 50, loss: 5, now: () => time,
    random: () => (seed = seed * 16807 % 2147483647) / 2147483647,
    setTimeout(fn, ms) { queue.push({ fn, at: time + ms }); return queue.length; },
  });
  const send = (from) => (to, channel, bytes) => {
    if (offline.has(from) || offline.has(to) || drop?.(from, to, bytes)) return;
    const deliver = () => {
      if (!offline.has(from) && !offline.has(to)) devices[to]?.online.receive(from, channel, bytes);
    };
    if (!network) deliver();
    else if (!network.send(channel, deliver)) dropped.push(channel);
  };
  function reload(name) {
    const calls = { results: 0, cancelled: 0, lost: 0 };
    devices[name] = { calls, karts: [], online: createOnlineRace({
      number: 7, epoch: 1, grid, cup, me: name, host: 'host', now: (id) => time + (offsets[id] ?? 0) + (devices[name]?.skew ?? 0), localNow: () => time, send: send(name),
      track: { curvatureAt: () => 0, limitAt: () => 20, length: 1500, finishLine, topSpeed: () => 40 }, onPenalty: () => penalties.push(name),
      estimateTimes: (karts, elapsed) => karts.map((kart, i) => kart.time || elapsed + i),
      reportMissing: (epoch) => reports.push([name, epoch]), handover: (epoch) => handovers.push([name, epoch]),
      onResults: () => { calls.results++; }, onCancelled: () => { calls.cancelled++; }, onLost: () => { calls.lost++; },
    }) };
  }
  names.forEach(reload);
  const attach = (name) => {
    const device = devices[name];
    device.karts = grid.map(({ id, bot, device: owner }) => ({
      id, ...initialPowers(), local: owner === name, driver: owner === name ? 'local' : bot && name === 'host' ? 'bot' : 'remote',
      s: -6 - id * 4, d: 0, a: 0, v: 0, h: 0, steering: 0, turbo: 0, knockback: 0, lap: 1, finished: 0, time: 0,
    }));
    const powers = createPowers(() => device.karts, () => true, () => true, () => {});
    powers.prepareReset();
    device.world = raceWorld(device.karts, powers);
    device.online.attach(device.world);
  };
  function frame(sleeping = []) {
    time += FRAME * 1000;
    queue.sort((a, b) => a.at - b.at);
    while (queue[0]?.at <= time) queue.shift().fn();
    for (const [name, { online, karts, world }] of Object.entries(devices)) {
      if (sleeping.includes(name)) continue;
      online.update();
      if (!karts.length || online.frozen) continue;
      world.clock += FRAME;
      if (online.untilGreen() < 0) world.state = 'racing';
      world.powers.step(FRAME, !!world.simulateItems);
      for (const kart of karts) {
        if (kart.driver === 'remote') online.moveRemote(kart, FRAME);
        else if (online.untilGreen() !== null && online.untilGreen() < 0) { kart.v = 30; kart.s += 30 * FRAME; }
      }
      online.share(FRAME);
    }
  }
  const run = (seconds, sleeping) => { for (let i = 0; i < seconds * 60; i++) frame(sleeping); };
  const start = () => { names.forEach(attach); run(START_DELAY_MS / 1000 + 0.1); };
  function elect(hostId, epoch, absent = [...offline]) {
    const state = { hostId, epoch, devices: names.map((id) => ({ id, online: !absent.includes(id) })) };
    for (const name of names) if (!offline.has(name)) devices[name].online.room(state);
    expect(names.filter((name) => !offline.has(name) && devices[name].online.isHost)).toEqual([hostId]);
  }
  return { reload, dropped, penalties, elect, reports, handovers, devices, attach, frame, run, start, offline, now: () => time, advance: (ms) => { time += ms; } };
}

describe('online race start', () => {
  it.each(['host', 'ana'])('keeps racing while %s downloads and catches up after the deadline', (slow) => {
    const grid = GRID.map((entry) => entry.device === 'bia' ? { id: 5, bot: true } : entry);
    const { attach, run, devices, reports } = createRoom(['host', 'ana'], 1000, { grid });
    const fast = slow === 'host' ? 'ana' : 'host';
    attach(fast);
    run(136);
    expect(reports).toEqual([]);
    expect(devices[fast].calls.lost).toBe(0);
    expect(devices[fast].online.frozen).toBe(false);
    expect(devices[slow].online.synced).toBe(false);
    if (slow === 'ana') expect(devices.host.karts[4].s).toBeGreaterThan(200);
    attach(slow);
    run(0.5);
    expect(devices.ana.online.synced).toBe(true);
    expect(devices.ana.online.untilGreen()).toBe(devices.host.online.untilGreen());
    expect(devices.host.karts[4].driver).toBe('remote');
  });

  it('accepts loading heartbeats after a drop but detects a page that stops sending them', () => {
    const { attach, devices, run, offline } = createRoom(['host', 'ana']);
    attach('host');
    run(125);
    offline.add('ana');
    run(2);
    expect(devices.host.online.frozen).toBe(true);
    offline.clear();
    run(5);
    expect(devices.host.online.frozen).toBe(false);
    expect(devices.host.karts[4].driver).toBe('bot');
  });

  it('turns green at the same moment everywhere once every device is ready', () => {
    const { devices, attach, run } = createRoom();
    attach('host');
    attach('ana');
    run(1);
    expect(devices.host.online.untilGreen()).toBeNull();
    expect(devices.host.online.missing()).toBe(1);
    run(60);
    expect(devices.host.online.waiting).toBe(true);
    expect(devices.ana.online.waiting).toBe(true);
    attach('bia');
    run(0.1);
    expect(devices.host.online.untilGreen()).toBeGreaterThan(3.6);
    expect(devices.ana.online.waiting).toBe(false);
    expect(devices.ana.online.untilGreen()).toBe(devices.host.online.untilGreen());
    expect(devices.bia.online.untilGreen()).toBe(devices.host.online.untilGreen());
  });

  it('shows everyone who burns rubber before the green light', () => {
    const { devices, attach, run } = createRoom();
    ['host', 'ana', 'bia'].forEach(attach);
    devices.ana.karts[4].burnout = true;
    run(0.5);
    const seenBy = (name) => [4, 5].map((id) => devices[name].online.burnsOut(devices[name].karts[id]));
    expect(seenBy('host')).toEqual([true, false]);
    expect(seenBy('bia')).toEqual([true, false]);
    devices.ana.karts[4].burnout = false;
    run(0.5);
    expect(seenBy('bia')).toEqual([false, false]);
  });

  it('shows everyone the drift of a person and of a rival', () => {
    const { devices, attach, run } = createRoom();
    ['host', 'ana', 'bia'].forEach(attach);
    run(START_DELAY_MS / 1000 + 0.5);
    devices.ana.karts[4].drift = { level: 2, remaining: 0 };
    devices.host.karts[0].drift = { level: 3, remaining: 0.6 };
    run(0.5);
    const seenBy = (name) => [4, 0].map((id) => devices[name].karts[id].drift);
    expect(seenBy('bia')).toEqual([{ reported: true, level: 2, remaining: 0 }, { reported: true, level: 3, remaining: expect.any(Number) }]);
    expect(devices.bia.karts[0].drift.remaining).toBeGreaterThan(0);
    expect(devices.host.karts[4].drift).toEqual({ reported: true, level: 2, remaining: 0 });
    devices.ana.karts[4].drift = devices.host.karts[0].drift = null;
    run(0.5);
    expect(seenBy('bia')).toEqual([null, null]);
  });

  it('starts without a slow device, drives its kart, and hands it over when the device is ready', () => {
    const { devices, attach, run } = createRoom();
    attach('host');
    attach('ana');
    run(120.1 + START_DELAY_MS / 1000 + 1);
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
    advance(125_000);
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
    const fake = { control: 0, s: 900, d: 0, a: 0, v: 0, h: 0, turbo: false, guided: false, burnout: false, driftLevel: 0, driftBoost: false, steering: 0, lap: 1, finished: 6 };
    online.receive('ana', 'state', wrapRace(7, 1, 0, 'data', encodeClientMotion({ race: 7, time: now(), karts: [{ ...fake, id: 5 }] })));
    online.receive('bia', 'state', wrapRace(7, 1, 0, 'data', encodeClientMotion({ race: 8, time: now(), karts: [{ ...fake, id: 5 }] })));
    online.receive('bia', 'state', wrapRace(7, 1, 0, 'data', encodeClientMotion({ race: 7, time: now() + 60_000, karts: [{ ...fake, id: 5 }] })));
    online.receive('bia', 'state', wrapRace(7, 1, 0, 'data', new Uint8Array([16, 1, 2])));
    online.receive('bia', 'events', wrapRace(7, 1, 0, 'data', new Uint8Array([18, 1, 2])));
    devices.bia.online.receive('ana', 'state', wrapRace(7, 1, 0, 'data', encodeHostMotion({ race: 7, time: now(), karts: hostSamples({ ...fake, id: 3 }) })));
    run(0.1);
    expect(Math.abs(karts[5].s - before)).toBeLessThan(10);
    expect(devices.bia.karts[3].finished).toBe(0);
  });

  it('rejects a motion packet that omits a kart on a two-player device', () => {
    const grid = gridOfSize(10).map((entry) => entry.id === 9 ? { id: 9, device: 'ana', seat: 1 } : entry);
    const { devices, start, now } = createRoom(undefined, undefined, { grid });
    start();
    const { online, karts } = devices.host;
    const kart = { ...karts[4], lap: 2, turbo: false, guided: false, burnout: false, driftLevel: 0, driftBoost: false, control: 0 };
    const partial = encodeClientMotion({ race: 7, time: now() + 1, karts: [kart] }, grid.length);
    online.receive('ana', 'state', wrapRace(7, 1, 0, 'data', partial));
    expect(karts[4].lap).toBe(1);
  });

  it('does nothing with karts before this device has built them', () => {
    const { devices, attach, now } = createRoom();
    const { host, ana } = devices, motion = { id: 3, control: 0, s: 1, d: 0, a: 0, v: 0, h: 0, turbo: false, guided: false, burnout: false, driftLevel: 0, driftBoost: false, steering: 0, lap: 1, finished: 0 };
    ana.online.update();
    ana.online.share(1);
    ana.online.receive('host', 'state', wrapRace(7, 1, 0, 'data', encodeHostMotion({ race: 7, time: now(), karts: hostSamples(motion) })));
    host.online.receive('ana', 'state', wrapRace(7, 1, 0, 'data', encodeClientMotion({ race: 7, time: now(), karts: [{ ...motion, id: 4 }] })));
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
  it.each([6, 10])('orders %i karts by the moment they crossed, not by when the news arrives', (size) => {
    const { devices, start, run } = createRoom(undefined, undefined, { grid: gridOfSize(size) });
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
      expect(online.order.map((kart) => kart.finished)).toEqual([1, 2, 3, ...Array(size - 3).fill(0)]);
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
    online.receive('ana', 'events', wrapRace(7, 1, 0, 'data', encodeEvent({ type: 'finish', race: 7, id: 4, time: 500, control: 0 })));
    online.receive('ana', 'events', wrapRace(7, 1, 0, 'data', encodeEvent({ type: 'finish', race: 7, id: 5, time: 0, control: 0 })));
    online.receive('ana', 'events', wrapRace(7, 1, 0, 'data', encodeEvent({ type: 'finish', race: 9, id: 4, time: 0, control: 0 })));
    expect(karts.every((kart) => !kart.finished)).toBe(true);
  });

  it('rejects a finish during the countdown', () => {
    const { devices, attach, run } = createRoom();
    ['host', 'ana', 'bia'].forEach(attach);
    run(1);
    devices.host.online.receive('ana', 'events', wrapRace(7, 1, 0, 'data', encodeEvent({ type: 'finish', race: 7, id: 4, time: 0.5, control: 0 })));
    expect(devices.host.karts[4].finished).toBe(0);
  });

  it('ignores a place from an older packet', () => {
    const { devices, start, run, now } = createRoom();
    start();
    run(0.2);
    const old = { control: 0, s: 1, d: 0, a: 0, v: 0, h: 0, turbo: false, guided: false, burnout: false, driftLevel: 0, driftBoost: false, steering: 0, lap: 1, finished: 1 };
    devices.ana.online.receive('host', 'state', wrapRace(7, 1, 0, 'data', encodeHostMotion({ race: 7, time: now() - 5000, karts: hostSamples(old, [{ ...old, id: 3 }, { ...old, id: 4, finished: 2 }]) })));
    expect(devices.ana.karts[3].finished).toBe(0);
    expect(devices.ana.karts[4].finished).toBe(0);
  });

  it('keeps the first finish when the same kart reports another', () => {
    const { devices, start, run } = createRoom();
    start();
    run(2);
    const { online, karts } = devices.host;
    online.receive('ana', 'events', wrapRace(7, 1, 0, 'data', encodeEvent({ type: 'finish', race: 7, id: 4, time: 1, control: 0 })));
    online.receive('ana', 'events', wrapRace(7, 1, 0, 'data', encodeEvent({ type: 'finish', race: 7, id: 4, time: 0.5, control: 0 })));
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
  it('gives up after thirty silent seconds during the race and only once', () => {
    const { devices, start, run } = createRoom();
    start();
    run(30000 / 1000 - 0.5, ['host']);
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
    run(30000 / 1000);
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
    run(126);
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
    for (const id of [3, 4, 5]) devices.host.online.receive(GRID[id].device, 'events', wrapRace(7, 1, 0, 'data', encodeEvent({ type: 'finish', race: 7, id, time: 0.05, control: 0 })));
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
    advance(30000 + 3000);
    devices.ana.online.update();
    expect(devices.ana.calls.lost).toBe(0);
  });

  it('ends the race everywhere, without results, when the host cancels it', () => {
    const { devices, attach, run } = createRoom();
    ['host', 'ana'].forEach(attach);
    run(1);
    devices.host.online.cancel();
    for (const name of ['ana', 'bia']) expect(devices[name].calls).toEqual({ results: 0, cancelled: 1, lost: 0 });
    devices.ana.online.receive('host', 'events', wrapRace(7, 1, 0, 'data', encodeEvent({ type: 'cancel', race: 7 })));
    expect(devices.ana.calls.cancelled).toBe(1);
  });

  it('ignores a cancellation from anyone but the host', () => {
    const { devices, start } = createRoom();
    start();
    const news = encodeEvent({ type: 'cancel', race: 7 });
    devices.ana.online.receive('bia', 'events', wrapRace(7, 1, 0, 'data', news));
    devices.host.online.receive('ana', 'events', wrapRace(7, 1, 0, 'data', news));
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

describe('race recovery', () => {
  it('acknowledges recovery without substituting a fresh grid for the kart just taken over', () => {
    const room = createRoom();
    room.start();
    room.run(10);
    const { host } = room.devices;
    const position = host.karts[4].s;
    room.run(1.6, ['ana', 'bia']);
    expect(host.online.frozen).toBe(true);
    room.reload('ana');
    room.attach('ana');
    const ana = room.devices.ana;
    expect(ana.online.synced).toBe(false);
    room.run(2);
    expect(ana.online.synced).toBe(true);
    expect(ana.karts[4].s).toBeGreaterThan(position - 1);
    expect(host.karts[4].s).toBeGreaterThanOrEqual(position - 1);
  });

  it('freezes all three clocks, reports only after four seconds and resumes in the old epoch', () => {
    const { devices, start, offline, reports, run } = createRoom();
    start();
    run(1);
    offline.add('host');
    run(1.6);
    const { host, ana, bia } = devices;
    const left = host.online.untilGreen(), clock = ana.world.clock;
    for (const { online } of Object.values(devices)) expect(online.frozen).toBe(true);
    run(1.4);
    expect(reports).toEqual([]);
    expect(ana.world.clock).toBe(clock);
    expect(host.online.untilGreen()).toBe(left);
    offline.clear();
    run(0.8);
    expect(bia.online.frozen).toBe(true);
    run(1);
    for (const { online } of Object.values(devices)) {
      expect(online.frozen).toBe(false);
      expect(online.untilGreen()).toBeCloseTo(host.online.untilGreen());
    }
    expect(reports).toEqual([]);
    expect(left - host.online.untilGreen()).toBeLessThan(0.81);
    expect(host.karts[4].driver).toBe('remote');
    offline.add('host');
    run(6.2);
    expect(reports).toEqual([['ana', 1], ['bia', 1], ['ana', 1], ['bia', 1]]);
  });

  it('replaces a lost host after a finish and excludes the stop from the thirty second grace', () => {
    const { devices, start, run, offline, elect } = createRoom();
    start();
    run(1);
    const { host, ana, bia } = devices;
    host.online.crossed(host.karts[3], 0.01);
    const first = host.karts[3].time;
    offline.add('host');
    run(4.1);
    const s = ana.karts[4].s;
    elect('ana', 2);
    run(0.8);
    expect(ana.karts[4].s).toBe(s);
    run(1);
    expect(ana.karts[3].driver).toBe('bot');
    expect(ana.karts[3].time).toBe(first);
    expect(bia.online.host).toBe('ana');
    run(27);
    expect(ana.online.ended).toBe(false);
    run(2);
    expect(ana.online.results).toEqual(bia.online.results);
    expect(ana.online.results[0]).toEqual({ id: 3, time: first, finished: 1 });
  });

  it('restores both local seats, rejects an obsolete host and returns its kart on a lossy link', () => {
    const grid = GRID.map((entry) => entry.id === 2 ? { id: 2, device: 'ana', seat: 1 } : entry);
    const { devices, start, run, offline, elect, dropped } = createRoom(undefined, 1000,
      { grid, delay: true, offsets: { host: 60000, ana: 500, bia: 9000 } });
    const { host, ana, bia } = devices;
    start();
    run(2);
    offline.add('host');
    run(4.2);
    elect('ana', 2);
    run(2.5);
    expect(ana.online.frozen).toBe(false);
    expect(ana.karts.map((k) => k.driver)).toEqual(['bot', 'bot', 'local', 'bot', 'local', 'remote']);
    const cancel = encodeEvent({ type: 'cancel', race: 7 });
    bia.online.receive('host', 'events', wrapRace(7, 2, 0, 'data', cancel));
    bia.online.receive('ana', 'events', wrapRace(7, 1, 0, 'data', cancel));
    expect(bia.online.ended).toBe(false);
    offline.clear();
    elect('ana', 2);
    run(2);
    expect(host.online.isHost).toBe(false);
    expect(host.online.frozen).toBe(false);
    expect(ana.karts[3].driver).toBe('remote');
    expect(host.karts[3].driver).toBe('local');
    expect(host.online.untilGreen()).toBeCloseTo(ana.online.untilGreen());
    for (const [device, id] of [[ana, 4], [bia, 5], [host, 3], [ana, 2]]) device.online.crossed(device.karts[id], id / 100);
    run(1);
    expect(dropped.length).toBeGreaterThan(0);
    expect(ana.online.order.map((k) => k.id).slice(0, 4)).toEqual([5, 4, 3, 2]);
    expect(host.online.results).toEqual(ana.online.results);
    expect(bia.online.results).toEqual(ana.online.results);
  });

  it('hands over once while hidden during countdown and recovers again when the successor disappears', () => {
    const { devices, attach, handovers, offline, elect, run } = createRoom();
    Object.keys(devices).forEach(attach);
    run(1);
    const { host, ana, bia } = devices;
    host.online.hide();
    host.online.hide();
    host.online.pause(true);
    expect(handovers).toEqual([['host', 1]]);
    const left = ana.online.untilGreen();
    elect('ana', 2);
    run(0.6);
    expect(ana.online.untilGreen()).toBeCloseTo(left);
    offline.add('ana');
    elect('bia', 3);
    run(1.4);
    expect(bia.online.untilGreen()).toBeCloseTo(left - 0.4, 1);
    expect(host.karts[3].driver).toBe('bot');
    run(4);
    expect(host.online.untilGreen()).toBeCloseTo(bia.online.untilGreen());
    expect(bia.karts[4].driver).toBe('bot');
  });

  it.each([6, 10])('keeps newer power samples, hidden boxes and rival decisions on promotion with %i karts', (size) => {
    const { devices, start, run, elect } = createRoom(undefined, undefined, { grid: gridOfSize(size) });
    start();
    const { host, ana, bia } = devices;
    host.karts[0].skill = 0.45;
    bia.karts[5].lap = 2;
    run(1.1);
    const powers = host.world.powers;
    host.world.simulateItems = true;
    host.karts[3].d = 12;
    powers.grant(host.karts[4], 'shield');
    powers.grant(host.karts[3], 'web');
    powers.use(host.karts[3], 1);
    powers.boxes[1].hiddenUntil = powers.time + 4;
    run(0.1);
    const deadline = powers.boxes[1].hiddenUntil;
    elect('ana', 2);
    run(1.1);
    expect(ana.karts[0].skill).toBeCloseTo(0.45);
    expect(ana.karts[5].lap).toBe(2);
    expect(ana.karts[4].power).toBe('shield');
    expect(bia.world.powers.boxes[1].hiddenUntil).toBeCloseTo(deadline);
    expect(ana.world.powers.webs[0].airborne).toBeGreaterThan(0);
    expect(ana.world.powers.grant(ana.karts[4], 'trap')).toBe(true);
    ana.world.powers.use(ana.karts[4], -1);
    expect(ana.world.powers.traps[0].n).toBe(2);
    expect(host.world.powers.grant(host.karts[3], 'trap')).toBe(false);
  });

  it('keeps a turbo whose use was lost with the host', () => {
    const { devices, start, run, offline, elect } = createRoom();
    start();
    const { host, ana } = devices, k = ana.karts[4];
    host.world.powers.grant(host.karts[4], 'turbo3');
    run(0.2);
    offline.add('host');
    Object.assign(k, { powerPressed: true, aim: 1 });
    ana.online.powerInput();
    k.powerPressed = false;
    elect('ana', 2);
    expect(k.power).toBe('turbo3');
    expect(k.uses).toBe(3);
    run(1.2);
    expect(k.uses).toBe(3);
  });

  it('keeps every person where they stopped when the host sleeps and returns', () => {
    const { devices, start, run } = createRoom();
    start();
    run(1);
    const { host, ana, bia } = devices, clock = -host.online.untilGreen();
    run(3, ['host']);
    const stopped = [ana.karts[4].s, bia.karts[5].s];
    expect(ana.online.frozen).toBe(true);
    run(0.9);
    expect(ana.online.frozen).toBe(true);
    expect([ana.karts[4].s, bia.karts[5].s]).toEqual(stopped);
    expect(host.karts[4].s).toBeCloseTo(stopped[0], 1);
    expect(-host.online.untilGreen()).toBeCloseTo(clock + 1.5, 1);
    run(1);
    expect(ana.online.frozen).toBe(false);
    expect(host.karts.map((k) => k.driver)).toEqual(['bot', 'bot', 'bot', 'local', 'remote', 'remote']);
    expect(ana.karts[4].s).toBeGreaterThan(stopped[0]);
  });

  it('returns to the present when old states were waiting for a device that slept', () => {
    const { devices, start, run, elect, now } = createRoom();
    start();
    elect('ana', 2);
    run(1.5);
    const { ana, bia } = devices;
    elect('ana', 3);
    const old = packState(takeSnapshot(ana.world), new Uint8Array(ana.world.karts.length), now() - 1600, ana.online.untilGreen() * 1000);
    bia.online.receive('ana', 'events', wrapRace(7, 3, 0, 'resume', old));
    bia.online.update();
    expect(bia.online.frozen).toBe(true);
    run(1.5);
    expect(bia.online.frozen).toBe(false);
    expect(bia.online.untilGreen()).toBeCloseTo(ana.online.untilGreen());
  });

  it('continues from where the host was driving a silent kart when the election comes first', () => {
    const { devices, start, run, elect, now } = createRoom();
    start();
    run(1);
    const { ana, bia } = devices;
    const kart = { ...ana.karts[4], s: ana.karts[4].s + 40, lap: 2, control: 1, turbo: false, guided: true, burnout: false, driftLevel: 0, driftBoost: false };
    for (const { online } of [ana, bia]) online.receive('host', 'state', wrapRace(7, 1, 0, 'data', encodeHostMotion({ race: 7, time: now() + 1, karts: hostSamples(kart) })));
    elect('bia', 2);
    expect(ana.karts[4].s).toBeCloseTo(kart.s, 1);
    expect(ana.karts[4].lap).toBe(2);
    run(1.5);
    expect(ana.karts[4].driver).toBe('local');
    expect(bia.karts[4].driver).toBe('remote');
    expect(Math.abs(bia.karts[4].s - ana.karts[4].s)).toBeLessThan(5);
  });

  it('starts with a new host elected before the first one said anything', () => {
    const { devices, attach, elect, run } = createRoom();
    Object.keys(devices).forEach(attach);
    elect('ana', 2);
    run(START_DELAY_MS / 1000 + 2);
    for (const { online } of Object.values(devices)) {
      expect(online.frozen).toBe(false);
      expect(online.untilGreen()).toBeLessThan(0);
      expect(online.untilGreen()).toBeCloseTo(devices.ana.online.untilGreen());
    }
  });

  it('bounds the wait for an online but unreachable guest and continues alone', () => {
    const { devices, start, run, offline, elect } = createRoom();
    start();
    offline.add('host');
    offline.add('bia');
    elect('ana', 2, ['host']);
    run(3.8);
    expect(devices.ana.online.frozen).toBe(true);
    run(0.4);
    expect(devices.ana.online.frozen).toBe(false);
    elect('ana', 2);
    run(5);
    expect(devices.ana.online.frozen).toBe(false);
    expect(devices.ana.karts[5].driver).toBe('bot');
  });

  it('rejects broken checkpoints, acknowledgements and mismatched headers', () => {
    const { devices, start, elect, now } = createRoom();
    start();
    const { ana, bia } = devices;
    elect('ana', 2);
    const snapshot = takeSnapshot(ana.world);
    const resume = (body) => bia.online.receive('ana', 'events', wrapRace(7, 2, 0, 'resume', body));
    const pack = () => packState(snapshot, new Uint8Array(ana.world.karts.length), now(), 0);
    resume(new Uint8Array());
    resume(pack().slice(0, 200));
    snapshot.karts[0].v = 1000;
    resume(pack());
    snapshot.race.state = 'menu';
    resume(pack());
    ana.online.receive('bia', 'events', wrapRace(7, 2, 0, 'ack', new Uint8Array(1)));
    bia.online.receive('ana', 'events', wrapRace(7, 2, 0, 'freeze', new Uint8Array(1)));
    expect(bia.online.frozen).toBe(true);
  });
});

describe('recovery boundaries', () => {
  it('elects during loading and leaves final screen ownership to later elections', () => {
    const { devices, elect, start, run } = createRoom();
    elect('ana', 2);
    start();
    run(2);
    const { host, ana, bia } = devices;
    expect(ana.online.untilGreen()).toBeLessThan(0);
    for (const [d, id] of [[host, 3], [ana, 4], [bia, 5]]) d.online.crossed(d.karts[id], 0);
    run(0.1);
    expect(host.online.ended).toBe(true);
    elect('bia', 3);
    bia.online.room({ epoch: 2, hostId: 'ana' });
    expect(bia.online.isHost).toBe(true);
    expect(bia.online.frozen).toBe(false);
    expect(bia.online.results).toEqual(host.online.results);
  });

  it('recovers a local crossing from the silence gap and ignores stale rounds', () => {
    const { devices, offline, start, run } = createRoom();
    start();
    const { host, ana, bia } = devices;
    offline.add('host');
    run(0.5);
    bia.online.crossed(bia.karts[5], 0);
    const time = bia.karts[5].time;
    run(2.5);
    offline.clear();
    run(2);
    expect(host.karts[5].time).toBe(time);
    ana.online.receive('host', 'events', wrapRace(7, 1, 0, 'freeze'));
    host.online.receive('bia', 'events', wrapRace(7, 1, 0, 'resumed'));
    ana.online.cancel();
    expect(ana.online.ended).toBe(false);
    expect(ana.online.frozen).toBe(false);
  });

  it('ignores corrupt data and stale backups without losing the most recent collision history', () => {
    const { devices, start, now, run, elect } = createRoom();
    start();
    const { host, ana } = devices;
    host.karts[1].collisions.set(host.karts[2], 4.25);
    run(1.1);
    const snapshot = takeSnapshot(host.world);
    const checkpoint = (at) => ana.online.receive('host', 'events',
      wrapRace(7, 1, 0, 'checkpoint', packState(snapshot, new Uint8Array(snapshot.karts.length), at, -1000)));
    checkpoint(now());
    snapshot.karts[1].collisions = [];
    checkpoint(now() - 500);
    checkpoint(now() - 2000);
    checkpoint(now() + 10000);
    ana.online.receive('host', 'events', new Uint8Array(1));
    elect('ana', 2);
    const motion = encodeClientMotion({ race: 7, time: now(),
      karts: [{ ...host.karts[3], control: 4, guided: false, burnout: false, driftLevel: 0, driftBoost: false, turbo: false }] });
    const forged = new Uint8Array(motion.length + 16);
    forged.set(motion, 16);
    const ack = () => ana.online.receive('host', 'events', wrapRace(7, 2, 0, 'ack', forged));
    new DataView(forged.buffer).setFloat64(0, Infinity, true);
    ack();
    new DataView(forged.buffer).setFloat64(0, 0, true);
    ack();
    run(1.5);
    expect(ana.karts[1].collisions.get(ana.karts[2])).toBeCloseTo(4.25);
    expect(ana.karts[3].finished).toBe(0);
  });
});

it('repeats resume after a lost answer without resetting a moving kart', () => {
  let answers = 0;
  const { devices, start, run, elect } = createRoom(undefined, 1000, {
    drop: (from, to, bytes) => from === 'bia' && to === 'ana' &&
      unwrapRace(bytes, 7, 2)?.kind === 'resumed' && ++answers === 1,
  });
  start();
  elect('ana', 2);
  run(1.2);
  const s = devices.bia.karts[5].s;
  run(2);
  expect(answers).toBe(2);
  expect(devices.bia.karts[5].s - s).toBeCloseTo(60);
});

it('reports the new epoch when neither direct nor relayed traffic reaches the successor', () => {
  const { devices, start, run, reports, elect, offline } = createRoom();
  start();
  offline.add('host');
  elect('ana', 2);
  offline.add('ana');
  run(6.2);
  expect(reports.filter(([name]) => name === 'bia')).toEqual([['bia', 2], ['bia', 2]]);
  elect('bia', 3);
  run(1.2);
  expect(devices.bia.online.frozen).toBe(false);
  expect(devices.bia.karts[4].driver).toBe('bot');
});

describe('impossible advances', () => {
  const LINE = 4500;
  function race(options) {
    const room = createRoom(undefined, 1000, { finishLine: LINE, ...options });
    room.start();
    room.run(1);
    return room;
  }

  it('sends a kart that jumped over others to the last place and lets its owner drive on from there', () => {
    const { devices, run, penalties } = race();
    const { host, ana, bia } = devices;
    host.karts[3].s += 100;
    ana.karts[4].s += 200;
    ana.karts[4].lap = 2;
    run(0.5);
    expect(penalties).toEqual(['ana']);
    for (const { karts } of [host, ana, bia]) {
      expect(karts.every((k) => k.id === 4 || k.s > karts[4].s)).toBe(true);
      expect(karts[4].lap).toBe(1);
    }
    expect(host.karts[4].protectedUntil).toBeGreaterThan(host.world.powers.time + 1);
    expect(ana.karts[4].driver).toBe('local');
    expect(host.karts[4].driver).toBe('remote');
    run(3);
    expect(penalties.length).toBe(1);
  });

  it('forgives a jump that passed nobody', () => {
    const { devices, run, penalties } = race();
    const { ana, host } = devices;
    ana.karts[4].s = Math.max(...ana.karts.map((k) => k.s)) + 1;
    run(1);
    expect(penalties).toEqual([]);
    ana.karts[4].s += 300;
    run(1);
    expect(penalties).toEqual([]);
    expect(host.karts[4].s).toBeGreaterThan(host.karts[3].s + 250);
  });

  it('accepts a late burst of positions and a lossy link', () => {
    const { devices, run, penalties } = race({ delay: true });
    run(3, ['ana']);
    run(6);
    expect(penalties).toEqual([]);
    expect(devices.host.karts[4].driver).toBe('remote');
  });

  it('refuses an invented finish, but not one that gains nothing', () => {
    const { devices, run, penalties, offline } = race();
    const { host, ana } = devices;
    const finish = (id, from) => host.online.receive(from, 'events', wrapRace(7, 1, 0, 'data',
      encodeEvent({ type: 'finish', race: 7, id, time: 0.9, control: 0 })));
    host.karts[3].s = 4000;
    finish(4, 'ana');
    expect(host.karts[4].finished).toBe(0);
    run(0.5);
    expect(penalties).toEqual(['ana']);
    offline.add('ana');
    host.karts[3].s = 30;
    finish(5, 'bia');
    expect(host.karts[5].time).toBe(0.9);
    finish(5, 'bia');
    expect(ana.karts[4].finished).toBe(0);
  });

  it('dates a finish no earlier than the last position before the line', () => {
    const { devices, run, penalties } = race({ finishLine: 100 });
    const { host, bia } = devices;
    run(3.5);
    const { s, time } = bia.karts[5];
    expect(s).toBeGreaterThan(100);
    expect(time).toBe(0);
    host.online.receive('bia', 'events', wrapRace(7, 1, 0, 'data', encodeEvent({ type: 'finish', race: 7, id: 5, time: 0.1, control: 0 })));
    expect(host.karts[5].time).toBeGreaterThan(2.5);
    expect(host.karts[5].time).toBeLessThan(4.5);
    expect(penalties).toEqual([]);
  });
});

it('recovers a ten-device race from a full backup after the host changes', () => {
  const names = ['host', ...Array.from({ length: 9 }, (_, i) => `guest-${i}`)];
  const grid = names.map((device, id) => ({ id, device, seat: 0, character: id }));
  const { devices, start, run, elect, offline, now } = createRoom(names, undefined, { grid, finishLine: 100 });
  start();
  run(1);
  const { world } = devices.host;
  const powers = world.powers;
  powers.traps.push({ n: 1, owner: 8, s: 99, d: 7, h: 0, airborne: 0, spawned: powers.time, dodges: { 9: true } });
  powers.boxes.at(-1).hiddenUntil = powers.time + 4;
  const snapshot = takeSnapshot(world);
  snapshot.powers.number = 1;
  const finishTime = 0.987654321;
  Object.assign(snapshot.karts[9], { finished: 1, time: finishTime });
  const controls = Uint8Array.from(grid, ({ id }) => id);
  const backup = packState(snapshot, controls, now(), -900);
  expect(unpackState(backup, now(), 6)).toBeNull();
  const restored = unpackState(backup, now(), 10);
  expect(restored.controls).toEqual(controls);
  expect(restored.snapshot.karts[9].time).toBe(finishTime);
  expect(restored.sample.items.traps[0].dodges).toEqual({ 9: true });
  expect(restored.sample.boxes).toHaveLength(24);
  for (const name of names.slice(1)) devices[name].online.receive('host', 'events', wrapRace(7, 1, 0, 'checkpoint', backup));
  offline.add('host');
  elect(names[1], 2);
  run(1.2, ['host']);
  for (const name of names.slice(1)) {
    expect(devices[name].online.frozen).toBe(false);
    expect(devices[name].world.karts).toHaveLength(10);
    expect(devices[name].world.powers.boxes.at(-1).hiddenUntil).toBeCloseTo(powers.boxes.at(-1).hiddenUntil);
  }
  expect(devices[names[1]].world.karts[9].time).toBe(finishTime);
});

describe('online cup continuity', () => {
  const cup = startCup({ id: 'stars', tracks: CUPS.stars }, GRID);
  const pointsAfter = (online) => scoreRace(cup, online.results.map(({ id }) => id)).next;

  it('retains the order received before a reloading device has the world', () => {
    const { devices, attach } = createRoom(undefined, 1000, { cup });
    const { online, calls } = devices.ana;
    const standings = GRID.map(({ id }) => ({ id, finished: id + 1, time: 10 + id }));
    online.receive('host', 'events', wrapRace(7, 1, 0, 'data', encodeEvent({ type: 'results', race: 7, standings })));
    expect(online.ended).toBe(false);
    attach('ana');
    expect(online.results).toEqual(standings);
    expect(calls.results).toBe(1);
  });

  it('hands a running cup over on a lossy link and preserves the departed hero through bot races and rejoin', () => {
    const { devices, start, offline, run, elect } = createRoom(undefined, 1000, { cup, delay: true });
    const { ana, bia } = devices;
    start();
    run(2);
    offline.add('host');
    run(4.2);
    elect('ana', 2);
    run(2.5);
    expect(ana.karts[3].driver).toBe('bot');
    ana.online.crossed(ana.karts[4], 0);
    bia.online.crossed(bia.karts[5], 0);
    run(32);
    const next = pointsAfter(ana.online);
    expect(next).toEqual(pointsAfter(bia.online));
    const people = GRID.slice(4).map((e) => ({ ...e, number: e.id - 2 }));
    const field = seatCup(next, people, 12);
    expect(field.grid[3].bot).toBe(true);
    const later = scoreRace(field.cup, [3, 5, 4, 0, 1, 2]).next;
    for (const device of ['host', 'replacement']) {
      const returned = seatCup(later, [...people, { ...GRID[3], device, number: 1 }], 12);
      expect(returned.cup.entrants[3]).toMatchObject({ device, points: next.entrants[3].points + 10 });
    }
  });
});
