// The tires slip when a kart turns as hard as it can at high speed. It is only for show: every device works it out for all karts.
import { CURB_WIDTH, ROAD_HALF_WIDTH } from '../world/tracks.js';
import { STEERING_RATE, smooth, topSpeed } from '../util.js';

const FAST = 0.7; // Of the hero's top speed.
const HARD_TURN = 0.9, EASED_TURN = 0.6; // From 0 to 1. Once slipping, the tires only grip again with a gentler turn.
const PATIENCE = 0.12; // Seconds of hard turning before the tires slip, so that a quick correction stays silent.
const RIVAL_TURN = 0.47 * STEERING_RATE; // Radians per second. Rivals follow the road, which never turns as sharply as a player can.

const drifts = new WeakMap(); // By kart: how long it has been turning hard, and how much it slips from 0 to 1.
export const driftOf = (k) => drifts.get(k)?.level ?? 0;

// How hard a rival turns to follow the road, from -1 to 1, or 0 when the bend is too gentle for its tires to slip.
export function rivalTurn(k, curvature) {
  const turn = curvature * k.v / RIVAL_TURN;
  return Math.abs(turn) < EASED_TURN ? 0 : Math.max(-1, Math.min(1, turn));
}

// `curvature` is how much the road bends under the kart.
export function updateDrift(k, curvature, dt) {
  if (!drifts.has(k)) drifts.set(k, { held: 0, level: 0 });
  const drift = drifts.get(k), turn = k.human && !k.finished && k.driver !== 'bot' ? Math.abs(k.steering) : Math.abs(rivalTurn(k, curvature));
  const onAsphalt = Math.abs(k.d) < ROAD_HALF_WIDTH + CURB_WIDTH && k.h < 0.3 && !(k.tumble > 0) && !(k.rocket > 0);
  const slipping = onAsphalt && k.v > FAST * topSpeed(k.hero) && turn > (drift.held > PATIENCE ? EASED_TURN : HARD_TURN);
  drift.held = slipping ? drift.held + dt : 0;
  drift.level += ((drift.held > PATIENCE ? 1 : 0) - drift.level) * smooth(slipping ? 16 : 10, dt);
  if (drift.level < 0.02) drift.level = 0;
  return drift.level;
}
