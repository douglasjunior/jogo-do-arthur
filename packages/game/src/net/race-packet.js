import { backupPowers } from './power-codec.js';
import { readState, writeState } from './messages.js';

// The round fences off delayed state and power requests even when the same host returns.
const KIND_RACE = 20, HEADER = 16;
const kinds = ['data', 'checkpoint', 'freeze', 'ack', 'resume', 'resumed', 'probe', 'loading'];

export function wrapRace(race, epoch, round, kind, body = new Uint8Array()) {
  const bytes = new Uint8Array(HEADER + body.length), view = new DataView(bytes.buffer);
  bytes[0] = KIND_RACE;
  view.setUint16(1, race, true);
  view.setFloat64(3, epoch, true);
  view.setUint32(11, round, true);
  bytes[15] = kinds.indexOf(kind);
  bytes.set(body, HEADER);
  return bytes;
}

export function unwrapRace(bytes, race, epoch) {
  if (!(bytes instanceof Uint8Array) || bytes.length < HEADER || bytes[0] !== KIND_RACE) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(1, true) !== race || view.getFloat64(3, true) !== epoch) return null;
  const kind = kinds[bytes[15]], body = bytes.subarray(HEADER);
  if (!kind || (['freeze', 'resumed', 'probe', 'loading'].includes(kind) && body.length)) return null;
  return { kind, round: view.getUint32(11, true), body };
}

// Finish times keep double precision because they break ties in the finish book.
const HEADER_BYTES = 17;
export function packState(snapshot, controls, at, remaining) {
  const size = snapshot.karts.length;
  const timeOffset = HEADER_BYTES + size, stateOffset = timeOffset + 8 * size;
  const state = writeState(snapshot), bytes = new Uint8Array(stateOffset + state.length);
  const view = new DataView(bytes.buffer);
  view.setFloat64(0, at, true);
  view.setFloat64(8, remaining, true);
  bytes[16] = size;
  bytes.set(controls, HEADER_BYTES);
  for (const k of snapshot.karts) view.setFloat64(timeOffset + 8 * k.id, k.time, true);
  bytes.set(state, stateOffset);
  return bytes;
}

// A device that slept wakes up to a queue of old states. It waits for a current one instead of going back in the race.
const MAX_AGE_MS = 1000;

export function unpackState(bytes, now, size) {
  const timeOffset = HEADER_BYTES + size, stateOffset = timeOffset + 8 * size;
  if (bytes.length <= stateOffset || bytes.length > 16384 || bytes[16] !== size) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const at = view.getFloat64(0, true), remaining = view.getFloat64(8, true);
  if (!(at >= 0 && at >= now - MAX_AGE_MS && at <= now + 1500 && remaining >= -36_000_000 && remaining <= 4200)) return null;
  const snapshot = readState(bytes.subarray(stateOffset), size);
  if (!snapshot) return null;
  const { race, karts, powers } = snapshot;
  if (!['countdown', 'racing'].includes(race.state) || race.standings || race.clock < 0 || race.clock > 36060 ||
      race.countdown < -2 || race.countdown > 4 || race.greenLightAt < 0 ||
      powers.time < 0 || powers.time > 36060) return null;
  const places = new Set();
  for (const [id, k] of karts.entries()) {
    k.time = view.getFloat64(timeOffset + 8 * id, true);
    if (k.id !== id || !(k.time >= 0 && k.time <= 36000) || Math.abs(k.s) > 99000 || Math.abs(k.d) > 200 ||
        Math.abs(k.a) > 3.16 || Math.abs(k.steering) > 1 || k.v < -50 || k.v > 150 || k.h < 0 || k.h > 100 ||
        Math.abs(k.knockback) > 500 || Math.abs(k.phase) > 100 || Math.abs(k.nextMistakeAt) > 200 ||
        Math.abs(k.distracted) > 10 || Math.abs(k.turbo) > 10 || Math.abs(k.dizzy) > 10 ||
        k.skill < 0 || k.skill > 1 || !!k.finished !== !!k.time || places.has(k.finished)) return null;
    if (k.finished) places.add(k.finished);
  }
  const sample = backupPowers(snapshot, at);
  if (!sample) return null;
  return { snapshot, sample, controls: bytes.slice(HEADER_BYTES, timeOffset), at, remaining };
}
