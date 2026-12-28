// Pterodactyl with a long beak, swept-back crest, and batlike wings extending from its hands.
import * as THREE from 'three';
import { addMesh } from './parts.js';
import { oval, tube } from './driver-raptor.js';
import { claw } from './driver-dino.js';
import { surface } from '../look/look.js';

const v3 = (q) => new THREE.Vector3(...q);
const painted = surface({ vertexColors: true, side: THREE.DoubleSide });
export function mesh(parent, points, colors, faces, material = painted, uvs) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (uvs) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  parent.add(m);
  return geo;
}

// ---------- Wings ----------
const BETWEEN = 6, RADIUS = 5; // Subdivisions between fingers and from the hand to the wing edge.
const ARC = 0.2; // How far the fingers bend upward.

// Fingers fan out from the hand. The skin stretches between them and back to the body.
// The group pivots around the hand.
function wing(parent, h, hand, tips) {
  const group = new THREE.Group(), m = v3(hand), fingers = tips.map((q) => v3(q).sub(m)), n = fingers.length - 1;
  group.position.copy(m);
  parent.add(group);
  const point = new THREE.Vector3(), edgeLip = new THREE.Vector3(), center = new THREE.Vector3();
  const onFinger = (until, v, target) => { target.copy(until).multiplyScalar(v); target.y += ARC * Math.sin(v * Math.PI); return target; };
  const points = [], colors = [], faces = [];
  const near = new THREE.Color(h.colors.clothing), distant = new THREE.Color(h.colors.wing), pitch = new THREE.Color();
  for (let i = 0; i <= n * BETWEEN; i++) {
    const d = Math.min(n - 1, Math.floor(i / BETWEEN)), f = i / BETWEEN - d, belly = Math.sin(f * Math.PI);
    edgeLip.copy(fingers[d]).lerp(fingers[d + 1], f).lerp(center, 0.3 * belly ** 0.8); // The edge dips between fingers.
    for (let j = 0; j <= RADIUS; j++) {
      const v = j / RADIUS;
      onFinger(edgeLip, v, point);
      point.y -= 0.1 * belly * Math.sin(v * Math.PI);
      points.push(...point.toArray());
      pitch.copy(near).lerp(distant, Math.min(1, v * 1.3));
      colors.push(pitch.r, pitch.g, pitch.b);
      if (i < n * BETWEEN && j < RADIUS) { const q = i * (RADIUS + 1) + j; faces.push(q, q + 1, q + RADIUS + 1, q + 1, q + RADIUS + 2, q + RADIUS + 1); }
    }
  }
  mesh(group, points, colors, faces);
  // The bone at the leading edge of the wing is the thickest.
  oval(group, h.colors.bone, 0, 0, 0, 0.12, 0.12, 0.12);
  fingers.slice(0, n).forEach((until, d) => {
    const bend = new THREE.CatmullRomCurve3(Array.from({ length: 6 }, (_, i) => onFinger(until, (i / 5) * 1.04, new THREE.Vector3())));
    addMesh(group, tube(bend, (t) => (d ? 0.062 : 0.115) * (1 - t * 0.85), 0, 1, 8, 6), h.colors.bone, 0, 0, 0);
  });
  return group;
}

// In the kart, the hand holds the wheel and the wing extends halfway to the side.
export const kartWings = (p, h) => [-1, 1].map((x) => wing(p, h, [x * 0.56, 0.74, 0.7],
  [[x * 2.1, 2.2, -0.1], [x * 2.65, 1.45, -0.75], [x * 2.1, 0.92, -1.1], [x * 1.25, 0.74, -0.95], [x * 0.42, 0.75, -0.4]]));
// Both wings bob gently in sync at a steady rate.
export function flapWings(wings, time) {
  const steering = Math.sin(time * 5) * 0.06;
  wings.forEach((a, i) => { a.rotation.z = i ? steering : -steering; });
}
// Standing, the wing follows the arm. It opens to the side when raised and folds behind the body when lowered.
const OPEN = 2.6; // Rotation of the raised arm.
export function wingOnArm(arm, h, x) {
  const sine = Math.sin(OPEN), cos = Math.cos(OPEN);
  const onArm = ([a, b]) => [x * (a * cos + b * sine), -a * sine + b * cos, -0.3];
  wing(arm, h, [0, -0.78, -0.1], [[1.35, 1.35], [1.95, 0.5], [1.5, -0.2], [0.8, -0.55], [0, -0.45]].map(onArm));
}

// The palm faces the driver and fingers curl around the steering wheel rim.
export function handOnWheel(steeringWheel, h, wingSide, radius) {
  const c = h.colors, LAP = 0.12, END = 1.95; // Finger distance from the rim center and how far it curls around.
  oval(steeringWheel, c.accentDetail, wingSide * (radius + 0.04), 0, -0.16, 0.13, 0.2, 0.11);
  const onRim = (a, y, middle) => new THREE.Vector3(middle + wingSide * LAP * Math.cos(a), y, LAP * Math.sin(a));
  for (const y of [-0.125, 0, 0.125]) {
    const middle = wingSide * Math.sqrt(radius ** 2 - y ** 2);
    const bend = new THREE.CatmullRomCurve3(Array.from({ length: 6 }, (_, i) => onRim(-1.5 + ((END + 1.5) * i) / 5, y, middle)));
    addMesh(steeringWheel, tube(bend, () => 0.058, 0, 1, 8, 8), c.accentDetail, 0, 0, 0);
    const finished = onRim(END, y, middle);
    oval(steeringWheel, c.accentDetail, finished.x, finished.y, finished.z, 0.06, 0.06, 0.06);
    // The claw continues the curve of the finger.
    const nail = addMesh(steeringWheel, claw, c.claw, finished.x, finished.y, finished.z);
    nail.rotation.set(0, Math.atan2(-wingSide * Math.sin(END), Math.cos(END)), (-wingSide * Math.PI) / 2, 'YXZ');
    nail.scale.set(0.6, 0.6, 0.62);
  }
}

// ---------- Head ----------
// Each slice of the long shape gives [z, bottom, top, half width, color]. The top is narrower.
// When skin is supplied, it covers the whole shape and the slice colors are unused.
export function slices(parent, list, skin) {
  const STEPS = 20, SIDES = 14, points = [], colors = [], faces = [], uvs = [];
  const sides = new THREE.CatmullRomCurve3(list.map(([z, b, c]) => new THREE.Vector3(z, b, c)), false, 'centripetal');
  const width = new THREE.CatmullRomCurve3(list.map(([z, , , l]) => new THREE.Vector3(z, l, 0)), false, 'centripetal');
  const tones = list.map((f) => new THREE.Color(f[4] ?? 0xffffff)), pitch = new THREE.Color(), n = list.length - 1;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS, q = sides.getPoint(t), l = Math.max(0, width.getPoint(t).y), d = Math.min(n - 1, Math.floor(t * n));
    pitch.copy(tones[d]).lerp(tones[d + 1], t * n - d);
    for (let j = 0; j <= SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2, high = (Math.sin(a) + 1) / 2;
      points.push(Math.cos(a) * l * (1 - 0.35 * high), q.y + (q.z - q.y) * high, q.x);
      colors.push(pitch.r, pitch.g, pitch.b);
      uvs.push(j / SIDES, t * 1.4);
      if (i < STEPS && j < SIDES) { const k = i * (SIDES + 1) + j; faces.push(k, k + 1, k + SIDES + 1, k + 1, k + SIDES + 2, k + SIDES + 1); }
    }
  }
  mesh(parent, points, colors, faces, skin, uvs);
}

export function pteroDriver(p, head, h) {
  const c = h.colors;
  oval(p, c.clothing, 0, 0.56, -0.02, 0.48, 0.6, 0.43);
  oval(p, c.belly, 0, 0.56, 0.16, 0.34, 0.5, 0.32);
  for (const x of [-1, 1]) oval(p, c.clothing, x * 0.48, 0.88, 0.03, 0.2, 0.2, 0.2);

  // The neck moves with the head.
  const neck = new THREE.CatmullRomCurve3([[0, -0.78, -0.06], [0, -0.45, -0.14], [0, 0, -0.08]].map(v3));
  addMesh(head, tube(neck, () => 0.27), c.clothing, 0, 0, 0);
  oval(head, c.belly, 0, -0.52, 0.06, 0.2, 0.34, 0.15);

  // The long forehead becomes a beak that narrows and curves down a little at the tip.
  const TIP = 0xd98a2b, MOUTH = 0x7a2230;
  oval(head, c.clothing, 0, 0.14, -0.02, 0.42, 0.44, 0.52);
  slices(head, [[0.05, -0.08, 0.52, 0.38, c.clothing], [0.45, -0.06, 0.47, 0.33, c.clothing], [0.8, -0.03, 0.34, 0.24, c.beak],
    [1.25, -0.01, 0.23, 0.155, c.beak], [1.7, -0.04, 0.12, 0.085, c.beak], [2.02, -0.13, -0.02, 0.03, TIP], [2.1, -0.19, -0.16, 0.005, TIP]]);
  slices(head, [[0.1, -0.16, -0.03, 0.3, MOUTH], [0.6, -0.16, -0.02, 0.23, MOUTH], [1.2, -0.14, -0.03, 0.12, MOUTH], [1.6, -0.14, -0.1, 0.03, MOUTH]]);
  slices(head, [[0, -0.36, -0.1, 0.33, c.clothing], [0.4, -0.36, -0.12, 0.29, c.clothing], [0.75, -0.32, -0.13, 0.21, c.beak],
    [1.25, -0.27, -0.15, 0.125, c.beak], [1.7, -0.22, -0.16, 0.05, TIP], [1.86, -0.19, -0.18, 0.005, TIP]]);
  // The bony crest extends the line of the beak backward.
  slices(head, [[0.62, 0.36, 0.42, 0.04, c.clothing], [0.3, 0.35, 0.66, 0.12, c.accent], [-0.2, 0.3, 0.86, 0.14, c.accent],
    [-0.75, 0.52, 1.0, 0.09, c.accent], [-1.3, 0.86, 1.13, 0.045, c.accent], [-1.7, 1.17, 1.21, 0.005, c.accent]]);
  for (const x of [-1, 1]) {
    oval(head, 0x5a2a16, x * 0.125, 0.19, 0.98, 0.02, 0.025, 0.1).rotation.x = 0.2;
    // Alert eyes with slanted lids.
    oval(head, c.clothing, x * 0.28, 0.3, 0.26, 0.17, 0.18, 0.2);
    oval(head, c.eyes, x * 0.33, 0.3, 0.33, 0.115, 0.13, 0.125);
    oval(head, 0x1c1c2e, x * 0.35, 0.3, 0.435, 0.045, 0.09, 0.03);
    oval(head, 0xffffff, x * 0.35 + 0.03, 0.345, 0.455, 0.02, 0.024, 0.012);
    oval(head, c.accent, x * 0.31, 0.43, 0.32, 0.17, 0.055, 0.18).rotation.z = x * 0.38;
  }
}

// A thin foot with three toes.
export function pteroFoot(parent, h, x, y, z, size = 1) {
  oval(parent, h.colors.accentDetail, x, y, z, 0.19 * size, 0.13, 0.28 * size);
  for (const wingSide of [-1, 0, 1]) addMesh(parent, claw, h.colors.claw, x + wingSide * 0.12 * size, y - 0.02, z + 0.2 * size);
}
