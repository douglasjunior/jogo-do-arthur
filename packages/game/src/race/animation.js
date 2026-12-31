import * as pc from 'playcanvas';
import * as THREE from 'three';
import * as P from '../world/track.js';
import { WHEEL_HEIGHT } from '../util.js';
import { release, releaseDriftParticles } from '../world/particles.js';
import { CELEBRATION_DURATION, giantScale, recoveryScale } from '../powers/transformations.js';
import { puff } from '../world/smoke.js';
import { face, moveTo, turn } from '../draw/turns.js';
import { race } from './state.js';
import { updateDrift } from './drift.js';
import { SPIN, updateBurnout } from './burnout.js';
import { DRIFT_BOOST_COLORS, DRIFT_FLAME, DRIFT_SPARKS, driftLevel, isDriftBoosting } from './drift-boost.js';

const q = P.newFrame(), forward = new THREE.Vector3(), normal = new THREE.Vector3(), turboPosition = new THREE.Vector3();
const tire = new THREE.Vector3(), velocity = new THREE.Vector3(), spot = new pc.Vec3();
const PIVOT = new pc.Vec3(0, 1.5, 0), before = new pc.Vec3(), after = new pc.Vec3();

// Turns the kart head over heels around its middle and lifts it as much as it needs to stay above the ground.
function tumble({ group, position, solids }, remaining, laps, yaw) {
  const progress = 1 - remaining, angle = laps * 2 * Math.PI * progress ** 2 * (3 - 2 * progress);
  group.getRotation().transformVector(PIVOT, before);
  face(group, q.t, yaw, angle);
  group.getRotation().transformVector(PIVOT, after);
  position.x += before.x - after.x; position.y += before.y - after.y; position.z += before.z - after.z;
  moveTo(group, position);

  normal.crossVectors(q.r, q.t).normalize();
  let clearance = 0;
  for (const { e, center, half } of solids) {
    const world = e.getWorldTransform(), m = world.data, along = (k) => Math.abs(normal.x * m[k] + normal.y * m[k + 1] + normal.z * m[k + 2]);
    world.transformPoint(center, spot);
    const middle = normal.x * (spot.x - q.p.x) + normal.y * (spot.y - q.p.y) + normal.z * (spot.z - q.p.z);
    clearance = Math.max(clearance, WHEEL_HEIGHT - middle + along(0) * half.x + along(4) * half.y + along(8) * half.z);
  }
  moveTo(group, position.addScaledVector(normal, clearance));
}

// The driver celebrates after hitting someone, and in the menu when chosen. `passed` and `left` are in seconds.
export function celebrate(kart, passed, left) {
  // Ease the arm up and back down at the ends of the animation.
  const f = left > 0 ? Math.min(1, passed / 0.22, left / 0.22) : 0;
  kart.celebrate(f * f * (3 - 2 * f), passed);
}

// At low speed the wheels roll in step with the road. At higher speeds the real rotation would place
// the spokes and treads near the same spot every few frames, making the wheels look stopped or run backward.
// Above ACCURATE_ROLL_RATE, wheel rotation still increases with speed, just more slowly.
const ACCURATE_ROLL_RATE = 6, EXCESS_ROLL_FACTOR = 0.07; // Radians per second and the fraction of the excess to show.
const MAX_WHEEL_STEP = 0.3; // Less than a third of the gap between spokes, even on a slow device.
function wheelRotation(v, radius, dt) {
  const real = Math.abs(v) / radius, seen = real < ACCURATE_ROLL_RATE ? real : ACCURATE_ROLL_RATE + (real - ACCURATE_ROLL_RATE) * EXCESS_ROLL_FACTOR;
  return Math.sign(v) * Math.min(seen * dt, MAX_WHEEL_STEP);
}

// Smoke comes out from under the two back wheels.
const SMOKE_RATE = 50, BACK_WHEEL = { side: 1.3, back: 1.5 }; // Puffs per second from each wheel, and meters.
function backWheelPosition(world, side) {
  world.transformPoint(spot.set(side * BACK_WHEEL.side, 0.3, -BACK_WHEEL.back), spot);
  return tire.set(spot.x, spot.y, spot.z);
}

function smokeTires(k, level, dt, speed = k.v) {
  const scale = giantScale(k), world = k.m.group.getWorldTransform();
  velocity.copy(forward).multiplyScalar(speed);
  for (const side of [-1, 1]) {
    if (Math.random() > SMOKE_RATE * level * dt) continue;
    puff(backWheelPosition(world, side), velocity, 0.8 * scale);
  }
}

function showDriftBoost(k, dt) {
  const level = driftLevel(k);
  if (!level || race.state === 'paused') return;
  const color = DRIFT_BOOST_COLORS[level - 1];
  velocity.copy(forward).multiplyScalar(k.v);
  if (isDriftBoosting(k)) {
    turboPosition.copy(k.m.position).addScaledVector(forward, -DRIFT_FLAME.back);
    turboPosition.y += DRIFT_FLAME.height;
    releaseDriftParticles(turboPosition, color, DRIFT_FLAME.rate, DRIFT_FLAME, velocity, dt);
  } else {
    const world = k.m.group.getWorldTransform();
    for (const side of [-1, 1])
      releaseDriftParticles(backWheelPosition(world, side), color, DRIFT_SPARKS.rates[level - 1], DRIFT_SPARKS, velocity, dt);
  }
}

// How the body leans on the wheels: back in a turbo, sideways in a turn or a collision, and around when dizzy.
function leanBody(k, squat = 0, shake = 0) {
  turn(k.m.body, (k.turbo > 0 ? -0.09 : 0) - squat, k.dizzy > 0 ? Math.sin(k.dizzy * 22) * 0.35 : 0, k.steering * 0.11 - k.knockback * 0.022 + shake);
}

// The back wheels spin and push the smoke behind them, and the kart shakes while it waits.
const SMOKE_SPEED = -5, SQUAT = 0.035, SHAKE = 0.012; // Meters per second, and radians.
export function burnRubber(k, dt) {
  const level = updateBurnout(k, dt);
  if (!level) return;
  k.m.roll(({ front, y }) => (front ? 0 : wheelRotation(SPIN * level, y, dt)));
  leanBody(k, SQUAT * level, Math.sin(race.clock * 70 + k.id) * SHAKE * level);
  smokeTires(k, level, dt, k.v + SMOKE_SPEED);
}

export function placeKart(k, dt) {
  const { m } = k, { group, position } = m, scale = giantScale(k), shape = recoveryScale(k), width = scale * (1.3 - 0.3 * shape);
  group.setLocalScale(width, scale * (0.25 + 0.75 * shape), width);
  P.frame(k.s, q);
  position.copy(q.p).addScaledVector(q.r, k.d);
  position.y += k.h + WHEEL_HEIGHT + Math.min(0.4, Math.abs(k.knockback) * 0.03);
  if (k.recoveryTimer > 0) position.y += 0.36 * Math.sin(Math.PI * shape);
  forward.copy(q.t).multiplyScalar(Math.cos(k.a)).addScaledVector(q.r, Math.sin(k.a));
  moveTo(group, position);
  // Follow the track's tilt first, then turn on its surface.
  face(group, q.t, -k.a);
  leanBody(k);
  m.steer(k.steering);
  m.roll(({ y }) => wheelRotation(k.v, y, dt));
  if (k.tumble > 0) tumble(m, k.tumble, k.jump.laps, -k.a);
  m.flag(race.state === 'paused' ? 0 : dt, k.v, k.steering);
  celebrate(k.m, CELEBRATION_DURATION - k.celebration, k.celebration);
  const drift = updateDrift(k, q.k, dt);
  if (drift) smokeTires(k, drift, dt);
  showDriftBoost(k, dt);
  if (k.turbo > 0 && race.state !== 'paused') {
    turboPosition.copy(position).addScaledVector(forward, -2.4);
    turboPosition.y += 0.8;
    release(turboPosition, Math.random() < 0.5 ? 0xffd23f : 0xff6a2b, 1, 5, 0.45);
  }
}
