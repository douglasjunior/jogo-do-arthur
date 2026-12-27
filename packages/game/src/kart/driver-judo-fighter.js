// Arthur in a white judo uniform and blue belt, with brown bangs, visible ears, and a big smile.
import * as THREE from 'three';
import { box, ring, cylinder, addMesh } from './parts.js';
import { oval, tube } from './driver-raptor.js';
import { hairLock } from './driver-shih-tzu.js';
import { createFace, bend } from './face.js';

const { forward, headGeometry, paintOnFace, eye } = createFace({ wide: 0.63, forehead: 0.68, chin: 0.75, faceDepth: 0.62, nape: 0.6, chinTaper: 0.3 });

// A belt knot with both ends hanging down.
export function beltKnot(parent, fillColor, x, y, z, size) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(size);
  parent.add(g);
  for (const l of [-1, 1]) {
    const tip = addMesh(g, box(0.17, 0.5, 0.05), fillColor, l * 0.17, -0.25, 0.03);
    tip.rotation.set(-0.12, 0, l * 0.42);
    addMesh(g, box(0.24, 0.17, 0.12), fillColor, l * 0.11, 0.01, 0.02).rotation.z = l * 0.25;
  }
  addMesh(g, box(0.18, 0.2, 0.17), fillColor, 0, 0, 0.05);
}

export function judoDriver(p, head, h) {
  const c = h.colors, CLOTH = c.clothing;
  // Jacket, short hem below the belt, crossed collar, and a glimpse of the neck.
  oval(p, CLOTH, 0, 0.6, 0, 0.58, 0.62, 0.46);
  oval(p, CLOTH, 0, 0.14, 0, 0.58, 0.26, 0.48);
  for (const x of [-1, 1]) oval(p, CLOTH, x * 0.54, 0.9, 0, 0.23, 0.22, 0.24);
  oval(p, c.skin, 0, 1.12, 0.04, 0.22, 0.3, 0.23);
  oval(p, c.skin, 0, 0.98, 0.29, 0.17, 0.18, 0.12);
  const collar = (x, z) => addMesh(p, tube(bend([x * 0.24, 1.2, -0.06], [x * 0.27, 1.08, 0.24], [x * 0.1, 0.8, 0.45 + z], [-x * 0.14, 0.56, 0.47 + z], [-x * 0.24, 0.36, 0.42 + z]), () => 0.075, 0, 1, 14, 8), c.collar, 0, 0, 0);
  collar(-1, 0);
  collar(1, 0.035);
  const band = addMesh(p, ring, c.stripe, 0, 0.32, 0);
  band.scale.set(0.47, 0.4, 0.4);
  band.rotation.x = Math.PI / 2;
  beltKnot(p, c.stripe, 0, 0.33, 0.52, 0.9);

  // Head and ears.
  addMesh(head, headGeometry(), c.skin, 0, 0, 0);
  for (const x of [-1, 1]) {
    const ear = oval(head, c.skin, x * 0.655, -0.07, -0.04, 0.085, 0.19, 0.135);
    ear.rotation.set(0, -x * 0.45, -x * 0.14);
    const inside = oval(head, c.blush, x * 0.695, -0.06, 0.005, 0.045, 0.125, 0.08);
    inside.rotation.set(0, -x * 0.45, -x * 0.14);
    const arc = (u) => 0.075 * Math.sqrt(Math.max(0, 1 - u * u));
    paintOnFace(head, c.cheek, 0.105, (u) => -0.2 + arc(u), (u) => -0.2 - arc(u), 0.003, x * 0.36);
    eye(head, c, x);
    const eyebrow = [[0.115, 0.235], [0.225, 0.262], [0.355, 0.2]].map(([a, b]) => [x * a, b, forward(a, b) + 0.006]);
    addMesh(head, tube(bend(...eyebrow), (t) => 0.021 - 0.012 * t, 0, 1, 10, 6), c.eyebrow, 0, 0, 0);
    oval(head, c.skin, x * 0.053, -0.145, 0.615, 0.04, 0.034, 0.045); // Sides of the nose.
  }
  // The nose tapers between the eyes and ends in a slightly upturned tip.
  addMesh(head, tube(bend([0, 0.03, 0.575], [0, -0.05, 0.605], [0, -0.12, 0.645]), (t) => 0.03 + 0.03 * t, 0, 1, 8, 10), c.skin, 0, 0, 0);
  oval(head, c.skin, 0, -0.125, 0.65, 0.066, 0.056, 0.06);
  // A wide smile showing the upper teeth.
  const corners = (u) => -0.345 + 0.05 * u * u, arc = (depth) => (u) => corners(u) - depth * (1 - u * u);
  paintOnFace(head, c.lip, 0.25, (u) => corners(u) + 0.014 * (1 - u ** 4), arc(0.118), 0.012);
  paintOnFace(head, 0x6e1f2b, 0.226, corners, arc(0.102), 0.02);
  paintOnFace(head, 0xffffff, 0.215, (u) => corners(u) - 0.002, arc(0.062), 0.028);
  paintOnFace(head, 0xe9808a, 0.11, (u) => -0.423 + 0.01 * (1 - u * u), (u) => -0.425 - 0.018 * (1 - u * u), 0.026);
  for (const x of [-0.1, -0.05, 0, 0.05, 0.1]) {
    const y = corners(x / 0.215);
    addMesh(head, box(0.005, 0.05, 0.005), 0xd3d6de, x, y - 0.028, forward(x, y - 0.03) + 0.028);
  }

  // Hair has volume at the back and top, with locks brushed forward.
  oval(head, c.hair, 0, 0.17, -0.12, 0.675, 0.63, 0.63);
  oval(head, c.hair, 0, -0.2, -0.3, 0.52, 0.42, 0.37);
  const fringe = [[-0.52, 0.22], [-0.4, 0.27], [-0.26, 0.35], [-0.12, 0.31], [0.02, 0.41], [0.15, 0.33], [0.28, 0.37], [0.41, 0.28], [0.52, 0.22]];
  fringe.forEach(([x, y], i) => {
    const z = Math.max(0.24, forward(x, y));
    hairLock(head, i % 2 ? c.hair : c.hairLock, 0.125, [x * 0.35 + 0.08, 0.82, -0.08], [x * 0.75 + 0.03, 0.77 - x * x * 0.4, 0.25], [x, 0.57 - x * x * 0.3, z - 0.02], [x, y, z + 0.035]);
  });
  for (const x of [-1, 1]) {
    hairLock(head, c.hairLock, 0.14, [x * 0.26, 0.78, -0.14], [x * 0.52, 0.56, 0.02], [x * 0.65, 0.3, 0.08], [x * 0.625, 0.07, 0.12]);
    hairLock(head, c.hair, 0.15, [x * 0.24, 0.8, -0.3], [x * 0.55, 0.52, -0.24], [x * 0.67, 0.18, -0.24], [x * 0.58, -0.26, -0.28]);
    hairLock(head, c.hairLock, 0.15, [x * 0.14, 0.76, -0.4], [x * 0.38, 0.5, -0.66], [x * 0.44, 0.1, -0.68], [x * 0.36, -0.42, -0.56]);
  }
  hairLock(head, c.hair, 0.16, [0, 0.76, -0.4], [0, 0.5, -0.72], [0, 0.05, -0.75], [0, -0.46, -0.6]);
  // A few strands stick up on top.
  for (const [x, a, z] of [[-0.1, 0.94, -0.28], [0.08, 0.98, -0.34], [0.22, 0.91, -0.22]]) hairLock(head, c.hairLock, 0.06, [x * 0.6, 0.74, -0.14], [x, a - 0.06, -0.2], [x * 1.4, a, z]);
}

// The judo collar is a thick cloth strip with two seams along its length.
// It lies flat in its parent's plane so the parent can rotate it in any direction.
function collar(parent, c, [x1, y1], [x2, y2], height) {
  const g = new THREE.Group(), long = Math.hypot(x2 - x1, y2 - y1);
  g.position.set((x1 + x2) / 2, (y1 + y2) / 2, height);
  g.rotation.z = Math.atan2(y2 - y1, x2 - x1);
  parent.add(g);
  addMesh(g, box(long, 0.24, 0.05), c.collar, 0, 0, 0);
  for (const y of [-0.055, 0.055]) addMesh(g, box(long - 0.04, 0.018, 0.012), c.seam, 0, y, 0.024);
}

// Judo kart with a crossed collar behind the seat, a tied blue belt, and bamboo exhausts.
export function decorateJudoKart(body, h) {
  const c = h.colors;
  addMesh(body, box(2.56, 0.17, 0.51), c.stripe, 0, 0.56, 1.95);
  beltKnot(body, c.stripe, 0, 0.57, 2.22, 1.15);
  addMesh(body, box(2.63, 0.19, 0.2), c.stripe, 0, 1.95, -1.7); // Belt stripe on the spoiler.
  addMesh(body, box(2.15, 0.16, 3.55), c.stripe, 0, 0.62, 0); // Belt stripe around the kart.
  // The crossed collar and belt knot sit behind the seat where they are most visible while racing.
  const back = new THREE.Group();
  back.position.set(0, 1.3, -1.335);
  back.rotation.y = Math.PI;
  body.add(back);
  collar(back, c, [0.6, 0.5], [-0.28, -0.2], 0);
  collar(back, c, [-0.6, 0.5], [0.28, -0.2], 0.012);
  addMesh(body, box(1.75, 0.18, 0.42), c.stripe, 0, 1.08, -1.15);
  beltKnot(back, c.stripe, 0, -0.21, 0.09, 0.8);
  for (const x of [-0.55, 0.55]) {
    const pipe = (fillColor, radius, lengthwise, z) => {
      const m = addMesh(body, cylinder, fillColor, x, 0.78, z);
      m.scale.set(lengthwise, radius, radius);
      m.rotation.y = Math.PI / 2;
    };
    pipe(c.bamboo, 0.21, 0.95, -2.05);
    for (const z of [-1.84, -2.17, -2.5]) pipe(c.bambooKnot, 0.235, 0.07, z);
    pipe(0x2a2418, 0.15, 0.02, -2.535);
  }
}
