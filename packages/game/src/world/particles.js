// Small cubes for turbo, powers, and confetti.
import * as THREE from 'three';
import { createCubes } from '../draw/cubes.js';

const PMAX = 260, SIZE = 0.4, parts = Array.from({ length: PMAX }, () => ({ v: 0, p: new THREE.Vector3(), d: new THREE.Vector3(), t: 1 }));
const cubes = createCubes(PMAX, [SIZE, SIZE, SIZE]);
let next = 0;

export function release(p, color, n, force, life = 0.7, power = false) {
  for (let i = 0; i < n; i++) {
    const x = parts[next];
    x.v = x.t = life * (0.6 + Math.random() * 0.6);
    x.power = power;
    x.p.copy(p);
    x.d.set(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).multiplyScalar(force);
    cubes.paint(next, color);
    next = (next + 1) % PMAX;
  }
}

export function moveParts(dt) {
  cubes.entity.enabled = parts.some((x) => x.v > 0);
  if (!cubes.entity.enabled) return;
  parts.forEach((x, i) => {
    if (x.v > 0) { x.v -= dt; x.d.y -= 14 * dt; x.p.addScaledVector(x.d, dt); }
    cubes.place(i, x.p, Math.max(0, x.v / x.t), x.v * 6, x.v * 8);
  });
  cubes.send();
}

export function clearPowerParticles() {
  parts.forEach((p) => { if (p.power) p.v = 0; });
}
