// Chester has a bleached spiky mohawk, a black shirt, and an open mouth as if singing.
import * as THREE from 'three';
import { box, ring, sphere, addMesh } from './parts.js';
import { oval, tube } from './driver-raptor.js';
import { createFace, bend } from './face.js';

const { forward, headGeometry, paintOnFace, eye } = createFace({ wide: 0.59, forehead: 0.66, chin: 0.82, faceDepth: 0.6, nape: 0.58, chinTaper: 0.27 });
const EYE = { x: 0.222, y: 0.05, wide: 0.108, top: 0.078, low: 0.062 };
const spikeGeometry = new THREE.ConeGeometry(1, 1, 9).translate(0, 0.5, 0);
const UP = new THREE.Vector3(0, 1, 0);

export function rockerDriver(p, head, h) {
  const c = h.colors;
  // Black lightning shirt, studded belt, and chain.
  oval(p, c.clothing, 0, 0.62, 0, 0.53, 0.64, 0.4);
  oval(p, c.pants, 0, 0.12, 0, 0.5, 0.24, 0.42);
  for (const x of [-1, 1]) oval(p, c.clothing, x * 0.5, 0.96, 0, 0.22, 0.21, 0.23);
  addMesh(p, tube(bend([0, 1.05, 0], [0, 1.25, 0.02], [0, 1.4, 0.03]), () => 0.19, 0, 1, 6, 14), c.skin, 0, 0, 0);
  const radius = new THREE.Shape([[0.06, 0.25], [-0.15, -0.04], [-0.02, -0.04], [-0.09, -0.27], [0.15, 0.06], [0.02, 0.06], [0.12, 0.25]].map(([a, b]) => new THREE.Vector2(a, b)));
  addMesh(p, new THREE.ExtrudeGeometry(radius, { depth: 0.05, bevelEnabled: false }), c.graphic, 0, 0.72, 0.365).rotation.x = -0.12;
  const belt = addMesh(p, ring, 0x0f0f14, 0, 0.27, 0);
  belt.scale.set(0.42, 0.35, 0.22);
  belt.rotation.x = Math.PI / 2;
  for (let i = -4; i <= 4; i++) { const a = i * 0.3; addMesh(p, sphere, c.metal, Math.sin(a) * 0.545, 0.27, Math.cos(a) * 0.455).scale.setScalar(0.042); }

  // Head shaved at the sides.
  addMesh(head, headGeometry(), c.skin, 0, 0, 0);
  oval(head, c.shaved, 0, 0.17, -0.1, 0.605, 0.525, 0.565);
  oval(head, c.shaved, 0, -0.12, -0.24, 0.5, 0.4, 0.38);
  for (const x of [-1, 1]) {
    const ear = oval(head, c.skin, x * 0.61, -0.06, -0.03, 0.08, 0.18, 0.13);
    ear.rotation.set(0, -x * 0.45, -x * 0.14);
    const inside = oval(head, c.blush, x * 0.648, -0.05, 0.015, 0.042, 0.115, 0.075);
    inside.rotation.set(0, -x * 0.45, -x * 0.14);
    const earPlug = addMesh(head, ring, c.metal, x * 0.655, -0.2, 0.02);
    earPlug.scale.set(0.042, 0.042, 0.05);
    earPlug.rotation.y = x * 1.1;
    eye(head, c, x, EYE);
    // A straight brow gives the singing face some intensity.
    const eyebrow = [[0.085, 0.165], [0.215, 0.225], [0.35, 0.2]].map(([a, b]) => [x * a, b, forward(a, b) + 0.008]);
    addMesh(head, tube(bend(...eyebrow), (t) => 0.031 - 0.016 * t, 0, 1, 10, 6), c.eyebrow, 0, 0, 0);
    oval(head, c.skin, x * 0.052, -0.165, 0.6, 0.038, 0.032, 0.045);
  }
  addMesh(head, tube(bend([0, 0.06, 0.565], [0, -0.04, 0.61], [0, -0.14, 0.645]), (t) => 0.034 + 0.024 * t, 0, 1, 8, 10), c.skin, 0, 0, 0);
  oval(head, c.skin, 0, -0.145, 0.645, 0.06, 0.052, 0.056);
  // Wide-open mouth with upper teeth, tongue, and a lip ring.
  const mouth = (l, top, low, fillColor, clearance) => paintOnFace(head, fillColor, l, (u) => -0.31 + top * Math.sqrt(1 - u * u) * 0.6, (u) => -0.31 - low * Math.sqrt(1 - u * u), clearance);
  mouth(0.2, 0.05, 0.215, c.lip, 0.01);
  mouth(0.17, 0.026, 0.186, 0x4c1420, 0.02);
  paintOnFace(head, 0xffffff, 0.15, (u) => -0.31 + 0.012 * Math.sqrt(1 - u * u), (u) => -0.31 - 0.052 * Math.sqrt(1 - u * u), 0.027);
  paintOnFace(head, 0xe0707c, 0.1, (u) => -0.43 + 0.016 * (1 - u * u), (u) => -0.43 - 0.055 * Math.sqrt(1 - u * u), 0.025);
  const loop = addMesh(head, ring, c.metal, 0, -0.545, forward(0, -0.545) + 0.012);
  loop.scale.set(0.024, 0.032, 0.03);

  // The mohawk fans from forehead to nape with dark roots and nearly white tips.
  const center = new THREE.Vector3(0, 0.1, -0.08), direction = new THREE.Vector3();
  const addHairSpike = (a, side, lengthwise, thick, spikeColor, offset = 0.5) => {
    direction.set(side, Math.cos(a), Math.sin(a)).normalize();
    const m = addMesh(head, spikeGeometry, spikeColor, center.x + direction.x * offset, center.y + direction.y * offset, center.z + direction.z * offset);
    m.quaternion.setFromUnitVectors(UP, direction);
    m.scale.set(thick, lengthwise, thick);
  };
  const N = 11;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), a = 0.85 - t * 2.75, high = 0.62 + 0.24 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.12));
    addHairSpike(a, 0, high, 0.13, i % 2 ? c.hair : c.tip);
    for (const x of [-1, 1]) {
      addHairSpike(a - 0.11, x * 0.2, high * 0.82, 0.115, i % 2 ? c.tip : c.hair, 0.49);
      addHairSpike(a - 0.04, x * 0.27, high * 0.4, 0.12, c.root, 0.47);
    }
  }
}
