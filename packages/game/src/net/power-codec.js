// Kart and box order are fixed by the grid and track. Only movable items need identities.
import { JUMPS, KART_FIELDS } from '../race/snapshot.js';
import { ITEMS, reader, writer, readFields, writeFields, validateKart } from './messages.js';
import { DURATIONS } from '../powers/status.js';

export const KIND_POWERS = 19;
const HEADER = { time: 'clock', powersTime: 'clock' };
const STATUS = { seq: 'seq' };
for (const key of ['power', 'drawUntil', 'uses', 'goldenTurboUntil', 'protectedUntil', 'jump', 'tumbleStartHeight',
  'giantStartScale', 'squashedBy', 'rocketStartedAt', 'shieldStartedAt']) STATUS[key] = KART_FIELDS[key];
for (const key of Object.keys(DURATIONS)) STATUS[key] = 'powerTimestamp';
const BOX = { hiddenUntil: 'powerTimestamp' };
const LISTS = {
  missiles: { max: 96, timer: 'life', fields: { ...ITEMS.missiles, life: 'powerTimestamp' } },
  boomerangs: { max: 96, fields: ITEMS.boomerangs },
  webs: { max: 12, timer: 'airborne', fields: { ...ITEMS.webs, airborne: 'powerTimestamp' } },
  traps: { max: 8, timer: 'airborne', fields: { ...ITEMS.traps, airborne: 'powerTimestamp' } },
};

export function encodePowers({ race, time, powers, karts, sequences }) {
  const io = writer(), base = { powers: powers.time };
  io.byte(KIND_POWERS);
  io.short(race);
  writeFields(io, HEADER, { time, powersTime: powers.time }, base);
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

export function decodePowers(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes[0] !== KIND_POWERS) return null;
  const io = reader(bytes), base = { references: new Set() };
  try {
    io.byte();
    const race = io.short(), { time, powersTime } = readFields(io, HEADER, base);
    check(race && time >= 0 && time <= Number.MAX_SAFE_INTEGER && powersTime >= 0 && powersTime <= 36_000);
    base.powers = powersTime;
    const karts = Array.from({ length: 6 }, () => readStatus(io, base));
    const boxes = Array.from({ length: 24 }, () => {
      const { hiddenUntil } = readFields(io, BOX, base);
      check(hiddenUntil >= 0 && hiddenUntil <= powersTime + 5.001);
      return hiddenUntil;
    });
    const items = {}, seen = new Set();
    for (const [name, { max }] of Object.entries(LISTS)) {
      const length = io.byte();
      check(length <= max);
      items[name] = Array.from({ length }, () => readItem(io, base, name, seen));
    }
    return io.finishedReading() ? { race, time, powersTime, karts, boxes, items } : null;
  } catch {
    return null;
  }
}
