// Rocket kart with two tail fins, two engines, and a laser cannon on each side. The cannons are only decoration.
import * as THREE from 'three';
import { box, cylinder, sphere, wheelRim, addMesh } from './parts.js';
import { emblem } from './emblem.js';

const METAL = 0x4a5270, DARK = 0x1c2036;
// Glows ignore the light so they look lit from any side.
const teal = new THREE.MeshBasicMaterial({ color: 0x6ffff0 }), ember = new THREE.MeshBasicMaterial({ color: 0xff8a1f }), flame = new THREE.MeshBasicMaterial({ color: 0xffe27a });
const bellGeometry = new THREE.CylinderGeometry(0.27, 0.36, 0.42, 24, 1, true).rotateX(Math.PI / 2);
const liningGeometry = bellGeometry.clone().scale(0.9, 0.9, 1);
// The bell is open at the back, so its lining is turned inside out to be seen from there.
liningGeometry.index.array.reverse();
liningGeometry.attributes.normal.array.forEach((v, i, a) => { a[i] = -v; });

// The fin outline as [depth, height], swept back from the hull.
function finGeometry(points, width) {
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.03, bevelSegments: 2 })
    .rotateY(-Math.PI / 2).translate(width / 2, 0, 0);
}
const fin = finGeometry([[-0.95, 0.8], [-1.55, 1.92], [-1.98, 2.08], [-1.9, 0.8]], 0.1);
const finTip = finGeometry([[-1.45, 1.74], [-1.55, 1.92], [-1.98, 2.08], [-1.96, 1.74]], 0.14);

// Cannon parts turned from an outline of [radius, depth], from the thick breech to the thin muzzle.
const turned = (outline) => new THREE.LatheGeometry(outline.map(([r, z]) => new THREE.Vector2(r, z)), 24).rotateX(Math.PI / 2);
const breech = turned([[0, -0.52], [0.2, -0.52], [0.26, -0.44], [0.26, -0.02], [0.24, 0.06], [0.16, 0.28], [0, 0.28]]);
const barrel = turned([[0.15, 0.24], [0.13, 0.5], [0.105, 0.95], [0.07, 1.4]]);

// A cylinder lying along the kart.
function tubePart(parent, partColor, x, y, z, radius, lengthwise) {
  const m = addMesh(parent, cylinder, partColor, x, y, z);
  m.scale.set(lengthwise, radius, radius);
  m.rotation.y = Math.PI / 2;
  return m;
}
const hoop = (parent, partColor, x, y, z, radius) => addMesh(parent, wheelRim, partColor, x, y, z).scale.setScalar(radius);
function glow(parent, material, x, y, z, radius) {
  const m = tubePart(parent, DARK, x, y, z, radius, 0.02);
  m.material = material;
  m.castShadow = false;
}

export function decorateRocketKart(body, h) {
  const c = h.colors;
  for (const x of [-1, 1]) {
    // Tail fins lean outward.
    const tail = new THREE.Group();
    tail.position.x = x * 0.72;
    tail.rotation.z = -x * 0.1;
    body.add(tail);
    addMesh(tail, fin, c.joint, 0, 0, 0);
    addMesh(tail, finTip, c.trim, 0, 0, 0);

    // Engines with an open bell around the warm glow.
    tubePart(body, METAL, x * 0.48, 0.78, -1.92, 0.34, 0.36);
    hoop(body, c.trim, x * 0.48, 0.78, -2.09, 0.33);
    addMesh(body, bellGeometry, METAL, x * 0.48, 0.78, -2.28);
    addMesh(body, liningGeometry, DARK, x * 0.48, 0.78, -2.28);
    hoop(body, c.joint, x * 0.48, 0.78, -2.49, 0.335);
    glow(body, ember, x * 0.48, 0.78, -2.13, 0.27);
    glow(body, flame, x * 0.48, 0.78, -2.16, 0.14);

    // Laser cannons, high enough for the long barrel to pass over the front wheel.
    const cannon = new THREE.Group();
    cannon.position.set(x * 1.33, 1.3, 0);
    body.add(cannon);
    addMesh(body, box(0.36, 0.2, 0.5), METAL, x * 1.14, 1.12, -0.18);
    addMesh(cannon, breech, h.hull[0], 0, 0, 0);
    addMesh(cannon, barrel, METAL, 0, 0, 0);
    tubePart(cannon, DARK, 0, 0, -0.52, 0.17, 0.06);
    for (const [z, radius] of [[-0.34, 0.265], [0.02, 0.245]]) hoop(cannon, c.joint, 0, 0, z, radius);
    hoop(cannon, c.trim, 0, 0, 0.3, 0.16);
    for (const z of [0.62, 0.74, 0.86]) hoop(cannon, h.hull[0], 0, 0, z, 0.115);
    tubePart(cannon, c.joint, 0, 0, 1.46, 0.105, 0.16);
    glow(cannon, teal, 0, 0, 1.545, 0.07);
    // Teal vents on the flanks ahead of the rear wheels.
    for (let i = 0; i < 3; i++) addMesh(body, box(0.05, 0.09, 0.36), c.trim, x * 1.06, 0.48 + i * 0.13, -0.1);
  }
  // Rounded nose on the bumper.
  addMesh(body, sphere, c.trim, 0, 0.6, 2.08).scale.set(0.5, 0.29, 0.28);
  hoop(body, h.hull[0], 0, 0.6, 2.27, 0.17);
  // The crest lies on the hood and faces backward behind the seat.
  emblem(body, 0.82, 0, 1.2, 1.24).rotation.x = -Math.PI / 2;
  emblem(body, 0.62, 0, 1.38, -1.35).rotation.y = Math.PI;
  // A service hatch bridges the tail between the engines.
  addMesh(body, box(0.5, 0.3, 0.12), METAL, 0, 0.78, -1.76);
  for (const [i, color] of [0xff4d4d, 0xffd23f, 0x3ddc6a].entries()) addMesh(body, sphere, color, (i - 1) * 0.13, 0.78, -1.83).scale.setScalar(0.042);
}
