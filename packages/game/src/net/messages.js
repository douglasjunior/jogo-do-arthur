import { RACE_FIELDS, KART_FIELDS } from '../race/snapshot.js';
import { KART_COUNTS } from '../race/grid.js';
import { TYPES, isOrbitPower } from '../powers/types.js';

const SNAPSHOT = 3; // The first byte, different from the session's ping and pong and from the kinds in motion-codec.js.
const STATES = ['menu', 'countdown', 'racing', 'paused', 'finished', 'podium'];
const POWERS = ['', ...TYPES];
const BARRIER = {
  n: 'short', owner: 'id', s: 'float', d: 'float', h: 'float', airborne: 'float',
  spawned: 'powerTimestamp', vs: 'float?', vd: 'float?', dodges: 'dodges',
};
export const ITEMS = {
  boxes: { s: 'float', d: 'float', hiddenUntil: 'powerTimestamp' },
  traps: BARRIER,
  webs: BARRIER,
  missiles: { n: 'short', owner: 'id', target: 'target', heading: 'sign', s: 'float', d: 'float', life: 'float', defensive: 'boolean?' },
  boomerangs: { n: 'short', owner: 'id', a: 'float', s: 'float', d: 'float', spawned: 'powerTimestamp', bounces: 'bounces' },
};

const LIMITS = {
  lap: [1, 9],
  seq: [0, 255], uses: [0, 3], jump: [0, 2], bounces: [0, 10],
};
// These depend on the race: the maximum is added to its number of karts.
const KART_LIMITS = { kart: [0, -1], id: [0, -1], finish: [0, 0], place: [1, 0] };
// One reserved finite value represents both unbounded deadlines.
const NO_DEADLINE = Math.fround(3.4028234663852886e38);
const POWER_FIELDS = { time: 'clock', number: 'short', lastMissileAgainstHuman: 'lastMissile' };

export function writer() {
  let bytes = new Uint8Array(1200), view = new DataView(bytes.buffer), pos = 0;
  function allocate(n) {
    if (pos + n > bytes.length) {
      const largest = new Uint8Array(bytes.length * 2);
      largest.set(bytes);
      bytes = largest;
      view = new DataView(bytes.buffer);
    }
    const start = pos;
    pos += n;
    return start;
  }
  function integer(v, maximum) {
    if (!Number.isInteger(v) || v < 0 || v > maximum) throw new RangeError('Integer out of range for the message.');
    return v;
  }
  return {
    byte(v) {
      const start = allocate(1);
      view.setUint8(start, integer(v, 255));
    },
    short(v) {
      const start = allocate(2);
      view.setUint16(start, integer(v, 65535), true);
    },
    float(v) {
      const start = allocate(4);
      view.setFloat32(start, v, true);
    },
    result: () => bytes.slice(0, pos),
  };
}

export function reader(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 0;
  function advance(n) {
    const start = pos;
    pos += n;
    return start;
  }
  return {
    byte: () => view.getUint8(advance(1)),
    short: () => view.getUint16(advance(2), true),
    float: () => view.getFloat32(advance(4), true),
    finishedReading: () => pos === view.byteLength,
  };
}

// Two float32 values preserve fractional clock precision. Nearby timestamps use small offsets.
function writeClock(io, time) {
  const largest = Math.fround(time);
  io.float(largest);
  io.float(time - largest);
}

function relative(value, base, noDeadline) {
  if (noDeadline !== undefined && value === noDeadline) return NO_DEADLINE;
  if (value === 0) return -0;
  return value === undefined ? NaN : value - base || 0;
}

function absolute(value, base, noDeadline) {
  if (value === NO_DEADLINE && noDeadline !== undefined) return noDeadline;
  if (Object.is(value, -0)) return 0;
  return value === undefined ? undefined : base + value;
}

export function writeFields(io, fields, data, base) {
  for (const [field, format] of Object.entries(fields)) {
    const kind = format.replace(/\?$/, ''), v = data[field];
    if (Object.hasOwn(LIMITS, kind) || Object.hasOwn(KART_LIMITS, kind)) {
      io.byte(v ?? 255);
      continue;
    }
    switch (kind) {
      case 'state': io.byte(STATES.indexOf(v)); break;
      case 'power': io.byte(POWERS.indexOf(v)); break;
      case 'short': io.short(v); break;
      case 'target':
      case 'sign': io.byte(v === undefined ? 255 : v + 1); break;
      case 'boolean': io.byte(v === undefined ? 255 : Number(v)); break;
      case 'float': io.float(v ?? NaN); break;
      case 'clock': writeClock(io, v); break;
      case 'raceTimestamp': io.float(relative(v, base.race)); break;
      case 'powerTimestamp': io.float(relative(v, base.powers)); break;
      case 'useDeadline': io.float(relative(v, base.powers, Infinity)); break;
      case 'lastMissile': io.float(relative(v, base.powers, -Infinity)); break;
      case 'standings':
        io.byte(v?.length ?? 255);
        for (const id of v ?? []) io.byte(id);
        break;
      case 'collisions':
        io.byte(v.length);
        for (const [id, time] of v) {
          io.byte(id);
          io.float(relative(time, base.race));
        }
        break;
      case 'dodges': {
        let checked = 0, dodged = 0;
        for (const [id, dodgeResult] of Object.entries(v)) {
          checked |= 1 << id;
          if (dodgeResult) dodged |= 1 << id;
        }
        io.short(checked);
        io.short(dodged);
        break;
      }
    }
  }
}

function slot(list, id) {
  if (id >= list.length) throw new RangeError('Index outside the message.');
  return list[id];
}

function require(condition) {
  if (!condition) throw new RangeError('Value outside the message format.');
}

function readNumber(io, optional = false) {
  const v = io.float();
  if (optional && Number.isNaN(v)) return undefined;
  require(Number.isFinite(v));
  return v;
}

function readField(io, kind, base, optional) {
  if (Object.hasOwn(LIMITS, kind) || Object.hasOwn(KART_LIMITS, kind)) {
    const n = io.byte();
    const [minimum, maximum] = LIMITS[kind] ?? KART_LIMITS[kind];
    if (optional && n === 255) return undefined;
    require(n >= minimum && n <= (LIMITS[kind] ? maximum : base.size + maximum));
    return n;
  }
  switch (kind) {
    case 'state': return slot(STATES, io.byte());
    case 'power': return slot(POWERS, io.byte());
    case 'target': {
      const n = io.byte() - 1;
      require(n < base.size);
      return n;
    }
    case 'sign': {
      const n = io.byte();
      if (optional && n === 255) return undefined;
      require(n === 0 || n === 2);
      return n - 1;
    }
    case 'boolean': {
      const n = io.byte();
      if (optional && n === 255) return undefined;
      require(n === 0 || n === 1);
      return n === 1;
    }
    case 'short': return io.short();
    case 'float': return readNumber(io, optional);
    case 'clock': return readNumber(io) + readNumber(io);
    case 'raceTimestamp': return absolute(readNumber(io, optional), base.race);
    case 'powerTimestamp': return absolute(readNumber(io, optional), base.powers);
    case 'useDeadline': return absolute(readNumber(io), base.powers, Infinity);
    case 'lastMissile': return absolute(readNumber(io), base.powers, -Infinity);
    case 'standings': {
      const n = io.byte();
      if (n === 255) return null;
      require(n === base.size);
      const ids = Array.from({ length: n }, () => readField(io, 'id', base));
      require(new Set(ids).size === n);
      return ids;
    }
    case 'collisions': {
      const n = io.byte();
      require(n <= base.size);
      const pairs = Array.from({ length: n }, () => [readField(io, 'id', base), absolute(readNumber(io), base.race)]);
      require(new Set(pairs.map(([id]) => id)).size === n);
      return pairs;
    }
    case 'dodges': {
      const checked = io.short(), dodged = io.short(), dodges = {};
      require(checked < (1 << base.size) && (dodged & ~checked) === 0);
      for (let id = 0; id < base.size; id++) {
        if (!(checked & (1 << id))) continue;
        dodges[id] = !!(dodged & (1 << id));
      }
      return dodges;
    }
  }
}

export function readFields(io, fields, base, clock) {
  const data = {};
  for (const [field, format] of Object.entries(fields)) {
    const optional = format.endsWith('?'), kind = optional ? format.slice(0, -1) : format;
    const v = readField(io, kind, base, optional);
    if (v !== undefined) data[field] = v;
    if (kind === 'clock') base[clock] = v;
  }
  return data;
}

export function validateKart(k, powersTime) {
  require(!k.power || !k.drawUntil);
  if (isOrbitPower(k.power)) require(k.uses === 3);
  else require(k.power === 'turbo3' ? k.uses > 0 : k.uses === 0);
  if (k.orbitCount) {
    require(k.orbit === 'boomerang' || k.orbit === 'missile');
    require(k.orbitStartedAt >= 0 && k.orbitStartedAt <= powersTime);
  } else require(k.orbit === '' && k.orbitStartedAt === undefined);
  require(!(k.tumble > 0) || (k.jump !== 0 && k.tumbleStartHeight !== undefined));
  require(!(k.distracted > 0) || k.mistakeSide !== undefined);
  require(!(k.shield > 0) || k.shieldStartedAt !== undefined);
  require(!(k.rocket > 0) || k.rocketStartedAt !== undefined);
  require(!(k.squashed > 0) || k.squashedBy !== undefined);
}

export function writeState(snapshot) {
  const io = writer(), base = { race: snapshot.race.clock, powers: snapshot.powers.time };
  io.byte(SNAPSHOT);
  io.byte(snapshot.karts.length);
  writeFields(io, RACE_FIELDS, snapshot.race, base);
  writeFields(io, POWER_FIELDS, snapshot.powers, base);
  for (const k of snapshot.karts) writeFields(io, KART_FIELDS, k, base);
  for (const [name, fields] of Object.entries(ITEMS)) {
    const list = snapshot.powers[name];
    io.short(list.length);
    for (const item of list) writeFields(io, fields, item, base);
  }
  return io.result();
}

export function readState(bytes, size) {
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes[0] !== SNAPSHOT) return null;
  const io = reader(bytes), base = { size };
  io.byte();
  try {
    const total = io.byte();
    require(KART_COUNTS.includes(total) && total === size);
    const race = readFields(io, RACE_FIELDS, base, 'race');
    const powers = readFields(io, POWER_FIELDS, base, 'powers');
    const karts = Array.from({ length: total }, () => readFields(io, KART_FIELDS, base));
    const ids = new Set(karts.map((k) => k.id));
    require(ids.size === total);
    for (const k of karts) validateKart(k, powers.time);

    const numbers = new Set();
    for (const [name, fields] of Object.entries(ITEMS)) {
      powers[name] = Array.from({ length: io.short() }, () => {
        const item = readFields(io, fields, base);
        if (item.n !== undefined) {
          require(item.n > 0 && item.n <= powers.number && !numbers.has(item.n));
          numbers.add(item.n);
        }
        require(!(item.airborne > 0) || (item.vs !== undefined && item.vd !== undefined));
        return item;
      });
    }
    return io.finishedReading() ? { race, karts, powers } : null;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}
