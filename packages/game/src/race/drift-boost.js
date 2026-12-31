import { CURB_WIDTH, ROAD_HALF_WIDTH } from '../world/tracks.js';
import { topSpeed } from '../util.js';

const MIN_SPEED = 0.7, MAX_HEIGHT = 0.3, STRONG_KNOCK = 8;
const HARD_TURN = 0.9, START_TIME = 0.12, HOLD_TURN = 0.2;
// Seconds without turning before the push. On a keyboard, following a curve takes taps with long gaps between them.
// Once the road is straight, the push comes almost at once.
const CURVE_GAP = 0.65, STRAIGHT_GAP = 0.08;
export const DRIFT_CURVATURE = 1 / 160; // Inverse meters.
const LEVEL_TIMES = [0.4, 0.8, 1.2], BOOST_TIMES = [0.3, 0.6, 0.9];
const RIVAL_MIN_RATE = 0.04, RIVAL_SKILL_EXPONENT = 2;
const SPEED_FACTOR = 1.18;
export const DRIFT_BOOST_ACCELERATION = 45;
export const DRIFT_BOOST_FOV = 5;
export const DRIFT_BOOST_COLORS = [0x39baff, 0xff8d27, 0xc66bff];
export const DRIFT_SPARKS = { rates: [16, 32, 60], force: 7, life: 0.32, size: 0.85, follow: 0.88 };
export const DRIFT_FLAME = { rate: 55, back: 2.4, height: 0.8, force: 3.5, life: 0.22, size: 0.9, follow: 0.8 };
export const DRIFT_NOTE = { pitches: [480, 600, 750], rise: 1.25, duration: 0.11, volume: 0.13 };
export const DRIFT_WHOOSH = { from: 1200, to: 420, attack: 0.035, duration: 0.22, volume: 0.16 };
const TIME_EPSILON = 1e-9;

const drifts = new WeakMap();
export const driftLevel = (k) => drifts.get(k)?.level ?? 0;
export const isDriftBoosting = (k) => drifts.get(k)?.remaining > 0;
export const driftBoostSpeed = (k) => isDriftBoosting(k) ? topSpeed(k.hero) * SPEED_FACTOR : 0;

function canDrift(k) {
  return Math.abs(k.d) < ROAD_HALF_WIDTH + CURB_WIDTH && k.h < MAX_HEIGHT && k.v > MIN_SPEED * topSpeed(k.hero) &&
    Math.abs(k.knockback) < STRONG_KNOCK && !k.dizzy && !k.stuck && !k.squashed && !k.tumble && !k.rocket && !k.finished;
}

export function cancelInvalidDriftBoost(k) {
  if (drifts.has(k) && !canDrift(k)) drifts.delete(k);
}

export function updateDriftBoost(k, curvature, dt, brake, online) {
  if (online || brake || !canDrift(k)) {
    drifts.delete(k);
    return;
  }

  const bend = Math.abs(curvature) > DRIFT_CURVATURE ? Math.sign(curvature) : 0;
  const rival = k.driver === 'bot', steering = rival ? bend : k.steering;
  const side = Math.sign(steering);
  let drift = drifts.get(k);
  if (drift?.remaining > 0) {
    drift.remaining -= dt;
    if (drift.remaining <= TIME_EPSILON) drifts.delete(k);
    return;
  }

  if (!drift?.side) {
    if (Math.abs(steering) <= HARD_TURN || side !== Math.sign(curvature)) {
      drifts.delete(k);
      return;
    }
    if (!drift || drift.startSide !== side) {
      drift = { startSide: side, held: 0, side: 0, gap: 0, charge: 0, level: 0, remaining: 0 };
      drifts.set(k, drift);
    }
    drift.held += dt;
    if (drift.held + TIME_EPSILON >= START_TIME) drift.side = side;
    return;
  }

  const turning = side === drift.side && Math.abs(steering) >= HOLD_TURN;
  drift.gap = turning ? 0 : drift.gap + dt;
  if (side === -drift.side && Math.abs(steering) >= HOLD_TURN || drift.gap > (bend === drift.side ? CURVE_GAP : STRAIGHT_GAP) + TIME_EPSILON) {
    if (!drift.level) {
      drifts.delete(k);
      return;
    }
    drift.remaining = BOOST_TIMES[drift.level - 1];
    return { released: true };
  }
  if (!turning || bend !== drift.side || drift.level === LEVEL_TIMES.length) return;

  const rate = rival ? RIVAL_MIN_RATE + (1 - RIVAL_MIN_RATE) * k.skill ** RIVAL_SKILL_EXPONENT : 1;
  drift.charge += rate * dt;
  if (drift.charge + TIME_EPSILON >= LEVEL_TIMES[drift.level]) return { level: ++drift.level };
}
