import * as THREE from 'three';
import * as P from '../world/track.js';
import { WHEEL_HEIGHT } from '../util.js';
import { release } from '../world/particles.js';
import { giantScale, recoveryScale } from '../powers/transformations.js';
import { puff } from '../world/smoke.js';
import { race } from './state.js';
import { updateDrift } from './drift.js';
import { SPIN, updateBurnout } from './burnout.js';
import { CELEBRATION_DURATION } from '../powers/transformations.js';
import { RAISED } from '../kart/arm.js';

const q = P.newFrame(), forward = new THREE.Vector3();
const pivot = new THREE.Vector3(0, 1.5, 0), normal = new THREE.Vector3();
const steering = new THREE.Quaternion(), support = new THREE.Vector3(), turboPosition = new THREE.Vector3();
const tire = new THREE.Vector3(), velocity = new THREE.Vector3();

export function turnKart(g, remaining, laps) {
  const progress = 1 - remaining;
  const angle = laps * 2 * Math.PI * progress ** 2 * (3 - 2 * progress);
  steering.copy(g.quaternion);
  g.rotateX(angle);
  g.position.add(support.copy(pivot).applyQuaternion(steering)).sub(support.copy(pivot).applyQuaternion(g.quaternion));

  // The lowest projection of the kart's parts along the track normal keeps them above the ground.
  normal.crossVectors(q.r, q.t).normalize();
  let clearance = 0;
  g.updateMatrixWorld(true);
  g.traverse((m) => {
    if (!m.isMesh || !m.material.depthWrite) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const e = m.matrixWorld.elements;
    const x = normal.x * e[0] + normal.y * e[1] + normal.z * e[2];
    const y = normal.x * e[4] + normal.y * e[5] + normal.z * e[6];
    const z = normal.x * e[8] + normal.y * e[9] + normal.z * e[10];
    const base = normal.dot(support.set(e[12], e[13], e[14]).sub(q.p));
    for (const { min, max } of m.geometry.userData.boxes ?? [m.geometry.boundingBox]) {
      const height = base + Math.min(x * min.x, x * max.x)
        + Math.min(y * min.y, y * max.y) + Math.min(z * min.z, z * max.z);
      clearance = Math.max(clearance, WHEEL_HEIGHT - height);
    }
  });
  g.position.addScaledVector(normal, clearance);
}

// After hitting someone, the driver raises their right hand and bounces in their seat.
const DRIVER_HEIGHT = 0.78;
function celebrate(k) {
  const m = k.m, celebration = k.celebration > 0, passed = CELEBRATION_DURATION - k.celebration;
  m.celebrationArm.visible = celebration;
  m.rightArm.visible = m.rightHand.visible = !celebration;
  if (m.wings.length) m.wings[0].visible = !celebration; // The right wing follows the arm.
  // Ease the arm up and back down at the ends of the animation.
  const f = celebration ? Math.min(1, passed / 0.22, k.celebration / 0.22) : 0, rise = f * f * (3 - 2 * f);
  m.celebrationArm.rotation.set(-1.2 * (1 - rise), 0, -rise * (RAISED - 0.25 + Math.sin(passed * 17) * 0.35));
  m.celebrationArm.scale.setScalar(1 + rise * 0.4); // Large enough to show beside a driver's head when seen from behind.
  m.head.rotation.z = rise * Math.sin(passed * 10) * 0.17;
  m.driver.position.y = DRIVER_HEIGHT + rise * Math.abs(Math.sin(passed * 8.5)) * 0.3;
  if (celebration && m.wings.length) m.wings[1].rotation.z = rise * Math.sin(passed * 17) * 0.3;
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
function smokeTires(k, level, dt, speed = k.v) {
  const g = k.m.group, scale = giantScale(k);
  velocity.copy(forward).multiplyScalar(speed);
  for (const side of [-1, 1]) {
    if (Math.random() > SMOKE_RATE * level * dt) continue;
    puff(tire.set(side * BACK_WHEEL.side, 0.3, -BACK_WHEEL.back).applyMatrix4(g.matrixWorld), velocity, 0.8 * scale);
  }
}

// The back wheels spin and push the smoke behind them, and the kart shakes while it waits.
const SMOKE_SPEED = -5, SQUAT = 0.035, SHAKE = 0.012; // Meters per second, and radians.
export function burnRubber(k, dt) {
  const level = updateBurnout(k, dt), m = k.m;
  if (!level) return;
  m.wheels.forEach((r) => { if (!m.forward.includes(r.parent)) r.rotation.x += wheelRotation(SPIN * level, r.parent.position.y, dt); });
  m.body.rotation.x -= SQUAT * level;
  m.body.rotation.z += Math.sin(race.clock * 70 + k.id) * SHAKE * level;
  smokeTires(k, level, dt, k.v + SMOKE_SPEED);
}

export function applyPaintwork(k, dt) {
  const m = k.m, g = m.group;
  const kartScale = giantScale(k), shape = recoveryScale(k);
  const width = kartScale * (1.3 - 0.3 * shape);
  g.scale.set(width, kartScale * (0.25 + 0.75 * shape), width);
  P.frame(k.s, q);
  g.position.copy(q.p).addScaledVector(q.r, k.d);
  g.position.y += k.h + WHEEL_HEIGHT;
  g.position.y += Math.min(0.4, Math.abs(k.knockback) * 0.03);
  if (k.recoveryTimer > 0) g.position.y += 0.36 * Math.sin(Math.PI * shape);
  forward.copy(q.t).multiplyScalar(Math.cos(k.a)).addScaledVector(q.r, Math.sin(k.a));
  // Follow the track's tilt first, then turn on its surface.
  g.lookAt(g.position.x + q.t.x, g.position.y + q.t.y, g.position.z + q.t.z);
  g.rotateY(-k.a);
  m.body.rotation.z = k.steering * 0.11 - k.knockback * 0.022; // A collision rocks the kart.
  m.body.rotation.y = k.dizzy > 0 ? Math.sin(k.dizzy * 22) * 0.35 : 0;
  m.body.rotation.x = k.turbo > 0 ? -0.09 : 0;
  m.head.rotation.y = -k.steering * 0.4;
  m.steeringWheel.rotation.z = k.steering * 0.55;
  m.wheels.forEach((r) => { r.rotation.x += wheelRotation(k.v, r.parent.position.y, dt); });
  m.forward.forEach((r) => { r.rotation.y = -k.steering * 0.45; });
  for (const p of g.children)
    if (p.isMesh && !p.material.depthWrite) p.visible = k.tumble <= 0;
  if (k.tumble > 0) turnKart(g, k.tumble, k.jump.laps);
  m.flag(race.state === 'paused' ? 0 : dt, k.v, k.steering);
  celebrate(k);
  const drift = updateDrift(k, q.k, dt);
  if (drift) smokeTires(k, drift, dt);
  if (k.turbo > 0 && race.state !== 'paused') {
    turboPosition.copy(g.position).addScaledVector(forward, -2.4);
    turboPosition.y += 0.8;
    release(turboPosition, Math.random() < 0.5 ? 0xffd23f : 0xff6a2b, 1, 5, 0.45);
  }
}
