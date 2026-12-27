import * as THREE from 'three';
import { addMesh, sphere, hoodShape, capsule, ring, thinRing, smile } from './parts.js';

// Driver made of spheres and capsules.
export function roundDriver(p, head, h) {
  const c = h.colors;
  const oval = (parent, color, x, y, z, l, a, f) => {
    const m = addMesh(parent, sphere, color, x, y, z);
    m.scale.set(l, a, f);
    return m;
  };
  // A vest over the body leaves the shirt showing on the chest.
  oval(p, c.accentDetail, 0, 0.6, 0, 0.6, 0.64, 0.46);
  oval(p, c.clothing, 0, 0.62, 0.2, 0.34, 0.54, 0.32);
  for (const x of [-0.08, 0.08]) {
    const arrow = addMesh(p, capsule, c.accent, x, 0.7, 0.53);
    arrow.scale.setScalar(0.05);
    arrow.rotation.z = Math.sign(x) * 0.75;
  }
  for (const x of [-1, 1]) {
    oval(p, c.clothing, x * 0.56, 0.86, 0.05, 0.22, 0.22, 0.22);
  }
  const collar = addMesh(p, ring, c.accentDetail, 0, 1.12, 0);
  collar.scale.set(0.38, 0.38, 0.5);
  collar.rotation.x = Math.PI / 2;

  // Head.
  oval(head, c.skin, 0, 0, 0, 0.74, 0.7, 0.68);
  oval(head, c.skin, 0, -0.06, 0.69, 0.09, 0.08, 0.08);
  for (const x of [-1, 1]) {
    oval(head, c.skin, x * 0.74, -0.02, 0, 0.13, 0.18, 0.15);
    oval(head, 0x1c1c2e, x * 0.25, 0.06, 0.62, 0.09, 0.135, 0.06);
    oval(head, 0xffffff, x * 0.25 + 0.03, 0.11, 0.675, 0.03, 0.04, 0.02);
  }
  addMesh(head, smile, 0x7a2230, 0, -0.18, 0.62).rotation.x = 0.25;

  // Spiky hair.
  const hair = addMesh(head, hoodShape, c.hair, 0, 0.02, -0.02);
  hair.scale.set(0.79, 0.76, 0.74);
  hair.rotation.x = -0.5;
  for (const [x, z, steering, a] of [[-0.42, 0.05, 0.6, 0.26], [-0.16, 0.12, 0.2, 0.34], [0.14, 0.1, -0.2, 0.36], [0.42, 0.05, -0.6, 0.26], [0, -0.3, 0, 0.3]])
    oval(head, c.hair, x, 0.72 - Math.abs(x) * 0.35, z, 0.17, a, 0.18).rotation.z = steering;

  // Driving goggles on the forehead.
  const strip = addMesh(head, thinRing, 0x37415c, 0, 0.36, -0.02);
  strip.scale.set(0.7, 0.67, 1.1);
  strip.rotation.x = Math.PI / 2;
  for (const x of [-0.24, 0.24]) {
    const lens = new THREE.Group();
    lens.position.set(x, 0.38, 0.62);
    lens.rotation.set(-0.3, x * 0.9, 0);
    head.add(lens);
    addMesh(lens, ring, c.accent, 0, 0, 0.04).scale.set(0.17, 0.17, 0.22);
    oval(lens, 0x9beaff, 0, 0, 0.02, 0.17, 0.17, 0.08);
  }
}
