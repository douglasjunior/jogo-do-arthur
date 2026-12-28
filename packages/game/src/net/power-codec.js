// Kart and box order are fixed by the grid and track. Only movable items need identities.
import { JUMPS, KART_FIELDS } from '../race/snapshot.js';
import { ITEMS, reader, writer, readFields, writeFields, validateKart } from './messages.js';
import { KART_COUNTS } from '../race/grid.js';
import { boxCount } from '../powers/box-layout.js';
import { DURATIONS } from '../powers/status.js';

export const KIND_POWERS = 19;
const HEADER = { time: 'clock', powersTime: 'clock' };
const PRIVATE = { number: 'short', lastMissileAgainstHuman: 'lastMissile' };
const STATUS = { seq: 'seq' };
for (const key of ['power', 'drawUntil', 'useDeadline', 'uses', 'goldenTurboUntil', 'protectedUntil', 'jump', 'tumbleStartHeight',
  'giantStartScale', 'squashedBy', 'rocketStartedAt', 'shieldStartedAt']) STATUS[key] = KART_FIELDS[key];
for (const key of Object.keys(DURATIONS)) STATUS[key] = 'powerTimestamp';
const BOX = { hiddenUntil: 'powerTimestamp' };
const LISTS = {
  missiles: { perKart: 16, timer: 'life', fields: { ...ITEMS.missiles, life: 'powerTimestamp' } },
  boomerangs: { perKart: 16, fields: ITEMS.boomerangs },
  webs: { max: 12, timer: 'airborne', fields: { ...ITEMS.webs, airborne: 'powerTimestamp' } },
  traps: { max: 8, timer: 'airborne', fields: { ...ITEMS.traps, airborne: 'powerTimestamp' } },
};

export function encodePowers({ race, time, powers, karts, sequences }) {
  const io = writer(), base = { powers: powers.time };
  io.byte(KIND_POWERS);
  io.short(race);
  io.byte(karts.length);
  writeFields(io, HEADER, { time, powersTime: powers.time }, base);
  writeFields(io, PRIVATE, powers, base);
  for (const k of karts) {
    const data = { ...k, seq: sequences[k.id], jump: k.jump ? JUMPS.indexOf(k.jump) : 0 };
    for (const key of Object.keys(DURATIONS)) {
      const remaining = key === 'tumble' && k.tumble ? k.tumble * k.jump.duration : k[key];
      data[key] = remaining ? powers.time + remaining : 0;
    }
    writeFields(io, STATUS, data, base);
  }
  for (const box of powers.boxes) writeFields(io, BOX, box, base);
  for (const [name, { fields, timer }] of Object.entries(LISTS)) {
    io.byte(powers[name].length);
    for (const item of powers[name]) {
      const data = timer && item[timer] ? { ...item, [timer]: powers.time + item[timer] } : item;
      writeFields(io, fields, data, base);
    }
  }
  return io.result();
}

function check(ok) {
  if (!ok) throw new RangeError('Invalid power state.');
}

function readStatus(io, base) {
  const k = readFields(io, STATUS, base);
  return checkStatus(k, base);
}

function checkStatus(k, base) {
  validateKart(k);
  k.jump = JUMPS[k.jump];
  for (const [key, duration] of Object.entries(DURATIONS)) {
    const maximum = key === 'tumble' ? k.jump?.duration : duration;
    check(k[key] === 0 || (k[key] >= base.powers && k[key] <= base.powers + maximum + 1e-5));
  }
  check(k.drawUntil >= 0 && k.drawUntil <= base.powers + 0.801);
  check(k.goldenTurboUntil >= 0 && k.goldenTurboUntil <= base.powers + 7.001);
  check(k.protectedUntil >= 0 && k.protectedUntil <= base.powers + 3.801);
  check(k.power === 'turbo3' ? k.uses > 0 : k.uses === 0);
  check(!k.power || !k.drawUntil);
  check(k.tumbleStartHeight === undefined || (k.tumbleStartHeight >= 0 && k.tumbleStartHeight <= 100));
  check(k.giantStartScale === undefined || (k.giantStartScale >= 0 && k.giantStartScale <= 1));
  for (const start of [k.rocketStartedAt, k.shieldStartedAt]) check(start === undefined || (start >= 0 && start <= base.powers));
  return k;
}

function readItem(io, base, name, seen) {
  const { fields, timer } = LISTS[name];
  const item = readFields(io, fields, base);
  if (timer && item[timer]) item[timer] -= base.powers;
  return checkItem(item, base, name, seen);
}

function checkItem(item, base, name, seen) {
  check(item.n > 0 && !seen.has(item.n));
  seen.add(item.n);
  check(Math.abs(item.s) <= 105_000 && Math.abs(item.d) <= 200);
  if (name === 'missiles') check(item.life > 0 && item.life <= 10.00001 && item.target !== item.owner);
  else {
    check(item.spawned >= 0 && item.spawned <= base.powers + 0.901);
    if (name === 'boomerangs') check(Math.abs(item.a) <= 200 && item.spawned <= base.powers);
    else {
      check(item.h >= 0 && item.h <= 4 && item.airborne >= 0 && item.airborne <= 0.901);
      check(item.airborne ? Math.abs(item.spawned - base.powers - item.airborne) < 0.001 : item.h === 0);
      check(item.vs === undefined && item.vd === undefined ? !item.airborne : Math.hypot(item.vs, item.vd) <= 184);
    }
  }
  return item;
}

// A full backup uses remaining durations. Convert it to the same validated deadlines
// the follower uses for real-time samples so it can advance either one to the stop.
export function backupPowers({ powers, karts }, time) {
  const base = { powers: powers.time }, seen = new Set(), items = {};
  try {
    check(powers.number < 65535 && powers.lastMissileAgainstHuman <= powers.time);
    const statuses = karts.map((kart) => {
      const k = { ...kart };
      for (const key of Object.keys(DURATIONS)) {
        if (k[key]) k[key] = powers.time + k[key] * (key === 'tumble' ? JUMPS[k.jump].duration : 1);
      }
      return checkStatus(k, base);
    });
    const boxes = powers.boxes.map(({ s, d, hiddenUntil }) => {
      check(Math.abs(s) < 105000 && Math.abs(d) <= 200 && hiddenUntil >= 0 && hiddenUntil <= powers.time + 5.001);
      return hiddenUntil;
    });
    for (const [name, { max, perKart }] of Object.entries(LISTS)) {
      check(powers[name].length <= (max ?? perKart * karts.length));
      items[name] = powers[name].map((item) => checkItem(item, base, name, seen));
    }
    return { time, powersTime: powers.time, karts: statuses, boxes, items,
      number: powers.number, lastMissileAgainstHuman: powers.lastMissileAgainstHuman };
  } catch {
    return null;
  }
}

export function decodePowers(bytes, expectedSize) {
  if (!(bytes instanceof Uint8Array) || bytes[0] !== KIND_POWERS) return null;
  const io = reader(bytes), base = {};
  try {
    io.byte();
    const race = io.short(), size = io.byte();
    check(KART_COUNTS.includes(size) && (expectedSize === undefined || expectedSize === size));
    base.size = size;
    const { time, powersTime } = readFields(io, HEADER, base);
    check(race && time >= 0 && time <= Number.MAX_SAFE_INTEGER && powersTime >= 0 && powersTime <= 36_000);
    base.powers = powersTime;
    const { number, lastMissileAgainstHuman } = readFields(io, PRIVATE, base);
    check(lastMissileAgainstHuman <= powersTime);
    const karts = Array.from({ length: size }, () => readStatus(io, base));
    const boxes = Array.from({ length: boxCount(size) }, () => {
      const { hiddenUntil } = readFields(io, BOX, base);
      check(hiddenUntil >= 0 && hiddenUntil <= powersTime + 5.001);
      return hiddenUntil;
    });
    const items = {}, seen = new Set();
    for (const [name, { max, perKart }] of Object.entries(LISTS)) {
      const length = io.byte();
      check(length <= (max ?? perKart * size));
      items[name] = Array.from({ length }, () => readItem(io, base, name, seen));
    }
    return io.finishedReading() ? { race, time, powersTime, karts, boxes, items, number: Math.max(number, ...seen), lastMissileAgainstHuman } : null;
  } catch {
    return null;
  }
}
