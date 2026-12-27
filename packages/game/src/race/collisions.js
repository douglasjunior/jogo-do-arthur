// Karts shove each other sideways on contact. Steering into the hit makes the shove stronger.
import * as THREE from 'three';
import * as P from '../world/track.js';
import * as S from '../sound/sound.js';
import { smooth } from '../util.js';
import { release } from '../world/particles.js';
import { giantScale } from '../powers/transformations.js';
import { ROCKET_WIDTH } from '../powers/rocket.js';
import { race } from './state.js';

const WIDTH = 2.6, LENGTH = 3.6; // Space occupied by two karts side by side and nose to tail.
const COLLISION_COOLDOWN = 0.3; // Time in seconds before the same pair can collide again.
const middle = new THREE.Vector3();

// Giants and rockets keep their position. A comet only holds its ground against a giant.
const holdsPosition = (k, other) => k.giant > 0 || k.rocket > 0 || (k.comet > 0 && other.giant > 0);
// A shield absorbs most of the shove and pushes the other kart farther.
function knockbackFactor(k, other) {
  const mine = k.shield > 0, its = other.shield > 0;
  return mine === its ? 1 : mine ? 0.3 : 1.5;
}
const size = (k) => (k.rocket > 0 ? ROCKET_WIDTH : giantScale(k));

// From 0 to 1, how much the kart is moving and steering toward the other one. Side is -1 or 1.
function intent(k, side) {
  const going = Math.max(0, Math.sin(k.a) * k.v * side) / 9, turning = Math.max(0, k.steering * side) * 0.35;
  return Math.min(1, going + turning);
}
// The kart steering into a hit moves less and sends the other kart farther.
const collisionImpulse = (otherIntent, myIntent) => Math.max(3, 6 + 11 * otherIntent - 3 * myIntent);

function bump(a, b, side, behind, forward) {
  const va = intent(a, -side), vb = intent(b, side);
  if (!holdsPosition(a, b)) a.knockback = side * (holdsPosition(b, a) ? 15 : collisionImpulse(vb, va) * knockbackFactor(a, b));
  if (!holdsPosition(b, a)) b.knockback = -side * (holdsPosition(a, b) ? 15 : collisionImpulse(va, vb) * knockbackFactor(b, a));
  // A rear-end hit boosts the leading kart and slows the trailing one.
  if (behind && behind.v > forward.v) {
    const difference = behind.v - forward.v;
    if (!holdsPosition(forward, behind)) forward.v += difference * 0.6 * knockbackFactor(forward, behind);
    if (!holdsPosition(behind, forward)) behind.v -= difference * 0.6 * knockbackFactor(behind, forward);
  }
  clash(a, b, Math.max(va, vb));
}
// Sparks and sound where the karts touch. Rivals hitting each other are heard from where they are.
function clash(a, b, force) {
  middle.addVectors(a.m.group.position, b.m.group.position).multiplyScalar(0.5);
  middle.y += 0.8;
  release(middle, 0xffd23f, 5, 9, 0.35);
  release(middle, 0xfffaf0, 4, 7, 0.3);
  if (a.local || b.local) S.sounds.collision(force);
  else S.playFrom(race.locals, a, 'collision', force);
}

// Separate both karts. If one cannot move, move the other by the full amount.
function separate(a, b, side, overlap, dt) {
  const step = overlap * smooth(14, dt), fa = holdsPosition(a, b), fb = holdsPosition(b, a);
  if (fa && fb) return;
  const partA = fb ? 1 : knockbackFactor(a, b) / (knockbackFactor(a, b) + knockbackFactor(b, a)), partB = fa ? 1 : 1 - partA;
  const beforeA = a.d, beforeB = b.d;
  if (!fa) a.d = P.onTrack(a.s, a.d + side * step * partA);
  if (!fb) b.d = P.onTrack(b.s, b.d - side * step * partB);
  // A kart against the wall has no room to move.
  const shortfall = step - Math.abs(a.d - beforeA) - Math.abs(b.d - beforeB);
  if (shortfall > 0 && !fa && !fb) {
    if (Math.abs(a.d) < P.limitAt(a.s, a.d)) a.d = P.onTrack(a.s, a.d + side * shortfall);
    else b.d = P.onTrack(b.s, b.d - side * shortfall);
  }
}

export function handleCollisions(dt) {
  const { karts, powers, clock } = race;
  for (let i = 0; i < karts.length; i++)
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const ds = P.signedTrackDistance(a.s, b.s), dd = a.d - b.d;
      const scale = (size(a) + size(b)) / 2;
      const lateralOverlap = WIDTH * scale - Math.abs(dd), longitudinalOverlap = LENGTH * scale - Math.abs(ds);
      if (lateralOverlap < 0 || longitudinalOverlap < 0 || Math.abs(a.h - b.h) > 1.5 * scale) continue;
      powers.squash(a, b);
      powers.squash(b, a);
      powers.runOver(a, b);
      powers.runOver(b, a);
      if (a.tumble || b.tumble) continue;
      const side = Math.sign(dd) || 1, noseToTail = longitudinalOverlap < lateralOverlap;
      const touched = !(clock - a.collisions.get(b) < COLLISION_COOLDOWN);
      if (touched) a.collisions.set(b, clock);
      // The host decides hits even when both shoves belong to other devices, which move their own karts.
      if (a.driver === 'remote' && b.driver === 'remote') {
        if (touched) clash(a, b, Math.max(intent(a, -side), intent(b, side)));
        continue;
      }
      if (touched) {
        const [forward, behind] = ds > 0 ? [a, b] : [b, a];
        bump(a, b, side, noseToTail && behind, forward);
      }
      separate(a, b, side, lateralOverlap, dt);
    }
}

// A shove makes the kart slide sideways and decays over time.
export function skid(k, dt) {
  if (!k.knockback) return;
  k.d += k.knockback * dt;
  k.knockback *= Math.exp(-4 * dt);
  if (Math.abs(k.d) > P.limitAt(k.s, k.d)) { k.d = P.onTrack(k.s, k.d); k.knockback *= -0.35; } // Bounce off the barrier wall.
  if (Math.abs(k.knockback) < 0.2) k.knockback = 0;
}
