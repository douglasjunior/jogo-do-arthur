// An astronaut in a padded white suit with a round helmet. The mirrored visor hides the face.
import * as THREE from 'three';
import { box, ring, cylinder, sphere, addMesh } from './parts.js';
import { oval, tube } from './driver-raptor.js';
import { bend } from './face.js';
import { emblem } from './emblem.js';

const HELMET = { x: 0.8, y: 0.76, z: 0.77 };
const PADDING = 0xd8ddea, FRAME = 0x8d9ab8, GRAY = 0xaab4cc;

// A point on the helmet. Yaw turns from the front toward the side and pitch rises from the middle.
const onHelmet = (yaw, pitch, lift) => new THREE.Vector3(
  Math.sin(yaw) * Math.cos(pitch) * HELMET.x, Math.sin(pitch) * HELMET.y, Math.cos(yaw) * Math.cos(pitch) * HELMET.z,
).multiplyScalar(lift);

// A rounded rectangle wrapped around the helmet. A higher `square` gives flatter sides.
const outline = (a, { yaw, pitch, wide, high, square }) => {
  const c = Math.cos(a), s = Math.sin(a), round = (v) => Math.sign(v) * Math.abs(v) ** (2 / square);
  return [yaw + round(c) * wide, pitch + round(s) * high];
};
function helmetPatch(shape, lift) {
  const SPOKES = 36, BANDS = 6, points = [], faces = [];
  // Spokes share their first and last vertices, so the lighting has no seam.
  for (let i = 0; i <= BANDS; i++)
    for (let j = 0; j < SPOKES; j++) {
      const [yaw, pitch] = outline((j / SPOKES) * Math.PI * 2, shape), t = i / BANDS;
      points.push(...onHelmet(shape.yaw + (yaw - shape.yaw) * t, shape.pitch + (pitch - shape.pitch) * t, lift));
      if (i < BANDS) { const n = i * SPOKES + j, next = i * SPOKES + ((j + 1) % SPOKES); faces.push(n, n + SPOKES, next, next, n + SPOKES, next + SPOKES); }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

const VISOR = { yaw: 0, pitch: -0.03, wide: 0.98, high: 0.6, square: 3 };
const visorGeometry = helmetPatch(VISOR, 1.016);
const shineGeometry = helmetPatch({ yaw: -0.46, pitch: 0.26, wide: 0.24, high: 0.14, square: 2 }, 1.033);
const glintGeometry = helmetPatch({ yaw: -0.12, pitch: 0.38, wide: 0.07, high: 0.05, square: 2 }, 1.035);
const lowGlintGeometry = helmetPatch({ yaw: 0.56, pitch: -0.3, wide: 0.08, high: 0.09, square: 2 }, 1.035);
const frameGeometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => onHelmet(...outline((i / 40) * Math.PI * 2, VISOR), 1.018)), true), 56, 0.05, 8, true);
// A stripe runs from above the visor to the nape, where the race camera sees it.
const stripeGeometry = tube(bend(...[0.6, 1.1, 1.57, 2.1, 2.6, 3.1, 3.55].map((a) => [0, Math.sin(a) * HELMET.y * 1.008, Math.cos(a) * HELMET.z * 1.008])), () => 0.055, 0, 1, 24, 8);

// The life-support pack sits in the same place seated and standing. In the kart it sinks into the backrest, which also hides its crest.
export function lifePack(p, h) {
  const c = h.colors, y = 0.72, z = -0.56;
  addMesh(p, box(0.86, 0.6, 0.34), c.clothing, 0, y, z);
  addMesh(p, box(0.62, 0.36, 0.08), GRAY, 0, y - 0.04, z - 0.18);
  emblem(p, 0.26, 0, y - 0.03, z - 0.24).rotation.y = Math.PI;
  for (const x of [-1, 1]) {
    addMesh(p, sphere, c.joint, x * 0.31, y + 0.31, z).scale.set(0.11, 0.09, 0.11);
    const tank = addMesh(p, cylinder, c.trim, x * 0.48, y - 0.03, z);
    tank.scale.set(0.46, 0.11, 0.11);
    tank.rotation.z = Math.PI / 2;
    for (const end of [-0.26, 0.2]) addMesh(p, sphere, c.trim, x * 0.48, y + end, z).scale.set(0.11, 0.09, 0.11);
  }
}

export function astronautDriver(p, head, h) {
  const c = h.colors;
  const band = (partColor, y, wide, deep, thick) => {
    const m = addMesh(p, ring, partColor, 0, y, 0);
    m.scale.set(wide, deep, thick);
    m.rotation.x = Math.PI / 2;
  };
  // Puffy torso with quilted seams and a belt.
  oval(p, c.clothing, 0, 0.62, 0, 0.57, 0.62, 0.45);
  oval(p, c.clothing, 0, 0.16, 0, 0.53, 0.28, 0.45);
  for (const x of [-1, 1]) oval(p, c.clothing, x * 0.53, 0.9, 0, 0.25, 0.23, 0.26);
  band(c.joint, 0.27, 0.49, 0.4, 0.17);
  band(PADDING, 0.93, 0.47, 0.375, 0.09);
  // Neck ring that locks the helmet to the suit.
  band(c.joint, 1.07, 0.42, 0.4, 0.3);
  emblem(p, 0.3, 0.2, 0.75, 0.47).rotation.set(-0.12, 0.3, 0);
  // Chest pack with three buttons.
  addMesh(p, box(0.52, 0.27, 0.16), GRAY, -0.08, 0.46, 0.45);
  [0xff4d4d, 0xffd23f, 0x3ddc6a].forEach((color, i) => addMesh(p, sphere, color, -0.23 + i * 0.15, 0.46, 0.535).scale.set(0.052, 0.052, 0.04));

  // Helmet.
  oval(head, c.clothing, 0, 0, 0, HELMET.x, HELMET.y, HELMET.z);
  addMesh(head, visorGeometry, c.visor, 0, 0, 0);
  addMesh(head, shineGeometry, 0xfff3bd, 0, 0, 0);
  addMesh(head, glintGeometry, 0xffffff, 0, 0, 0);
  addMesh(head, lowGlintGeometry, 0xffe08a, 0, 0, 0);
  addMesh(head, frameGeometry, FRAME, 0, 0, 0);
  addMesh(head, stripeGeometry, c.joint, 0, 0, 0);
  addMesh(head, sphere, c.joint, 0, Math.sin(3.55) * HELMET.y, Math.cos(3.55) * HELMET.z).scale.setScalar(0.06);
  // Round pods over the ears.
  for (const x of [-1, 1]) {
    addMesh(head, cylinder, c.joint, x * 0.77, -0.08, -0.08).scale.set(0.12, 0.21, 0.21);
    addMesh(head, cylinder, c.clothing, x * 0.815, -0.08, -0.08).scale.set(0.12, 0.155, 0.155);
    addMesh(head, sphere, c.trim, x * 0.875, -0.08, -0.08).scale.set(0.05, 0.085, 0.085);
  }
  // A headlamp on one side and a short antenna on the other.
  addMesh(head, box(0.22, 0.2, 0.32), GRAY, 0.73, 0.33, 0.1);
  addMesh(head, sphere, c.joint, 0.74, 0.33, 0.26).scale.set(0.11, 0.11, 0.05);
  addMesh(head, sphere, 0xfffbd0, 0.74, 0.33, 0.295).scale.set(0.075, 0.075, 0.045);
  const antenna = addMesh(head, cylinder, FRAME, -0.82, 0.3, -0.12);
  antenna.scale.set(0.6, 0.028, 0.028);
  antenna.rotation.z = Math.PI / 2 + 0.16;
  addMesh(head, sphere, c.joint, -0.87, 0.62, -0.12).scale.setScalar(0.085);
}
