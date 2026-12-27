// Shih Tzu with a round head, big eyes, short mustached snout, and long ears,
// plus a tied topknot, caramel paws, and a fluffy tail that curls up.
import * as THREE from 'three';
import { addMesh } from './parts.js';
import { oval, tube } from './driver-raptor.js';

const bend = (points) => new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)));
// A lock of fur bulges in the middle and tapers to a point.
export const hairLock = (parent, fillColor, thick, ...points) =>
  addMesh(parent, tube(bend(points), (t) => thick * (0.12 + 0.88 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) ** 0.7), 0, 1, 9, 8), fillColor, 0, 0, 0);

// The bow has a red back, gold stripe, pink front, and green stone at its center.
function bowLoop(side, tuftLength, innerDepth) {
  const f = new THREE.Shape(), q = (x, y) => [side * x * tuftLength, y * tuftLength];
  f.moveTo(...q(0, -0.05));
  f.quadraticCurveTo(...q(0.16, -0.2), ...q(0.34, -0.23));
  f.quadraticCurveTo(...q(0.41, 0), ...q(0.34, 0.23));
  f.quadraticCurveTo(...q(0.16, 0.2), ...q(0, 0.05));
  return new THREE.ExtrudeGeometry(f, { depth: innerDepth, bevelEnabled: false, curveSegments: 6 });
}
export function loop(parent, h, x, y, z, tuftLength) {
  const c = h.colors, g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(tuftLength);
  parent.add(g);
  for (const l of [-1, 1]) {
    addMesh(g, bowLoop(l, 1.12, 0.05), c.accent, 0, 0, -0.03).rotation.z = l * 0.12;
    addMesh(g, bowLoop(l, 1, 0.06), c.gold, 0, 0, -0.01);
    addMesh(g, bowLoop(l, 0.9, 0.08), c.ribbon, 0, 0, 0);
  }
  oval(g, c.gold, 0, 0, 0.07, 0.09, 0.135, 0.05);
  oval(g, c.stone, 0, 0, 0.095, 0.06, 0.1, 0.05);
  oval(g, 0xffffff, -0.018, 0.04, 0.138, 0.014, 0.022, 0.01);
}

// A plume tail with locks hanging down on both sides.
export function shihTzuTail(p, h, path) {
  const c = h.colors, axis = bend(path);
  addMesh(p, tube(axis, (t) => 0.1 + 0.1 * Math.sin(t * Math.PI), 0, 1, 12, 10), c.clothing, 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = axis.getPoint(0.4 + i * 0.12);
    for (const l of [-1, 1])
      hairLock(p, i % 3 === 1 ? c.honey : c.clothing, 0.15, [a.x, a.y, a.z], [a.x + l * 0.2, a.y + 0.04, a.z - 0.05], [a.x + l * 0.32, a.y - 0.3, a.z - 0.1]);
  }
}

export function shihTzuDriver(p, head, h) {
  const c = h.colors;
  // A fluffy body with a shaggy chest.
  oval(p, c.clothing, 0, 0.55, 0, 0.6, 0.64, 0.5);
  for (const x of [-1, 1]) oval(p, c.clothing, x * 0.54, 0.86, 0.02, 0.25, 0.25, 0.25);
  for (const [x, y] of [[0, 0.98], [-0.2, 0.92], [0.2, 0.92], [-0.1, 0.7], [0.1, 0.7]])
    hairLock(p, c.clothing, 0.14, [x, y + 0.1, 0.34], [x * 1.1, y - 0.08, 0.52], [x * 1.2, y - 0.32, 0.5]);

  // Head and cheeks.
  oval(head, c.clothing, 0, 0, 0, 0.7, 0.66, 0.62);
  for (const x of [-1, 1]) {
    // Caramel shading around big shiny eyes.
    oval(head, c.skin, x * 0.29, -0.01, 0.5, 0.21, 0.23, 0.13);
    oval(head, 0xffffff, x * 0.285, 0.05, 0.565, 0.165, 0.175, 0.1);
    oval(head, 0x17121a, x * 0.27, 0.045, 0.6, 0.142, 0.155, 0.09);
    oval(head, 0xffffff, x * 0.27 + 0.045, 0.1, 0.682, 0.038, 0.045, 0.018);
    oval(head, 0xffffff, x * 0.27 - 0.045, 0.0, 0.683, 0.018, 0.022, 0.012);
  }

  // Caramel beard below a short snout and a mouth with a little tongue.
  for (const [x, to, size] of [[0, 0, 0.62], [-0.13, -0.17, 0.58], [0.13, 0.17, 0.58]])
    hairLock(head, c.skin, 0.13, [x, -0.3, 0.5], [x * 1.2, -0.48, 0.58], [to, -0.2 - size, 0.5]);
  oval(head, 0x3a1c20, 0, -0.33, 0.66, 0.13, 0.09, 0.09);
  oval(head, 0xf08a9a, 0, -0.355, 0.71, 0.08, 0.055, 0.075);
  for (const x of [-1, 1]) oval(head, 0xffffff, x * 0.12, -0.2, 0.64, 0.165, 0.125, 0.14);
  oval(head, 0xffffff, 0, -0.06, 0.6, 0.12, 0.12, 0.12);
  oval(head, 0x1a171c, 0, -0.1, 0.77, 0.115, 0.085, 0.075);
  oval(head, 0x8d8a94, -0.03, -0.055, 0.83, 0.035, 0.016, 0.014);

  for (const x of [-1, 1]) {
    // Long mustache drooping to the sides.
    hairLock(head, 0xffffff, 0.12, [x * 0.06, -0.17, 0.72], [x * 0.24, -0.28, 0.73], [x * 0.33, -0.56, 0.66], [x * 0.3, -0.82, 0.58]);
    hairLock(head, c.clothing, 0.13, [x * 0.12, -0.13, 0.68], [x * 0.38, -0.27, 0.62], [x * 0.48, -0.55, 0.55], [x * 0.46, -0.78, 0.48]);
    hairLock(head, c.honey, 0.12, [x * 0.4, -0.12, 0.5], [x * 0.56, -0.32, 0.42], [x * 0.6, -0.56, 0.38], [x * 0.56, -0.76, 0.34]);
    // Forehead tufts pulled into the bow, with rounded roots.
    for (const [fillColor, r, a, b, z] of [[0xffffff, 0.074, 0.07, 0.12, 0.63], [c.clothing, 0.096, 0.26, 0.24, 0.58], [c.honey, 0.11, 0.5, 0.2, 0.42]]) oval(head, fillColor, x * a, b, z, r, r, r);
    hairLock(head, 0xffffff, 0.1, [x * 0.07, 0.12, 0.63], [x * 0.08, 0.36, 0.58], [x * 0.03, 0.64, 0.36]);
    hairLock(head, c.clothing, 0.13, [x * 0.26, 0.24, 0.58], [x * 0.24, 0.46, 0.48], [x * 0.05, 0.68, 0.28]);
    hairLock(head, c.honey, 0.15, [x * 0.5, 0.2, 0.42], [x * 0.42, 0.48, 0.32], [x * 0.08, 0.7, 0.2]);
    // Long ears hang like curtains of fur.
    for (const [fillColor, thick, z, open, descends] of [[c.clothing, 0.17, 0.26, 0.8, -0.66], [c.honey, 0.18, 0.1, 0.89, -0.76], [c.clothing, 0.18, -0.07, 0.9, -0.72], [c.shadow, 0.17, -0.24, 0.84, -0.64]])
      hairLock(head, fillColor, thick, [x * 0.38, 0.5, z * 0.7], [x * (open - 0.14), 0.28, z], [x * open, -0.2, z * 1.1], [x * (open - 0.03), descends, z * 1.15]);
    // The topknot fans out like a fountain.
    hairLock(head, c.clothing, 0.19, [0, 0.62, 0.2], [x * 0.13, 0.94, 0.16], [x * 0.38, 1, 0.08], [x * 0.62, 0.62, 0.02]);
    hairLock(head, c.honey, 0.19, [0, 0.62, 0.14], [x * 0.09, 1, 0.04], [x * 0.3, 1.04, -0.14], [x * 0.5, 0.62, -0.32]);
  }
  hairLock(head, c.clothing, 0.2, [0, 0.62, 0.16], [0, 1.03, 0.06], [0, 1.06, -0.24], [0, 0.6, -0.54]);
  // Fur at the nape for the view from behind.
  for (const [i, x] of [-0.42, -0.21, 0, 0.21, 0.42].entries())
    hairLock(head, i % 2 ? c.honey : c.clothing, 0.17, [x * 0.6, 0.5, -0.36], [x, 0.1, -0.6], [x * 1.1, -0.35, -0.58], [x * 1.1, -0.68, -0.46]);
  oval(head, c.accent, 0, 0.42, 0.615, 0.055, 0.03, 0.05);
  loop(head, h, 0, 0.7, 0.4, 0.82);
}
