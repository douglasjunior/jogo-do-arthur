import { beforeAll, describe, expect, it } from '@rstest/core';
import { createOnlineRace, START_DELAY_MS } from '../src/net/online-race.js';
import { KIND_POWERS, decodePowers, encodePowers } from '../src/net/power-codec.js';
import { decodeEvent, encodeEvent } from '../src/net/race-events.js';
import { readState, writeState } from '../src/net/messages.js';
import { applySnapshot, takeSnapshot } from '../src/race/snapshot.js';
import { decodeMotion } from '../src/net/motion-codec.js';
import { BIG_JUMP, recoveryScale } from '../src/powers/transformations.js';
import { TYPES, powerWeight } from '../src/powers/types.js';

import { wrapRace, unwrapRace } from '../src/net/race-packet.js';
import { raceWorld, initialPowers, loadPowerRules } from './power-fixture.js';

let createPowers;
beforeAll(async () => { createPowers = await loadPowerRules(); });

function room(size = 6) {
  const grid = Array.from({ length: size }, (_, id) => id < 2 ? { id, device: ['host', 'guest'][id] } : { id, bot: true });
  let now = 100;
  const advance = (seconds) => { now += 1000 * seconds; };
  function device(me) {
    const events = [], sent = [];
    const karts = grid.map(({ id, device, bot }) => ({
      id, local: me === device, driver: me === device ? 'local' : bot && me === 'host' ? 'bot' : 'remote',
      s: -10 * id, d: 0, h: 0, a: 0, v: 10, lap: 1, steering: 0, turbo: 0, finished: 0, knockback: 0,
      aim: 0, skill: 1, place: id + 1, ...initialPowers(),
    }));
    const powers = createPowers(() => karts, () => true, (k, seconds) => { k.turbo = seconds; return true; }, (e) => events.push(e));
    powers.prepareReset();
    const online = createOnlineRace({ number: 7, epoch: 1, me, host: 'host', grid, now: () => now, localNow: () => now,
      track: { curvatureAt: () => 0, finishLine: 4500, topSpeed: () => 40 },
      send: (to, channel, bytes) => sent.push({ channel, bytes: unwrapRace(bytes, 7, 1).body, wire: bytes }), onCancelled() {}, onResults() {} });
    const receive = (from, channel, bytes) => online.receive(from, channel, wrapRace(7, 1, 0, 'data', bytes));
    online.attach(raceWorld(karts, powers));
    function deliver(other) {
      for (const { channel, wire } of sent.splice(0)) other.online.receive(me, channel, wire);
    }
    const step = (dt) => { powers.beforeMove(dt); powers.step(dt, true); online.powerInput(); };
    return { receive, online, powers, karts, kart: karts[1], sent, events, deliver, step };
  }
  const host = device('host'), guest = device('guest');
  guest.deliver(host);
  host.online.update();
  host.deliver(guest);
  for (let i = 0; i < 4; i++) { advance(START_DELAY_MS / 4000 + 0.0025); host.online.update(); }
  function share(dt = 0.1) {
    advance(dt);
    host.online.share(dt);
    host.deliver(guest);
  }
  function packet() {
    return { race: 7, time: now, karts: host.karts, powers: host.powers, sequences: new Uint8Array(size) };
  }
  return { host, guest, advance, share, packet };
}

describe('power packets', () => {
  it('sends only the box deadlines and converts remaining time and jump fractions to deadlines', () => {
    const { host, packet } = room();
    host.powers.step(12, false);
    host.powers.boxes[3].hiddenUntil = 17;
    Object.assign(host.kart, { tumble: 0.5, jump: BIG_JUMP, tumbleStartHeight: 1, shield: 5, shieldStartedAt: 7 });
    const data = packet();
    data.sequences[1] = 255;
    const bytes = encodePowers(data);
    expect(bytes[0]).toBe(19);
    expect(bytes.length).toBeLessThan(750);
    const decoded = decodePowers(bytes);
    expect(decoded.boxes[3]).toBe(17);
    expect(decoded.karts[1].seq).toBe(255);
    expect(decoded.karts[1].tumble).toBeCloseTo(12.675);
    expect(decoded.karts[1].jump).toBe(BIG_JUMP);
    expect(decoded.karts[1].shield).toBe(17);
  });

  it('rejects bad frames, inconsistent timers, impossible items and duplicate numbers', () => {
    const { host, packet } = room();
    const bytes = encodePowers(packet());
    for (const bad of [null, new Uint8Array([19]), bytes.slice(1), bytes.slice(0, -1), new Uint8Array([...bytes, 0])])
      expect(decodePowers(bad)).toBeNull();
    const invalid = () => expect(decodePowers(encodePowers(packet()))).toBeNull();
    for (const patch of [{ power: 'boomerang3' }, { orbit: 'missile', orbitCount: 2, orbitStartedAt: 1 },
      { orbit: 'boomerang', orbitCount: 2, orbitStartedAt: -1 }, { orbitStartedAt: 0 },
      { orbit: 'missile' }, { orbitCount: 1, orbitStartedAt: 0 }, { orbit: 'missile', orbitCount: 1 },
      { orbit: 'web', orbitCount: 2, orbitStartedAt: 0 }, { orbit: 'missile', orbitCount: 4, orbitStartedAt: 0 },
      { power: 'missile', uses: 1 }, { shield: 1 }, { squashed: 1 }, { tumble: 1, jump: BIG_JUMP }, { giant: 12 },
      { protectedUntil: Infinity }, { power: 'turbo3' }, { rocket: 3, rocketStartedAt: 5 }]) {
      const saved = { ...host.kart };
      Object.assign(host.kart, patch);
      invalid();
      Object.assign(host.kart, saved);
      delete host.kart.orbitStartedAt;
    }
    const m = { n: 1, owner: 2, target: -1, heading: 1, s: 2, d: 1, life: 10 };
    host.powers.missiles.push(m, m);
    invalid();
    host.powers.missiles.pop();
    m.heading = 0;
    invalid();
    m.heading = 1;
    m.life = -1;
    invalid();
    host.powers.missiles.pop();
    host.powers.webs.push({ n: 2, owner: 4, s: 3, d: 2, h: 1, airborne: 0.4, spawned: 0.4, dodges: {} });
    invalid();
  });

  it('predicts in place, drops old samples and never revives a burst projectile', () => {
    const { host, guest, packet, advance } = room();
    host.powers.missiles.push({ n: 1, owner: 1, target: -1, heading: 1, s: 100, d: 0, life: 10 });
    const receive = (bytes) => guest.receive('host', 'state', bytes);
    const first = encodePowers(packet());
    advance(0.2);
    receive(first);
    const m = guest.powers.missiles[0];
    expect(m.s).toBeCloseTo(114);
    advance(0.2);
    guest.online.lag = 0.1;
    guest.step(0.1);
    expect(m.s).toBeCloseTo(121);
    receive(first);
    expect(m.s).toBeCloseTo(121);
    guest.online.lag = 0;
    host.powers.step(0.4, false);
    host.powers.missiles[0].s = 134;
    receive(encodePowers(packet()));
    receive(first);
    expect(guest.powers.missiles[0]).toBe(m);
    expect(m.s).toBeCloseTo(134);
    advance(0.1);
    const stale = encodePowers(packet());
    guest.receive('host', 'events', encodeEvent({ type: 'power', race: 7,
      event: { kind: 'burst', n: 1, owner: 1, who: -1, s: 140, d: 0, h: 1, withPower: 'missile' } }));
    receive(stale);
    expect(guest.powers.missiles).toEqual([]);
    expect(guest.events.map((e) => e.kind)).toEqual(['burst']);
  });

  it('applies each hit once and recovers smoothly even without another sample', () => {
    const { host, guest, share, advance } = room();
    Object.assign(host.kart, { squashed: 1, squashedBy: 0 });
    Object.assign(guest.kart, { turbo: 1, v: 40 });
    share();
    expect(guest.kart.v).toBe(10);
    expect(guest.kart.turbo).toBe(0);
    guest.kart.v = 12;
    host.step(0.1);
    share();
    expect(guest.kart.v).toBe(12);
    advance(0.9);
    guest.step(0.1);
    expect(recoveryScale(guest.kart)).toBeCloseTo(0);
    advance(0.2);
    guest.step(0.1);
    expect(recoveryScale(guest.kart)).toBeCloseTo(0.5);
    host.step(1.2);
    Object.assign(host.kart, { tumble: 1, jump: BIG_JUMP, tumbleStartHeight: 0 });
    Object.assign(guest.kart, { turbo: 1, v: 40, dizzy: 1 });
    share();
    expect([guest.kart.v, guest.kart.turbo, guest.kart.dizzy]).toEqual([0, 0, 0]);
    guest.kart.v = 2;
    host.online.moveRemote(host.kart, 0.675);
    host.step(0.675);
    share(0.675);
    expect(guest.kart.v).toBe(2);
    expect(guest.kart.h).toBeCloseTo(4);
    expect(host.kart.h).toBeCloseTo(4);
    advance(1);
    guest.step(0.1);
    expect(guest.kart.tumble).toBe(0);
    expect(guest.kart.h).toBe(0);
  });
});

describe('guest inputs', () => {
  it('runs all thirteen powers on the host and predicts only boosts before the echo', () => {
    for (const kind of TYPES) {
      const { host, guest, share, advance } = room();
      host.powers.grant(host.kart, kind);
      share();
      expect(guest.kart.power).toBe(kind);
      guest.kart.powerPressed = true;
      guest.step(0.01);
      guest.step(0.01);
      expect(guest.sent.length).toBe(1);
      const boost = ['turbo', 'turbo3', 'goldenTurbo'].includes(kind);
      expect(guest.kart.turbo > 0).toBe(boost);
      expect(guest.events.length).toBe(boost ? 1 : 0);
      guest.deliver(host);
      expect(guest.kart.power).toBe(kind);
      share(0.01);
      expect(guest.kart.power).toBe(host.kart.power);
      expect(guest.kart.uses).toBe(host.kart.uses);
      expect(guest.kart.orbitStartedAt).toBe(host.kart.orbitStartedAt);
      expect(guest.events).toEqual(host.events);
      if (kind === 'rocket') {
        guest.online.share(0.1);
        expect(decodeMotion(guest.sent[0].bytes).karts[0].guided).toBe(true);
      }
      if (kind === 'turbo3') {
        guest.step(0.01);
        expect(decodeEvent(guest.sent[0].bytes).seq).toBe(2);
      }
      if (kind === 'boomerang' || kind === 'web' || kind === 'trap') {
        const item = guest.powers[kind + 's'][0];
        expect(item.owner).toBe(1);
        const s = item.s;
        advance(0.1);
        guest.step(0.1);
        if (kind === 'boomerang') expect(item.s).toBeGreaterThan(s);
      }
    }
  });

  it('keeps the held power until timeout, ignores other owners, old control numbers and duplicate uses', () => {
    const { host, guest, advance, share } = room();
    host.powers.grant(host.kart, 'turbo3');
    share();
    guest.kart.powerPressed = true;
    guest.step(0.01);
    const { bytes } = guest.sent.shift();
    host.receive('other', 'events', bytes);
    host.receive('guest', 'events', encodeEvent({ ...decodeEvent(bytes), control: 1 }));
    expect(host.kart.uses).toBe(3);
    host.powers.grant(host.kart, 'shield');
    share();
    expect(guest.kart.power).toBe('turbo3');
    guest.kart.powerPressed = false;
    advance(2);
    guest.step(0.01);
    expect(guest.kart.power).toBe('shield');
    host.powers.grant(host.kart, 'turbo3');
    host.receive('guest', 'events', bytes);
    host.receive('guest', 'events', bytes);
    expect(host.kart.uses).toBe(2);
  });

  it('accepts nearby picks only once and refuses a distant, unavailable or unauthorized box', () => {
    const { host, guest, share, advance } = room();
    share();
    const box = guest.powers.boxes[0];
    Object.assign(guest.kart, { s: box.s, d: box.d });
    guest.step(0.01);
    expect(guest.powers.isBoxAvailable(box)).toBe(false);
    expect(guest.events.map((e) => e.kind)).toEqual(['picked']);
    const { bytes } = guest.sent.shift();
    host.receive('guest', 'events', bytes);
    expect(host.kart.drawUntil).toBe(0);
    Object.assign(host.kart, { s: box.s + 10, d: box.d });
    host.receive('other', 'events', bytes);
    host.receive('guest', 'events', encodeEvent({ ...decodeEvent(bytes), control: 2 }));
    expect(host.kart.drawUntil).toBe(0);
    host.receive('guest', 'events', bytes);
    host.receive('guest', 'events', bytes);
    expect(host.events.length).toBe(1);
    share(0.01);
    expect(guest.events.length).toBe(1);
    expect(guest.kart.drawUntil).toBeGreaterThan(0);
    expect(box.hiddenUntil).toBeCloseTo(5);
    const second = guest.powers.boxes[6];
    guest.kart.s = second.s;
    guest.step(0.01);
    expect(guest.powers.isBoxAvailable(second)).toBe(false);
    advance(1.1);
    guest.step(0.01);
    expect(guest.powers.isBoxAvailable(second)).toBe(true);
  });

  it('does not run rules on a guest, including during pause, and resets for offline play', () => {
    const { host, guest, share } = room();
    Object.assign(host.kart, { s: host.powers.boxes[0].s, d: host.powers.boxes[0].d });
    host.step(0.1);
    expect(host.kart.drawUntil).toBe(0);
    host.powers.grant(host.kart, 'missile');
    share();
    guest.online.pause(true);
    guest.kart.powerPressed = true;
    guest.kart.useDeadline = 0;
    guest.step(0.1);
    expect(guest.sent).toEqual([]);
    expect(guest.powers.grant(guest.kart, 'giant')).toBe(false);
    expect(guest.powers.use(guest.kart)).toBe(false);
    guest.karts[0].giant = 5;
    guest.powers.squash(guest.karts[0], guest.kart);
    guest.karts[0].rocket = 4;
    guest.powers.runOver(guest.karts[0], guest.kart);
    expect(guest.kart.squashed + guest.kart.tumble).toBe(0);
    guest.powers.reset();
    expect(guest.powers.grant(guest.kart, 'shield')).toBe(true);
    expect(guest.powers.use(guest.kart)).toBe(true);
  });

  it('shares immediately after events, rejects foreign and late messages and stops after cancellation', () => {
    const { host, guest, packet } = room();
    host.online.share(0.01);
    expect(host.sent.some(({ bytes }) => bytes[0] === KIND_POWERS)).toBe(false);
    host.powers.grant(host.karts[0], 'shield');
    host.powers.use(host.karts[0]);
    host.online.share(0.01);
    const bytes = host.sent.find((entry) => entry.bytes[0] === KIND_POWERS).bytes;
    guest.receive('host', 'unknown', bytes);
    guest.receive('other', 'state', bytes);
    guest.receive('host', 'state', encodePowers({ ...packet(), race: 6 }));
    guest.receive('host', 'state', encodePowers({ ...packet(), time: 99999 }));
    expect(guest.karts[0].shield).toBe(0);
    guest.receive('host', 'events', encodeEvent({ type: 'cancel', race: 7 }));
    host.deliver(guest);
    expect(guest.events).toEqual([]);
    expect(guest.karts[0].shield).toBe(0);
    host.online.cancel();
    host.sent.length = 0;
    host.powers.grant(host.karts[0], 'turbo');
    host.powers.use(host.karts[0]);
    expect(host.sent).toEqual([]);
  });
});

it('wraps use numbers from 255 to 1 without replaying the previous use', () => {
  const { host, guest, share } = room();
  host.powers.grant(host.kart, 'goldenTurbo');
  share();
  guest.kart.powerPressed = true;
  for (let i = 1; i <= 256; i++) {
    guest.step(0.01);
    expect(decodeEvent(guest.sent[0].bytes).seq).toBe(i === 256 ? 1 : i);
    guest.deliver(host);
    host.step(0.01);
    share(0.01);
  }
  expect(host.events.length).toBe(256);
  expect(guest.events.length).toBe(256);
});

it('lands a thrown web silently on a follower, even if the sample crosses its landing time', () => {
  const { host, guest, advance, packet } = room();
  host.powers.grant(host.kart, 'web');
  host.powers.use(host.kart, 1);
  const bytes = encodePowers(packet());
  for (let i = 0; i < 60; i++) host.powers.step(1 / 60, true);
  const [landed] = host.powers.webs;
  advance(1);
  guest.receive('host', 'state', bytes);
  expect(guest.powers.webs[0].s).toBeCloseTo(landed.s);
  expect(guest.powers.webs[0].d).toBeCloseTo(landed.d);
  expect(guest.powers.webs[0].h).toBe(0);
  expect(guest.events).toEqual([]);
});

it('drops late effects and inputs after results and never restarts an expired jump', () => {
  const { host, guest, packet, advance } = room();
  Object.assign(host.kart, { tumble: 0.5, jump: BIG_JUMP, tumbleStartHeight: 0 });
  const first = encodePowers(packet());
  advance(0.2);
  host.online.moveRemote(host.kart, 0.2);
  host.step(0.2);
  const second = encodePowers(packet());
  guest.receive('host', 'state', first);
  advance(0.6);
  guest.step(0.1);
  guest.receive('host', 'state', second);
  expect(guest.kart.tumble).toBe(0);
  host.kart.tumble = 0;
  host.powers.grant(host.kart, 'rocket');
  const results = host.karts.map(({ id }) => ({ id, finished: 0, time: 10 + id }));
  guest.online.followResults(results);
  host.online.followResults(results);
  host.receive('guest', 'events', encodeEvent({ type: 'use', orbit: false, id: 1, race: 7, control: 0, seq: 1, aim: 0 }));
  guest.receive('host', 'events', encodeEvent({ type: 'power', race: 7, event: { kind: 'lost', who: 1 } }));
  expect(guest.events).toEqual([]);
  expect(host.kart.power).toBe('rocket');
});

it('allows another contact after a confirmed box respawns under a stationary kart', () => {
  const { host, guest, share, advance } = room();
  const { s, d } = host.powers.boxes[0];
  for (const kart of [host.kart, guest.kart]) Object.assign(kart, { s, d });
  share();
  guest.step(0.01);
  guest.deliver(host);
  host.step(0.1);
  share();
  guest.step(0.01);
  expect(guest.sent).toEqual([]);
  advance(5);
  guest.step(0.01);
  expect(decodeEvent(guest.sent[0].bytes).type).toBe('pick');
});

it('lets only the host bot spend a silent player’s power and reports the effect to that player', () => {
  const { host, guest, share, advance } = room();
  host.powers.grant(host.kart, 'turbo');
  host.kart.useDeadline = 0;
  host.step(0.01);
  expect(host.kart.power).toBe('turbo');
  advance(1.1);
  host.online.update();
  expect(host.kart.driver).toBe('bot');
  host.step(0.01);
  share();
  expect(host.kart.power).toBe('');
  expect(guest.events).toEqual([{ kind: 'activated', withPower: 'turbo', who: 1 }]);
});

it('keeps remote jump height independent of motion samples on both devices', () => {
  const { host, guest, share } = room();
  for (const k of host.karts.slice(0, 2)) Object.assign(k, { tumble: 0.5, jump: BIG_JUMP, tumbleStartHeight: 0 });
  share();
  guest.online.moveRemote(guest.karts[0], 0.1);
  expect(guest.karts[0].h).toBeCloseTo(4);
  guest.online.share(0.1);
  expect(decodeMotion(guest.sent[0].bytes).karts[0].h).toBe(0);
  guest.deliver(host);
  host.online.moveRemote(host.kart, 0.1);
  expect(host.kart.h).toBeGreaterThan(3);
});

it('expires old items without deciding a collision or playing a burst', () => {
  const { host, guest, advance, packet } = room();
  for (const kind of ['missile', 'boomerang', 'trap', 'web']) {
    host.powers.grant(host.kart, kind);
    host.powers.use(host.kart, 1);
  }
  const bytes = encodePowers(packet());
  advance(32);
  guest.receive('host', 'state', bytes);
  for (const list of ['missiles', 'boomerangs', 'traps', 'webs']) expect(guest.powers[list]).toEqual([]);
  expect(guest.events).toEqual([]);
});

it.each([6, 10])('keeps the same bonus boxes and validates power packets for %i karts', (size) => {
  const { host, guest, packet } = room(size);
  const boxes = host.powers.boxes;
  expect(boxes).toEqual(guest.powers.boxes);
  expect(boxes).toHaveLength(24);
  const bytes = encodePowers(packet());
  expect(decodePowers(bytes, size).karts).toHaveLength(size);
  expect(decodePowers(bytes, size === 6 ? 10 : 6)).toBeNull();
});

it('preserves the six places’ weights and interpolates from first to last with ten karts', () => {
  const weights = {
    missile: [10, 24, 20, 14, 8, 4],
    missile3: [0, 0, 4, 9, 9, 5],
    boomerang: [22, 20, 16, 10, 6, 3],
    boomerang3: [0, 5, 10, 9, 5, 2],
    web: [30, 20, 16, 10, 6, 3],
    trap: [28, 18, 13, 8, 4, 2],
    turbo: [8, 18, 22, 20, 14, 8],
    turbo3: [0, 3, 8, 14, 18, 18],
    goldenTurbo: [0, 0, 2, 6, 10, 14],
    giant: [0, 3, 7, 10, 9, 6],
    comet: [0, 0, 1, 5, 12, 18],
    rocket: [0, 0, 0, 4, 14, 28],
    shield: [28, 22, 14, 8, 4, 2],
  };
  expect(Object.keys(weights)).toEqual(TYPES);
  for (const [kind, odds] of Object.entries(weights)) {
    expect(odds.map((_, i) => powerWeight(kind, i + 1, 6))).toEqual(odds);
    expect(powerWeight(kind, 1, 10)).toBe(odds[0]);
    expect(powerWeight(kind, 10, 10)).toBe(odds.at(-1));
    expect(powerWeight(kind, 5, 10)).toBeCloseTo(odds[2] + (odds[3] - odds[2]) * 2 / 9);
  }
});

it.each(['missile3', 'boomerang3'])('copies the %s launch timestamp in packets and full backups', (kind) => {
  const { host, guest, packet } = room();
  host.powers.step(2.25, false);
  host.powers.grant(host.kart, kind);
  host.powers.use(host.kart);
  host.powers.use(host.kart, -1);
  host.powers.step(1, false);
  host.powers.grant(host.kart, 'turbo3');
  const state = takeSnapshot(raceWorld(host.karts, host.powers));
  const inventory = { power: 'turbo3', uses: 3, orbit: kind.slice(0, -1), orbitCount: 2, orbitStartedAt: 2.25 };
  expect(decodePowers(encodePowers(packet())).karts[1]).toMatchObject(inventory);
  applySnapshot(readState(writeState(state), 6), raceWorld(guest.karts, guest.powers));
  expect(guest.kart).toMatchObject(inventory);
  state.karts[1].orbitCount = 0;
  expect(readState(writeState(state), 6)).toBeNull();
});

it('echoes an orbit deployment, reverse launch and loss to the guest', () => {
  const { host, guest, share } = room();
  host.powers.step(2.25, false);
  host.powers.grant(host.kart, 'missile3');
  share();
  Object.assign(guest.kart, { powerPressed: true, aim: -1 });
  guest.step(0.01);
  expect(guest.kart.orbitStartedAt).toBeUndefined();
  guest.deliver(host);
  share();
  expect(guest.kart.orbitStartedAt).toBeCloseTo(2.25);
  expect(guest.kart.orbitCount).toBe(3);
  guest.step(0.01);
  guest.deliver(host);
  share();
  expect(guest.kart.orbitCount).toBe(2);
  expect(guest.powers.missiles[0].heading).toBe(-1);
  host.karts[0].comet = 5;
  host.powers.runOver(host.karts[0], host.kart);
  share();
  expect(guest.kart).toMatchObject({ power: '', uses: 0, tumble: 1 });
  expect(guest.kart.orbitStartedAt).toBeUndefined();
  expect(guest.events).toEqual(host.events);
});

it('acknowledges a spent orbit without consuming the held turbo', () => {
  const { host, guest, share } = room();
  Object.assign(host.kart, { orbit: 'missile', orbitCount: 1, orbitStartedAt: 0 });
  host.powers.grant(host.kart, 'turbo');
  share();
  guest.kart.powerPressed = true;
  guest.step(0.01);
  Object.assign(host.kart, { orbit: '', orbitCount: 0, orbitStartedAt: undefined });
  guest.deliver(host);
  share(0.01);
  expect(host.kart).toMatchObject({ power: 'turbo', turbo: 0 });
  expect(guest.kart).toMatchObject({ orbitCount: 0, power: 'turbo' });
  guest.step(0.01);
  expect(guest.kart.turbo).toBeGreaterThan(0);
});

it('launches during a guest draw and waits for the orbit before predicting a turbo', () => {
  const { host, guest, share, packet, advance } = room();
  host.powers.grant(host.kart, 'boomerang3');
  host.powers.use(host.kart);
  host.kart.drawUntil = 0.8;
  share();
  expect(guest.kart.drawUntil).toBeCloseTo(0.8);
  guest.kart.powerPressed = true;
  guest.step(0.01);
  guest.deliver(host);
  share();
  expect(guest.kart.orbitCount).toBe(2);
  host.powers.grant(host.kart, 'turbo');
  share();
  advance(0.01);
  const late = encodePowers(packet());
  guest.step(0.01);
  expect(guest.kart.turbo).toBe(0);
  const pending = packet();
  pending.karts = host.karts.map((k) => k === host.kart ? { ...k, orbitCount: 1, power: '' } : k);
  guest.receive('host', 'state', encodePowers(pending));
  expect(guest.kart).toMatchObject({ orbitCount: 2, power: 'turbo' });
  guest.deliver(host);
  share();
  expect(guest.kart.orbitCount).toBe(1);
  guest.receive('host', 'state', late);
  expect(guest.kart.orbitCount).toBe(1);
  guest.step(0.01);
  guest.deliver(host);
  share();
  expect(guest.kart).toMatchObject({ orbit: '', orbitCount: 0, power: 'turbo', turbo: 0 });
  guest.step(0.01);
  expect(guest.kart.turbo).toBeGreaterThan(0);
});
