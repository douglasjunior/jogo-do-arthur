// Compact binary packets for kart motion on the unreliable 'state' channel.
// Kind bytes start at 16 because 1 and 2 are the session's ping/pong and 3 is the full state in messages.js.

import { DEFAULT_KARTS, KART_COUNTS } from '../race/grid.js';

export const KIND_CLIENT = 16;
export const KIND_HOST = 17;

const HEADER_BYTES = 13;
const CLIENT_KART_BYTES = 24;
const HOST_KART_BYTES = 25;
const MAX_RACE = 65535;
const MAX_CONTROL = 255;
const MAX_LAP = 9;
const FLAG_TURBO = 1;
const FLAG_GUIDED = 2; // A bot steers toward a line instead of turning freely.
const FLAG_BURNOUT = 4; // The wheels spin in place before the green light.
const DRIFT_SHIFT = 3, DRIFT_MASK = 3 << DRIFT_SHIFT; // The level of the drift, from 0 to 3.
const FLAG_DRIFT_BOOST = 32; // The push after a drift.
const KNOWN_FLAGS = FLAG_TURBO | FLAG_GUIDED | FLAG_BURNOUT | DRIFT_MASK | FLAG_DRIFT_BOOST;
const S_MIN = -100_000; // A player can drive the wrong way around the track.
const S_MAX = 100_000;
const RECEIVED_S_LIMIT = 99_000; // Leaves room for the prediction to move on before the kart is sent again.
const D_LIMIT = 200;
const A_LIMIT = Math.PI + 0.01;
const V_MIN = -50;
const V_MAX = 150;
const H_MAX = 100;
const STEER_SCALE = 32767;
const HEIGHT_SCALE = 256;

function isIntInRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function isFiniteInRange(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function assertValid(condition, message) {
  if (!condition) throw new RangeError(message);
}

function writeHeader(view, kind, race, time, count, size) {
  assertValid(isIntInRange(race, 1, MAX_RACE), 'Race number out of range.');
  assertValid(typeof time === 'number' && Number.isFinite(time) && time >= 0, 'Sample time out of range.');
  view.setUint8(0, kind);
  view.setUint16(1, race, true);
  view.setFloat64(3, time, true);
  view.setUint8(11, count);
  view.setUint8(12, size);
}

function writeCommonKart(view, offset, kart, size) {
  assertValid(isIntInRange(kart.id, 0, size - 1), 'Kart id out of range.');
  assertValid(isIntInRange(kart.control, 0, MAX_CONTROL), 'Control number out of range.');
  assertValid(typeof kart.turbo === 'boolean' && typeof kart.guided === 'boolean' && typeof kart.burnout === 'boolean', 'Flags must be boolean.');
  assertValid(isIntInRange(kart.driftLevel, 0, 3) && typeof kart.driftBoost === 'boolean' && (kart.driftLevel > 0 || !kart.driftBoost), 'Drift out of range.');
  assertValid(isFiniteInRange(kart.s, S_MIN, S_MAX), 'Track progress s out of range.');
  assertValid(isFiniteInRange(kart.d, -D_LIMIT, D_LIMIT), 'Lateral offset d out of range.');
  assertValid(isFiniteInRange(kart.a, -A_LIMIT, A_LIMIT), 'Angle a out of range.');
  assertValid(isFiniteInRange(kart.v, V_MIN, V_MAX), 'Speed v out of range.');
  assertValid(isFiniteInRange(kart.steering, -1, 1), 'Steering out of range.');
  assertValid(isFiniteInRange(kart.h, 0, H_MAX), 'Height h out of range.');

  view.setUint8(offset, kart.id);
  view.setUint8(offset + 1, kart.control);
  view.setUint8(offset + 2, (kart.turbo ? FLAG_TURBO : 0) | (kart.guided ? FLAG_GUIDED : 0) | (kart.burnout ? FLAG_BURNOUT : 0) |
    (kart.driftLevel << DRIFT_SHIFT) | (kart.driftBoost ? FLAG_DRIFT_BOOST : 0));
  view.setFloat32(offset + 3, kart.s, true);
  view.setFloat32(offset + 7, kart.d, true);
  view.setFloat32(offset + 11, kart.a, true);
  view.setFloat32(offset + 15, kart.v, true);
  view.setInt16(offset + 19, Math.round(kart.steering * STEER_SCALE), true);
  view.setUint16(offset + 21, Math.round(kart.h * HEIGHT_SCALE), true);
}

function encode(kind, stride, packet, size) {
  assertValid(packet && Array.isArray(packet.karts), 'Packet must include a karts list.');
  const { race, time, karts } = packet;
  const isClient = kind === KIND_CLIENT;
  size = isClient ? size : karts.length;
  assertValid(KART_COUNTS.includes(size) && (!isClient || (karts.length >= 1 && karts.length <= 2)), 'Kart count out of range.');

  const bytes = new Uint8Array(HEADER_BYTES + karts.length * stride);
  const view = new DataView(bytes.buffer);
  writeHeader(view, kind, race, time, karts.length, size);

  const seen = new Set();
  for (let i = 0; i < karts.length; i++) {
    const kart = karts[i];
    assertValid(kart && typeof kart === 'object', 'Kart entry must be an object.');
    assertValid(!seen.has(kart.id), 'Duplicate kart id.');
    const offset = HEADER_BYTES + i * stride;
    writeCommonKart(view, offset, kart, size);
    seen.add(kart.id);
    assertValid(isIntInRange(kart.lap, 1, MAX_LAP), 'Lap out of range.');
    view.setUint8(offset + CLIENT_KART_BYTES - 1, kart.lap);
    if (kind === KIND_HOST) {
      assertValid(isIntInRange(kart.finished, 0, size), 'Finished place out of range.');
      view.setUint8(offset + CLIENT_KART_BYTES, kart.finished);
    }
  }
  return bytes;
}

export function encodeClientMotion(packet, size = DEFAULT_KARTS) {
  return encode(KIND_CLIENT, CLIENT_KART_BYTES, packet, size);
}

export function encodeHostMotion(packet) {
  return encode(KIND_HOST, HOST_KART_BYTES, packet);
}

export function decodeMotion(bytes, expectedSize) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < HEADER_BYTES) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const kindByte = view.getUint8(0);
  const isClient = kindByte === KIND_CLIENT;
  const isHost = kindByte === KIND_HOST;
  if (!isClient && !isHost) return null;

  const race = view.getUint16(1, true);
  const time = view.getFloat64(3, true);
  const count = view.getUint8(11);
  const size = view.getUint8(12);
  const stride = isClient ? CLIENT_KART_BYTES : HOST_KART_BYTES;

  if (race < 1 || !Number.isFinite(time) || time < 0) return null;
  if (!KART_COUNTS.includes(size) || (expectedSize !== undefined && size !== expectedSize)) return null;
  if (isClient ? count < 1 || count > 2 : count !== size) return null;
  if (bytes.byteLength !== HEADER_BYTES + count * stride) return null;

  const seen = new Set();
  const karts = [];
  for (let i = 0; i < count; i++) {
    const offset = HEADER_BYTES + i * stride;
    const id = view.getUint8(offset);
    const control = view.getUint8(offset + 1);
    const flags = view.getUint8(offset + 2);
    const s = view.getFloat32(offset + 3, true);
    const d = view.getFloat32(offset + 7, true);
    const a = view.getFloat32(offset + 11, true);
    const v = view.getFloat32(offset + 15, true);
    const rawSteering = view.getInt16(offset + 19, true);
    const rawHeight = view.getUint16(offset + 21, true);

    if (id >= size || seen.has(id)) return null;
    const driftLevel = (flags & DRIFT_MASK) >> DRIFT_SHIFT, driftBoost = (flags & FLAG_DRIFT_BOOST) !== 0;
    if ((flags & ~KNOWN_FLAGS) !== 0 || (driftBoost && !driftLevel)) return null;
    if (!isFiniteInRange(s, -RECEIVED_S_LIMIT, RECEIVED_S_LIMIT)) return null;
    if (!isFiniteInRange(d, -D_LIMIT, D_LIMIT)) return null;
    if (!isFiniteInRange(a, -A_LIMIT, A_LIMIT)) return null;
    if (!isFiniteInRange(v, V_MIN, V_MAX)) return null;
    if (rawSteering < -STEER_SCALE) return null;
    const h = rawHeight / HEIGHT_SCALE;
    if (h > H_MAX) return null;

    seen.add(id);
    const kart = {
      id,
      control,
      turbo: (flags & FLAG_TURBO) !== 0,
      guided: (flags & FLAG_GUIDED) !== 0,
      burnout: (flags & FLAG_BURNOUT) !== 0,
      driftLevel,
      driftBoost,
      s,
      d,
      a,
      v,
      steering: rawSteering / STEER_SCALE,
      h,
    };
    kart.lap = view.getUint8(offset + CLIENT_KART_BYTES - 1);
    if (kart.lap < 1 || kart.lap > MAX_LAP) return null;
    if (isHost) {
      const finished = view.getUint8(offset + CLIENT_KART_BYTES);
      if (finished > size) return null;
      kart.finished = finished;
    }
    karts.push(kart);
  }

  return {
    kind: isClient ? 'client' : 'host',
    race,
    time,
    karts,
  };
}
