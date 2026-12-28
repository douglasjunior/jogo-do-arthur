// Velociraptor with a long snout, scaly skin, stripes, claws, and a tail.
import * as THREE from 'three';
import { addMesh, sphere, materialForColor } from './parts.js';
import { scales } from './paintwork.js';
import { tips, claw } from './driver-dino.js';

const IVORY = 0xfff6dc;

export const oval = (parent, partColor, x, y, z, l, a, f) => {
  const m = addMesh(parent, sphere, partColor, x, y, z);
  m.scale.set(l, a, f);
  return m;
};

// A tube follows a curve between of and until (0 to 1) and changes thickness along the way.
export function tube(bend, thickness, fromOffset = 0, until = 1, STEPS = Math.max(3, Math.ceil(22 * (until - fromOffset))), SIDES = 12) {
  const points = Array.from({ length: STEPS + 1 }, (_, i) => bend.getPoint(fromOffset + ((until - fromOffset) * i) / STEPS));
  const segment = new THREE.CatmullRomCurve3(points), geo = new THREE.TubeGeometry(segment, STEPS, 1, SIDES);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= STEPS; i++) {
    const center = segment.getPointAt(i / STEPS), r = thickness(fromOffset + ((until - fromOffset) * i) / STEPS);
    for (let j = 0; j <= SIDES; j++) {
      const n = i * (SIDES + 1) + j;
      v.fromBufferAttribute(p, n).sub(center).multiplyScalar(r).add(center);
      p.setXYZ(n, v.x, v.y, v.z);
      geo.attributes.uv.setXY(n, j / SIDES, i / STEPS); // As on a sphere, so a repeated print keeps its proportions.
    }
  }
  return geo;
}

// Striped tail tapering to its tip.
export function raptorTail(parent, h, path) {
  const c = h.colors, bend = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
  const thickness = (t) => 0.27 * (1 - t) + 0.035;
  addMesh(parent, tube(bend, thickness), c.clothing, 0, 0, 0);
  for (const t of [0.26, 0.38, 0.5, 0.62, 0.74, 0.86]) addMesh(parent, tube(bend, (q) => thickness(q) + 0.008, t, t + 0.055), c.accent, 0, 0, 0);
}

// The snout and the jaw are made of ovals: center, and half of the width, height and depth.
const SNOUT = [[0, 0.19, 0.48, 0.29, 0.36, 0.56], [0, 0.17, 0.86, 0.225, 0.29, 0.25]], JAW = [[0, -0.35, 0.36, 0.27, 0.16, 0.6]];
// The height of the gum at a point of the mouth: the lowest of the snout, or the highest of the jaw.
const gum = (ovals, x, z, side) => side * Math.max(...ovals.map(([, y, cz, l, a, f]) => side * y + a * Math.sqrt(Math.max(0, 1 - (x / l) ** 2 - ((z - cz) / f) ** 2))));
// A row of teeth inside the lips. The roots go into the gum, and every third tooth is a fang.
const ROOT = 0.1, REACH = 1.45; // Meters, and how far back the row goes on each side, in radians.
function row(ovals, count, half, z0, depth, small, fang, side) {
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i / (count - 1)) * 2 - 1) * REACH, x = Math.sin(angle) * half, z = z0 + Math.cos(angle) * depth;
    const size = (i % 3 === 1 ? fang : small) + ROOT;
    return [x, gum(ovals, x, z, side) + side * (size / 2 - ROOT), z, size, side < 0 ? Math.PI : 0];
  });
}
const teeth = tips([...row(SNOUT, 11, 0.16, 0.48, 0.44, 0.1, 0.15, -1), ...row(JAW, 10, 0.16, 0.4, 0.4, 0.08, 0.11, 1)], 0.3);

export function raptorDriver(p, head, h) {
  const c = h.colors;
  // Lean body with a light belly and stripes on the back.
  oval(p, c.clothing, 0, 0.56, -0.02, 0.5, 0.62, 0.45);
  oval(p, c.belly, 0, 0.56, 0.17, 0.33, 0.52, 0.32);
  for (const x of [-1, 1]) {
    oval(p, c.clothing, x * 0.5, 0.86, 0.03, 0.2, 0.2, 0.2);
    for (const y of [0.4, 0.62, 0.84]) oval(p, c.accent, x * 0.38, y, -0.12, 0.12, 0.04, 0.24).rotation.z = x * 0.5;
  }

  // The neck moves with the head.
  const neck = new THREE.CatmullRomCurve3([[0, -0.78, -0.08], [0, -0.45, -0.16], [0, 0, -0.1]].map((q) => new THREE.Vector3(...q)));
  addMesh(head, tube(neck, (t) => 0.37 - 0.05 * t), c.clothing, 0, 0, 0);
  oval(head, c.belly, 0, -0.5, 0.08, 0.23, 0.36, 0.16);

  // Tall head with a deep snout and strong jaw, wide enough to read from far away.
  const neckAndHead = head;
  head = new THREE.Group();
  head.scale.set(1.24, 1.04, 1);
  neckAndHead.add(head);
  oval(head, c.clothing, 0, 0.2, -0.02, 0.42, 0.52, 0.48);
  for (const part of SNOUT) oval(head, c.clothing, ...part);
  oval(head, 0x7a2230, 0, -0.17, 0.32, 0.135, 0.17, 0.46);
  for (const part of JAW) oval(head, c.clothing, ...part);
  oval(head, c.belly, 0, -0.41, 0.38, 0.235, 0.14, 0.56);
  addMesh(head, teeth, IVORY, 0, 0, 0);

  for (const x of [-1, 1]) {
    // A pronounced cheek and raised mouth corner make the raptor look like it is laughing.
    oval(head, c.clothing, x * 0.31, -0.06, 0.04, 0.13, 0.32, 0.27);
    oval(head, 0x7a2230, x * 0.3, -0.06, 0.29, 0.05, 0.04, 0.13).rotation.x = 0.6;
    oval(head, 0x2b2233, x * 0.125, 0.3, 1.04, 0.035, 0.05, 0.04);
    // Bony ridge from the eye to the nose.
    oval(head, c.clothing, x * 0.15, 0.46, 0.56, 0.075, 0.075, 0.4).rotation.x = 0.16;
    // Alert eyes with slanted lids.
    oval(head, c.clothing, x * 0.29, 0.44, 0.24, 0.18, 0.2, 0.22);
    oval(head, c.eyes, x * 0.33, 0.43, 0.34, 0.14, 0.165, 0.145);
    oval(head, 0x1c1c2e, x * 0.345, 0.43, 0.465, 0.042, 0.115, 0.035);
    oval(head, 0xffffff, x * 0.345 + 0.03, 0.485, 0.492, 0.026, 0.032, 0.014);
    oval(head, c.accent, x * 0.31, 0.57, 0.32, 0.18, 0.06, 0.2).rotation.z = x * 0.42;
    // Stripes on the cheeks.
    for (const y of [0.08, 0.26]) oval(head, c.accent, x * 0.385, y, -0.14, 0.05, 0.035, 0.19);
  }

  // Dark stripes from the crown down to the nape.
  for (const [y, z, l] of [[0.66, -0.16, 0.16], [0.5, -0.36, 0.2], [0.24, -0.47, 0.21], [-0.06, -0.48, 0.19], [-0.36, -0.47, 0.17]])
    oval(head, c.accent, 0, y, z, l, 0.045, 0.07).rotation.x = -0.6;
}

// Three claws on the foot, including the distinctive big raised raptor claw.
export function raptorFoot(parent, h, x, y, z) {
  oval(parent, h.colors.accentDetail, x, y, z, 0.22, 0.16, 0.34);
  for (const side of [-1, 0, 1]) addMesh(parent, claw, h.colors.claw, x + side * 0.13, y - 0.02, z + 0.27);
  const large = addMesh(parent, claw, h.colors.claw, x - Math.sign(x) * 0.09, y + 0.14, z + 0.1);
  large.scale.setScalar(1.35);
  large.rotation.x = -0.8;
}

// Curved claws on the ends of the bumper.
export function bumperClaws(body, h) {
  for (const x of [-1, -0.72, -0.44, 0.44, 0.72, 1]) addMesh(body, claw, IVORY, x, 0.6, 2.14).scale.set(1.25, 1.25, 1.35);
}

// Use scales in place of plain skin color.
export function applyScaleTexture(group, h) {
  for (const fillColor of [h.colors.clothing, h.colors.accentDetail]) {
    const smooth = materialForColor(fillColor), skin = scales(fillColor);
    group.traverse((m) => { if (m.material === smooth) m.material = skin; });
  }
}
