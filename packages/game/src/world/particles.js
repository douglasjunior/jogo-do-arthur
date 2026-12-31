// Small cubes for turbo, powers, and confetti.
import * as THREE from 'three';
import { createCubes } from '../draw/cubes.js';

const PMAX = 260, SIZE = 0.4, parts = Array.from({ length: PMAX }, () => ({ v: 0, p: new THREE.Vector3(), d: new THREE.Vector3(), t: 1 }));
const cubes = createCubes(PMAX, [SIZE, SIZE, SIZE]);
let next = 0;

export function release(p, color, n, force, life = 0.7, power = false, size = 1) {
  for (let i = 0; i < n; i++) {
    const x = parts[next];
    x.v = x.t = life * (0.6 + Math.random() * 0.6);
    x.power = power;
    x.size = size;
    x.p.copy(p);
    x.d.set(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).multiplyScalar(force);
    cubes.paint(next, color);
    next = (next + 1) % PMAX;
  }
}

// These fly along with the kart, which would otherwise leave them behind the camera before anyone saw them.
export function releaseDriftParticles(p, color, rate, { force, life, size, follow }, velocity, dt) {
  const n = Math.floor(rate * dt + Math.random()), first = next;
  release(p, color, n, force, life, true, size);
  for (let i = 0; i < n; i++) parts[(first + i) % PMAX].d.addScaledVector(velocity, follow);
}

export function moveParts(dt) {
  cubes.entity.enabled = parts.some((x) => x.v > 0);
  if (!cubes.entity.enabled) return;
  parts.forEach((x, i) => {
    if (x.v > 0) { x.v -= dt; x.d.y -= 14 * dt; x.p.addScaledVector(x.d, dt); }
    cubes.place(i, x.p, x.v > 0 ? x.size * x.v / x.t : 0, x.v * 6, x.v * 8);
  });
  cubes.send();
}

export function clearPowerParticles() {
  parts.forEach((p) => { if (p.power) p.v = 0; });
}
