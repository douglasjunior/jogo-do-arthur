// Encoding and strict validation of reliable race messages on the 'events' channel.
// Prefixed with KIND_EVENT (>= 16) so session.js routes it as a game message.

import { isOrbitPower } from '../powers/types.js';
import { HEROES } from '../heroes.js';
import { TRACKS } from '../world/tracks.js';
import { CUPS, CUP_LENGTH, maxCupPoints, validTracks } from '../race/cup.js';
import { KART_COUNTS, MAX_KARTS } from '../race/grid.js';

export const KIND_EVENT = 18;

// A table carries ten grid seats, their cup owners and the final order.
const MAX_EVENT_BYTES = 12 * 1024;
const MAX_RACE = 65535;
const MAX_LAPS = 9;
const MAX_DEVICE_ID = 64;
const MAX_RACE_TIME = 36_000;
const TRACK_IDS = new Set(TRACKS.map((track) => track.id));
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isIntInRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function isNonNegativeFinite(value, max = Infinity) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;
}

function isValidDeviceId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_DEVICE_ID;
}

function validateChars(raw) {
  if (!Array.isArray(raw.chars) || raw.chars.length < 1 || raw.chars.length > 2) return null;
  const chars = [];
  for (const character of raw.chars) {
    if (!isIntInRange(character, 0, HEROES.length - 1)) return null;
    chars.push(character);
  }
  const { ready } = raw;
  if (!Array.isArray(ready) || ready.length !== chars.length || ready.some((yes) => typeof yes !== 'boolean')) return null;
  return { type: 'chars', chars, ready };
}

function validateCup(cup, grid, track) {
  if (!isPlainObject(cup) || typeof cup.id !== 'string' || !Object.hasOwn(CUPS, cup.id)) return null;
  const { id, tracks, index, entrants } = cup;
  if (!Array.isArray(tracks) || !validTracks(tracks, [...TRACK_IDS]) || !isIntInRange(index, 0, CUP_LENGTH - 1) || tracks[index] !== track) return null;
  if (id !== 'mine' && tracks.join() !== CUPS[id].join()) return null;
  if (!Array.isArray(entrants) || entrants.length !== grid.length) return null;
  const owners = new Set(), clean = [];
  for (const kart of grid) {
    const entry = entrants[kart.id];
    if (!isPlainObject(entry) || entry.id !== kart.id || entry.character !== kart.character ||
        !isIntInRange(entry.points, 0, maxCupPoints(grid.length, index))) return null;
    const { device, seat, character, points } = entry;
    const driver = { id: kart.id, character, points };
    if (!kart.bot && (device !== kart.device || seat !== kart.seat)) return null;
    if (device !== undefined || seat !== undefined) {
      const key = `${device}:${seat}`;
      if (!isValidDeviceId(device) || !isIntInRange(seat, 0, 1) || owners.has(key)) return null;
      owners.add(key);
      Object.assign(driver, { device, seat });
    }
    clean.push(driver);
  }
  return { id, tracks, index, entrants: clean };
}

function validateStart(raw, size) {
  if (!isIntInRange(raw.epoch, 1, Number.MAX_SAFE_INTEGER)) return null;
  if (!isIntInRange(raw.race, 1, MAX_RACE)) return null;
  if (typeof raw.track !== 'string' || !TRACK_IDS.has(raw.track)) return null;
  if (!isIntInRange(raw.laps, 1, MAX_LAPS)) return null;
  if (!Array.isArray(raw.grid) || !KART_COUNTS.includes(raw.grid.length) || (size !== undefined && raw.grid.length !== size)) return null;

  const usedChars = new Set();
  const usedSeats = new Set(), usedNumbers = new Set();
  const grid = [];

  for (let i = 0; i < raw.grid.length; i++) {
    const entry = raw.grid[i];
    if (!isPlainObject(entry)) return null;
    if (entry.id !== i) return null;
    if (!isIntInRange(entry.character, 0, HEROES.length - 1) || usedChars.has(entry.character)) return null;
    usedChars.add(entry.character);

    if (entry.bot === true) {
      if (entry.device !== undefined || entry.seat !== undefined || entry.number !== undefined) return null;
      grid.push({ id: i, character: entry.character, bot: true });
      continue;
    }
    if (entry.bot !== undefined && entry.bot !== false) return null;
    if (!isValidDeviceId(entry.device) || !isIntInRange(entry.seat, 0, 1)) return null;
    if (!isIntInRange(entry.number, 1, MAX_KARTS) || usedNumbers.has(entry.number)) return null;
    usedNumbers.add(entry.number);
    const seatKey = `${entry.device}:${entry.seat}`;
    if (usedSeats.has(seatKey)) return null;
    usedSeats.add(seatKey);
    grid.push({ id: i, character: entry.character, device: entry.device, seat: entry.seat, number: entry.number });
  }

  const start = { type: 'start', epoch: raw.epoch, race: raw.race, track: raw.track, laps: raw.laps, grid };
  if (raw.cup !== undefined) {
    start.cup = validateCup(raw.cup, grid, raw.track);
    if (!start.cup || ![3, 6, 9].includes(start.laps)) return null;
  }
  return start;
}

function validateReady(raw) {
  if (!isIntInRange(raw.race, 1, MAX_RACE)) return null;
  return { type: 'ready', race: raw.race };
}

function validateCancel(raw) {
  if (!isIntInRange(raw.race, 1, MAX_RACE)) return null;
  return { type: 'cancel', race: raw.race };
}

function validateGo(raw) {
  if (!isIntInRange(raw.race, 1, MAX_RACE)) return null;
  if (!isNonNegativeFinite(raw.greenLightAt)) return null;
  return { type: 'go', race: raw.race, greenLightAt: raw.greenLightAt };
}

function validateFinish(raw, size) {
  if (!isIntInRange(raw.race, 1, MAX_RACE)) return null;
  if (!isIntInRange(raw.id, 0, size - 1)) return null;
  if (!isNonNegativeFinite(raw.time, MAX_RACE_TIME)) return null;
  if (!isIntInRange(raw.control, 0, 255)) return null;
  return { type: 'finish', race: raw.race, id: raw.id, time: raw.time, control: raw.control };
}

function validateResults(raw, size = raw.standings?.length) {
  if (!isIntInRange(raw.race, 1, MAX_RACE)) return null;
  if (!Array.isArray(raw.standings) || !KART_COUNTS.includes(size) || raw.standings.length !== size) return null;

  const seenIds = new Set();
  const standings = [];
  let sawUnfinished = false;

  for (let i = 0; i < size; i++) {
    const entry = raw.standings[i];
    if (!isPlainObject(entry)) return null;
    if (!isIntInRange(entry.id, 0, size - 1) || seenIds.has(entry.id)) return null;
    if (!isIntInRange(entry.finished, 0, size)) return null;
    if (!isNonNegativeFinite(entry.time, MAX_RACE_TIME)) return null;

    if (entry.finished === 0) {
      sawUnfinished = true;
    } else {
      if (sawUnfinished || entry.finished !== i + 1) return null;
    }

    seenIds.add(entry.id);
    standings.push({ id: entry.id, finished: entry.finished, time: entry.time });
  }

  return { type: 'results', race: raw.race, standings };
}

// The room keeps one current screen, so a peer can catch up without replaying old transitions.
function validateRoomScreen(raw, size) {
  const { epoch, revision, screen, laps, raceHost, readyDeadline } = raw;
  if (!isIntInRange(epoch, 1, Number.MAX_SAFE_INTEGER) || !isIntInRange(revision, 1, Number.MAX_SAFE_INTEGER)) return null;
  if (![3, 6, 9].includes(laps)) return null;
  if (raw.picker !== undefined && screen !== 'tracks') return null;
  if (screen === 'table' ? !isNonNegativeFinite(raw.tableDeadline, Number.MAX_SAFE_INTEGER) : raw.tableDeadline !== undefined) return null;
  if (readyDeadline !== undefined && (screen === 'table' || !isNonNegativeFinite(readyDeadline, Number.MAX_SAFE_INTEGER) || screen === 'results' || screen === 'podium')) return null;
  const base = { type: 'room-screen', epoch, revision, screen, laps };
  if (readyDeadline !== undefined) base.readyDeadline = readyDeadline;
  // 'loading' is the wait for someone who is still connecting, after the choice of the track.
  if (screen === 'menu' || screen === 'tracks' || screen === 'loading') {
    if (raw.start !== undefined || raw.results !== undefined || raceHost !== undefined) return null;
    if (screen === 'menu') return raw.track === undefined ? base : null;
    if (raw.picker !== undefined) {
      if (!isPlainObject(raw.picker)) return null;
      const { id, mine, draft } = raw.picker;
      if (typeof id !== 'string' || !Object.hasOwn(CUPS, id) || !Array.isArray(mine) || (mine.length && !validTracks(mine, [...TRACK_IDS]))) return null;
      if (draft !== undefined && (id !== 'mine' || !Array.isArray(draft) || draft.length >= CUP_LENGTH ||
          new Set(draft).size !== draft.length || draft.some((v) => !TRACK_IDS.has(v)))) return null;
      const first = (id === 'mine' ? mine : CUPS[id])[0];
      if (!draft && first && first !== raw.track) return null;
      base.picker = { id, mine };
      if (draft) base.picker.draft = draft;
    }
    return TRACK_IDS.has(raw.track) ? { ...base, track: raw.track } : null;
  }
  if (!['race', 'results', 'table', 'podium'].includes(screen) || !isValidDeviceId(raceHost) || !isPlainObject(raw.start)) return null;
  const start = validateStart(raw.start, size);
  if (!start || start.epoch > epoch || start.laps !== laps || !start.grid.some(({ device }) => device === raceHost)) return null;
  if (start.cup && readyDeadline !== undefined) return null;
  if (screen === 'table') {
    if (!start.cup) return null;
    base.tableDeadline = raw.tableDeadline;
  }
  if (screen === 'podium' && start.cup && start.cup.index !== CUP_LENGTH - 1) return null;
  if (screen === 'race') return raw.results === undefined ? { ...base, raceHost, start } : null;
  const results = isPlainObject(raw.results) && validateResults(raw.results, start.grid.length);
  return results && results.race === start.race ? { ...base, raceHost, start, results } : null;
}

const id = (value, size) => isIntInRange(value, 0, size - 1);
const target = (value, size) => value === -1 || id(value, size);
const item = (value) => isIntInRange(value, 1, 65535);
const position = {
  s: (v) => Number.isFinite(v) && Math.abs(v) <= 105_000,
  d: (v) => Number.isFinite(v) && Math.abs(v) <= 200,
  h: (v) => isNonNegativeFinite(v, 4),
};
const barrier = (v) => v === 'web' || v === 'trap';
const burst = { n: item, owner: id, ...position };

// Some events have several distinct shapes, especially the two bursts from an interception.
const effects = {
  picked: [{ who: id, ...position, h: 0 }],
  launched: [
    { withPower: 'missile', owner: id, target, n: item },
    { withPower: (v) => barrier(v) || v === 'boomerang', owner: id },
  ],
  targeted: [{ n: item, who: id }],
  bounced: [{ ...position, h: 1.5 }],
  burst: [
    { ...burst, withPower: 'missile', h: 1, barrier: id },
    { ...burst, withPower: 'missile', h: 1, who: target },
    { ...burst, withPower: 'boomerang', h: 1.5, collided: (v) => typeof v === 'boolean' },
    { ...burst, withPower: 'missile', h: 1, air: true, other: (v) => item(v) || v === -1, boomerangOwner: -1 },
    { ...burst, withPower: 'missile', h: 1, air: true, other: -1, boomerangOwner: id },
    { ...burst, withPower: 'boomerang', h: 1.5, air: true, other: -1, boomerangOwner: -1 },
  ],
  landed: [{ withPower: barrier, ...position, h: 0 }],
  recovered: [{ withPower: barrier, ...position, h: 0 }],
  hit: [{ who: id, owner: id, withPower: barrier, ...position }, { who: id, owner: id, withPower: (v) => v === 'rocket' || v === 'comet' }],
  struck: [{ who: id, owner: id }],
  blocked: [{ who: id, ...position, h: 1.6 }],
  activated: [
    { who: id, withPower: (v) => ['turbo', 'shield', 'giant', 'comet'].includes(v) || isOrbitPower(v) },
    { who: id, withPower: 'rocket', ...position, h: 1.4 },
  ],
  ended: [{ who: id, withPower: 'rocket', ...position, h: 1.4 }, { who: id, owner: id, withPower: 'squashed' }],
  lost: [{ who: id }],
};

function matches(value, fields, size) {
  return Object.keys(value).length === Object.keys(fields).length && Object.entries(fields).every(([key, rule]) =>
    Object.hasOwn(value, key) && (typeof rule === 'function' ? rule(value[key], size) : rule === value[key]));
}

function validEffect(event, size) {
  if (!isPlainObject(event) || typeof event.kind !== 'string' || !Object.hasOwn(effects, event.kind)) return false;
  return effects[event.kind].some((shape) => matches(event, { kind: event.kind, ...shape }, size));
}

const request = { race: (v) => isIntInRange(v, 1, MAX_RACE), id, control: (v) => isIntInRange(v, 0, 255) };
const flatMessages = {
  use: { type: 'use', ...request, orbit: (v) => typeof v === 'boolean', aim: (v) => isIntInRange(v, -1, 1), seq: (v) => isIntInRange(v, 1, 255) },
  pick: { type: 'pick', ...request, box: (v) => isIntInRange(v, 0, 23) },
  penalty: { type: 'penalty', race: request.race, id },
  power: { type: 'power', race: request.race, event: validEffect },
};

export function validateEvent(raw, size) {
  if (!isPlainObject(raw) || typeof raw.type !== 'string') return null;
  if (Object.hasOwn(flatMessages, raw.type)) return matches(raw, flatMessages[raw.type], size ?? MAX_KARTS) ? raw : null;
  switch (raw.type) {
    case 'chars': return validateChars(raw);
    case 'room-screen': return validateRoomScreen(raw, size);
    case 'start': return validateStart(raw, size);
    case 'ready': return validateReady(raw);
    case 'cancel': return validateCancel(raw);
    case 'go': return validateGo(raw);
    case 'finish': return validateFinish(raw, size ?? MAX_KARTS);
    case 'results': return validateResults(raw, size);
    default: return null;
  }
}

export function encodeEvent(event) {
  const valid = validateEvent(event);
  if (!valid) throw new RangeError('Invalid race event.');
  const body = encoder.encode(JSON.stringify(valid));
  const bytes = new Uint8Array(body.byteLength + 1);
  bytes[0] = KIND_EVENT;
  bytes.set(body, 1);
  return bytes;
}

export function decodeEvent(bytes, size) {
  if (!(bytes instanceof Uint8Array)) return null;
  if (bytes.byteLength < 2 || bytes.byteLength > MAX_EVENT_BYTES) return null;
  if (bytes[0] !== KIND_EVENT) return null;
  try {
    const text = decoder.decode(bytes.subarray(1));
    return validateEvent(JSON.parse(text), size);
  } catch {
    return null;
  }
}
