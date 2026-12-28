// Sleigh body with curved sides, gold skis, garlands with bells, and a bag of gifts.
import * as THREE from 'three';
import { box, ring, addMesh, limb } from './parts.js';
import { oval, tube } from './driver-raptor.js';

// Top edge of the side from back to front, as [depth, height].
const BORDER = [[-2.12, 2], [-1.7, 1.72], [-1, 1.46], [-0.2, 1.34], [0.7, 1.34], [1.3, 1.5], [1.72, 1.8]];
const REAR_SPIRAL = [[-2.26, 1.84], [-2.42, 1.88], [-2.45, 2.04], [-2.31, 2.13]];
const FRONT_SPIRAL = [[1.9, 1.88], [2.03, 1.77], [1.98, 1.63], [1.85, 1.65]];
// The bottom curves like a boat hull from front to back.
const BACKDROP = [[1.86, 1.05], [1.72, 0.7], [1.35, 0.47], [0.7, 0.4], [-0.9, 0.4], [-1.5, 0.5], [-1.88, 0.82], [-2.02, 1.3]];
const SKI = [[-2.1, 0.07], [-1, 0.07], [0.6, 0.07], [1.4, 0.07], [1.95, 0.24], [2.25, 0.62], [2.16, 0.98], [1.92, 0.96]];
const line = (x, points) => new THREE.CatmullRomCurve3(points.map(([z, y]) => new THREE.Vector3(x, y, z)));
const toShapePoints = (points) => points.map((q) => new THREE.Vector2(...q));

// Extrude the depth and height outline to a width centered around x = 0.
function extrudeSide(shape, width) {
  return new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 14 }).rotateY(-Math.PI / 2).translate(width / 2, 0, 0);
}
// Green garland hanging between points with a bell at each end.
function garland(body, c, points, dip, to) {
  for (let i = 0; i < points.length; i++) {
    const a = new THREE.Vector3(...points[i]);
    oval(body, c.gold, a.x, a.y, a.z, 0.115, 0.115, 0.115);
    oval(body, 0x5a3a08, a.x + to.x * 0.1, a.y - 0.045, a.z + to.z * 0.1, 0.045, 0.02, 0.045);
    if (i === points.length - 1) break;
    const b = new THREE.Vector3(...points[i + 1]), middle = a.clone().lerp(b, 0.5).addScaledVector(to, 0.04);
    middle.y -= dip;
    addMesh(body, tube(new THREE.CatmullRomCurve3([a, middle, b]), (t) => 0.06 + 0.03 * Math.sin(t * Math.PI), 0, 1, 10, 8), c.bumper, 0, 0, 0);
  }
}

function gift(parent, [x, y, z], size, partColor, ribbon, steering) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.set(0.15, steering, steering * 0.4);
  g.scale.setScalar(size);
  parent.add(g);
  addMesh(g, box(1, 1, 1), partColor, 0, 0, 0);
  addMesh(g, box(1.04, 1.04, 0.2), ribbon, 0, 0, 0);
  addMesh(g, box(0.2, 1.04, 1.04), ribbon, 0, 0, 0);
  for (const l of [-1, 1]) oval(g, ribbon, l * 0.22, 0.62, 0, 0.24, 0.13, 0.12).rotation.z = l * 0.5;
}

export function buildSleigh(body, h) {
  const c = h.colors, side = new THREE.Shape(), hull = new THREE.Shape();
  side.moveTo(...BACKDROP[0]);
  side.splineThru(toShapePoints(BACKDROP.slice(1)));
  side.lineTo(...BORDER[0]);
  side.splineThru(toShapePoints(BORDER.slice(1)));
  hull.moveTo(...BACKDROP[0]);
  hull.splineThru(toShapePoints(BACKDROP.slice(1)));
  addMesh(body, extrudeSide(hull, 2.1), c.kart, 0, 0, 0);
  const lateral = extrudeSide(side, 0.12);
  for (const x of [-1, 1]) {
    const outside = new THREE.Vector3(x, 0, 0);
    addMesh(body, lateral, c.kart, x * 1.08, 0, 0);
    // Gold trim runs around the entire sleigh.
    addMesh(body, tube(line(x * 1.08, [...[...REAR_SPIRAL].reverse(), ...BORDER, ...FRONT_SPIRAL]), () => 0.075, 0, 1, 44, 8), c.gold, 0, 0, 0);
    addMesh(body, tube(line(x * 1.13, BACKDROP), () => 0.045, 0, 1, 24, 6), c.gold, 0, 0, 0);
    garland(body, c, [[x * 1.17, 1.42, -1.62], [x * 1.17, 1.13, -0.6], [x * 1.17, 1.1, 0.45], [x * 1.17, 1.32, 1.4]], 0.26, outside);
    // Each wide ski runs on the ground where the wheels of the other karts do, held by three supports.
    addMesh(body, tube(line(0, SKI), () => 0.07, 0, 1, 40, 10), c.gold, x * 1.34, 0, 0).scale.x = 2.6;
    for (const [z, y] of [SKI[0], SKI.at(-1)]) oval(body, c.gold, x * 1.34, y, z, 0.18, 0.07, 0.07);
    for (const z of [-1.1, 0, 1.1]) limb(body, h, c.gold, [x * 1.08, 0.56, z], [x * 1.34, 0.1, z], 0.08);
  }
  // Fur along the top of the backrest and a garland in front.
  for (let i = -3; i <= 3; i++) oval(body, c.fur, i * 0.26, 1.88, -1.15, 0.19, 0.14, 0.23);
  garland(body, c, [[-1, 0.9, 1.93], [-0.34, 0.68, 1.93], [0.34, 0.68, 1.93], [1, 0.9, 1.93]], 0.1, new THREE.Vector3(0, 0, 1));

  // The full sack leaves some presents peeking out.
  oval(body, c.sack, 0, 1.32, -1.85, 0.8, 0.62, 0.52);
  oval(body, c.sack, 0, 1.75, -1.82, 0.62, 0.4, 0.42);
  const mouth = addMesh(body, ring, c.sack, 0, 2.02, -1.82);
  mouth.scale.set(0.46, 0.32, 0.4);
  mouth.rotation.x = Math.PI / 2;
  gift(body, [-0.27, 2.2, -1.8], 0.42, 0x2fa84f, 0xffffff, 0.3);
  gift(body, [0.26, 2.17, -1.86], 0.38, 0x3a86ff, 0xffd23f, -0.4);
}
