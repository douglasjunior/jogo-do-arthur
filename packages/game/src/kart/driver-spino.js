// Spinosaurus with a large back sail, long crocodile-like snout, scales, claws, and a tail.
import * as THREE from 'three';
import { addMesh } from './parts.js';
import { scales } from './paintwork.js';
import { tips } from './driver-dino.js';
import { oval, tube } from './driver-raptor.js';
import { slices, mesh } from './driver-ptero.js';

const IVORY = 0xfff6dc, MOUTH = 0x7a2230;

// The sail membrane stretches between spines that fan out from the back.
// Each spine gives the height and depth of its root and tip.
const FOLD = 0.2; // Spines lean to alternating sides, so the sail also has a shape when seen from behind.
const lean = (i) => (i % 2 ? 1 : -1) * FOLD;
const SAIL = [[1.02, -0.3, 1.9, -0.6], [1.06, -0.4, 2.75, -0.8], [1.1, -0.52, 3.32, -1.12], [1.12, -0.66, 3.42, -1.54], [1.13, -0.8, 3.08, -1.98], [1.14, -0.92, 2.4, -2.26], [1.14, -1, 1.6, -2.22]];
export function sailOnBack(p, h, descends = 0) {
  const BETWEEN = 5, HIGH = 8, n = SAIL.length - 1, points = [], colors = [], faces = [], c = h.colors;
  const low = new THREE.Color(c.clothing), middle = new THREE.Color(c.sail), top = new THREE.Color(c.sailTip), pitch = new THREE.Color();
  for (let i = 0; i <= n * BETWEEN; i++) {
    const d = Math.min(n - 1, Math.floor(i / BETWEEN)), f = i / BETWEEN - d;
    const [y0, z0, y1, z1] = SAIL[d].map((v, k) => v + (SAIL[d + 1][k] - v) * f);
    for (let j = 0; j <= HIGH; j++) {
      const v = (j / HIGH) * (1 - 0.1 * Math.sin(f * Math.PI)); // The edge dips slightly between spines.
      points.push((lean(d) + (lean(d + 1) - lean(d)) * f) * v, y0 + (y1 - y0) * v - descends, z0 + (z1 - z0) * v);
      if (v < 0.5) pitch.copy(low).lerp(middle, v * 2); else pitch.copy(middle).lerp(top, (v - 0.5) * 2);
      colors.push(pitch.r, pitch.g, pitch.b);
      if (i < n * BETWEEN && j < HIGH) { const q = i * (HIGH + 1) + j; faces.push(q, q + 1, q + HIGH + 1, q + 1, q + HIGH + 2, q + HIGH + 1); }
    }
  }
  mesh(p, points, colors, faces);
  for (const [i, [y0, z0, y1, z1]] of SAIL.entries()) {
    const bend = new THREE.LineCurve3(new THREE.Vector3(0, y0 - descends, z0), new THREE.Vector3(lean(i) * 1.04, y0 + (y1 - y0) * 1.04 - descends, z0 + (z1 - z0) * 1.04));
    addMesh(p, tube(new THREE.CatmullRomCurve3(bend.getPoints(3)), (t) => 0.075 * (1 - t * 0.6), 0, 1, 4, 7), c.accent, 0, 0, 0);
  }
}

// Snout and jaw slices give [depth, bottom, top, half width].
const SNOUT = [[0, -0.06, 0.5, 0.37], [0.4, -0.05, 0.48, 0.31], [0.8, -0.03, 0.34, 0.2], [1.2, 0.01, 0.26, 0.14], [1.42, 0.02, 0.24, 0.13], [1.68, -0.06, 0.27, 0.17], [1.9, -0.05, 0.19, 0.12], [1.99, 0.03, 0.1, 0.01]];
const JAW = [[0, -0.48, -0.16, 0.34], [0.45, -0.45, -0.21, 0.26], [0.9, -0.4, -0.22, 0.165], [1.3, -0.38, -0.22, 0.13], [1.62, -0.41, -0.21, 0.155], [1.82, -0.36, -0.22, 0.09], [1.88, -0.3, -0.25, 0.01]];

// Teeth give [depth, exposed length]. The gum hides their roots, and the rear teeth are larger.
const TOP = [[0.42, 0.17], [0.58, 0.18], [0.75, 0.17], [0.92, 0.15], [1.09, 0.13], [1.26, 0.11], [1.5, 0.11], [1.65, 0.12], [1.8, 0.09]];
const BOTTOM = [[0.5, 0.13], [0.665, 0.14], [0.835, 0.13], [1.005, 0.12], [1.175, 0.11], [1.36, 0.1], [1.56, 0.08], [1.7, 0.07]];
const THINNESS = 0.22;
function teeth(bone, list, onTop) {
  return tips(list.flatMap(([z, appears]) => {
    const i = bone.findIndex((f) => f[0] >= z), a = bone[i - 1], b = bone[i], f = (z - a[0]) / (b[0] - a[0]);
    const [, low, high, wide] = a.map((v, k) => v + (b[k] - v) * f);
    const root = 0.3 * (high - low) + 0.02, t = appears + root, x = wide * (onTop ? 0.76 : 0.68) - t * THINNESS;
    return [-1, 1].map((side) => (onTop ? [side * x, low + root - t / 2, z, t, Math.PI] : [side * x, high - root + t / 2, z, t]));
  }), THINNESS);
}
const upperTeeth = teeth(SNOUT, TOP, true), lowerTeeth = teeth(JAW, BOTTOM, false);

export function spinoDriver(p, head, h) {
  const c = h.colors, skin = scales(c.clothing);
  // Stocky body with a light belly and stripes on the back.
  oval(p, c.clothing, 0, 0.66, -0.02, 0.7, 0.8, 0.56);
  oval(p, c.belly, 0, 0.64, 0.22, 0.5, 0.66, 0.4);
  for (const x of [-1, 1]) {
    oval(p, c.clothing, x * 0.68, 1.1, 0.02, 0.31, 0.3, 0.31);
    for (const y of [0.45, 0.72, 0.99]) oval(p, c.accent, x * 0.56, y, -0.14, 0.14, 0.05, 0.28).rotation.z = x * 0.5;
  }

  // The neck moves with the head.
  const neck = new THREE.CatmullRomCurve3([[0, -0.78, -0.08], [0, -0.45, -0.15], [0, 0.02, -0.08]].map((q) => new THREE.Vector3(...q)));
  addMesh(head, tube(neck, (t) => 0.47 - 0.1 * t), c.clothing, 0, 0, 0);
  oval(head, c.belly, 0, -0.52, 0.08, 0.24, 0.36, 0.17);

  // A long, thin crocodile snout with a rounded tip.
  oval(head, c.clothing, 0, 0.14, -0.03, 0.4, 0.42, 0.46);
  slices(head, SNOUT, skin);
  slices(head, [[0.1, -0.27, 0.02, 0.2, MOUTH], [0.7, -0.27, 0.02, 0.07, MOUTH], [1.3, -0.26, 0.05, 0.03, MOUTH], [1.8, -0.26, 0, 0.03, MOUTH]]);
  slices(head, JAW, skin);
  slices(head, [[0.05, -0.52, -0.36, 0.24, c.belly], [0.6, -0.47, -0.35, 0.17, c.belly], [1.2, -0.41, -0.33, 0.08, c.belly], [1.7, -0.42, -0.35, 0.07, c.belly]]);
  addMesh(head, upperTeeth, IVORY, 0, 0, 0);
  addMesh(head, lowerTeeth, IVORY, 0, 0, 0);

  // Small colored crest between the eyes.
  slices(head, [[0.2, 0.42, 0.5, 0.02, c.sail], [0.45, 0.4, 0.7, 0.06, c.sail], [0.7, 0.32, 0.58, 0.05, c.sailTip], [0.95, 0.27, 0.33, 0.01, c.sailTip]]);
  for (const x of [-1, 1]) {
    // The cheek and raised corner of the mouth make the spinosaurus look like it is laughing.
    oval(head, c.clothing, x * 0.3, -0.1, 0.05, 0.13, 0.28, 0.26);
    oval(head, MOUTH, x * 0.29, -0.07, 0.32, 0.045, 0.035, 0.12).rotation.x = 0.6;
    oval(head, 0x2b2233, x * 0.1, 0.25, 1.3, 0.025, 0.03, 0.06);
    // Alert eyes with slanted lids.
    oval(head, c.clothing, x * 0.28, 0.4, 0.22, 0.17, 0.18, 0.21);
    oval(head, c.eyes, x * 0.325, 0.4, 0.31, 0.12, 0.135, 0.125);
    oval(head, 0x1c1c2e, x * 0.34, 0.4, 0.42, 0.03, 0.095, 0.03);
    oval(head, 0xffffff, x * 0.34 + 0.03, 0.445, 0.44, 0.02, 0.024, 0.012);
    oval(head, c.accent, x * 0.3, 0.535, 0.3, 0.17, 0.055, 0.19).rotation.z = x * 0.42;
    for (const y of [0.04, 0.22]) oval(head, c.accent, x * 0.365, y, -0.12, 0.05, 0.035, 0.18);
  }
}
