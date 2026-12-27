// Encoding and strict validation of reliable race messages on the 'events' channel.
// Prefixed with KIND_EVENT (>= 16) so session.js routes it as a game message.

import { CHARACTERS } from '../heroes.js';
import { TRACKS } from '../world/tracks.js';
import { RACERS } from '../race/grid.js';

export const KIND_EVENT = 18;

const MAX_EVENT_BYTES = 4096;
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
    if (!isIntInRange(character, 0, CHARACTERS.length - 1)) return null;
    chars.push(character);
  }
  return { type: 'chars', chars };
}

function validateStart(raw) {
  if (!isIntInRange(raw.race, 1, MAX_RACE)) return null;
  if (typeof raw.track !== 'string' || !TRACK_IDS.has(raw.track)) return null;
  if (!isIntInRange(raw.laps, 1, MAX_LAPS)) return null;
  if (!Array.isArray(raw.grid) || raw.grid.length !== RACERS) return null;

  const usedChars = new Set();
  const usedSeats = new Set(), usedNumbers = new Set();
  const grid = [];

  for (let i = 0; i < RACERS; i++) {
    const entry = raw.grid[i];
    if (!isPlainObject(entry)) return null;
    if (entry.id !== i) return null;
    if (!isIntInRange(entry.character, 0, CHARACTERS.length - 1) || usedChars.has(entry.character)) return null;
    usedChars.add(entry.character);

    if (entry.bot === true) {
      if (entry.device !== undefined || entry.seat !== undefined || entry.number !== undefined) return null;
      grid.push({ id: i, character: entry.character, bot: true });
      continue;
    }
    if (entry.bot !== undefined && entry.bot !== false) return null;
    if (!isValidDeviceId(entry.device) || !isIntInRange(entry.seat, 0, 1)) return null;
    if (!isIntInRange(entry.number, 1, RACERS) || usedNumbers.has(entry.number)) return null;
    usedNumbers.add(entry.number);
    const seatKey = `${entry.device}:${entry.seat}`;
    if (usedSeats.has(seatKey)) return null;
    usedSeats.add(seatKey);
    grid.push({ id: i, character: entry.character, device: entry.device, seat: entry.seat, number: entry.number });
  }

  return { type: 'start', race: raw.race, track: raw.track, laps: raw.laps, grid };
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

function validateFinish(raw) {
  if (!isIntInRange(raw.race, 1, MAX_RACE)) return null;
  if (!isIntInRange(raw.id, 0, RACERS - 1)) return null;
  if (!isNonNegativeFinite(raw.time, MAX_RACE_TIME)) return null;
  if (!isIntInRange(raw.control, 0, 255)) return null;
  return { type: 'finish', race: raw.race, id: raw.id, time: raw.time, control: raw.control };
}

function validateResults(raw) {
  if (!isIntInRange(raw.race, 1, MAX_RACE)) return null;
  if (!Array.isArray(raw.standings) || raw.standings.length !== RACERS) return null;

  const seenIds = new Set();
  const standings = [];
  let sawUnfinished = false;

  for (let i = 0; i < RACERS; i++) {
    const entry = raw.standings[i];
    if (!isPlainObject(entry)) return null;
    if (!isIntInRange(entry.id, 0, RACERS - 1) || seenIds.has(entry.id)) return null;
    if (!isIntInRange(entry.finished, 0, RACERS)) return null;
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
function validateRoomScreen(raw) {
  const { epoch, revision, screen, laps, raceHost } = raw;
  if (!isIntInRange(epoch, 1, Number.MAX_SAFE_INTEGER) || !isIntInRange(revision, 1, Number.MAX_SAFE_INTEGER)) return null;
  if (![3, 6, 9].includes(laps)) return null;
  const base = { type: 'room-screen', epoch, revision, screen, laps };
  if (screen === 'menu' || screen === 'tracks') {
    return raw.start === undefined && raw.results === undefined && raceHost === undefined ? base : null;
  }
  if (!['race', 'results', 'podium'].includes(screen) || !isValidDeviceId(raceHost) || !isPlainObject(raw.start)) return null;
  const start = validateStart(raw.start);
  if (!start || start.laps !== laps || !start.grid.some(({ device }) => device === raceHost)) return null;
  if (screen === 'race') return raw.results === undefined ? { ...base, raceHost, start } : null;
  const results = isPlainObject(raw.results) && validateResults(raw.results);
  return results && results.race === start.race ? { ...base, raceHost, start, results } : null;
}

export function validateEvent(raw) {
  if (!isPlainObject(raw) || typeof raw.type !== 'string') return null;
  switch (raw.type) {
    case 'chars': return validateChars(raw);
    case 'room-screen': return validateRoomScreen(raw);
    case 'start': return validateStart(raw);
    case 'ready': return validateReady(raw);
    case 'cancel': return validateCancel(raw);
    case 'go': return validateGo(raw);
    case 'finish': return validateFinish(raw);
    case 'results': return validateResults(raw);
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

export function decodeEvent(bytes) {
  if (!(bytes instanceof Uint8Array)) return null;
  if (bytes.byteLength < 2 || bytes.byteLength > MAX_EVENT_BYTES) return null;
  if (bytes[0] !== KIND_EVENT) return null;
  try {
    const text = decoder.decode(bytes.subarray(1));
    return validateEvent(JSON.parse(text));
  } catch {
    return null;
  }
}
