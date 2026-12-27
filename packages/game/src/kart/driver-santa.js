// Santa has a pom-pom hat, full white beard, round glasses, fur-trimmed coat, and buckled belt.
import * as THREE from 'three';
import { box, ring, addMesh } from './parts.js';
import { oval, tube } from './driver-raptor.js';

const bend = (...points) => new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)));

export function santaDriver(p, head, h) {
  const c = h.colors, FUR = c.fur;
  const wheel = (parent, fillColor, y, l, f, high) => {
    const m = addMesh(parent, ring, fillColor, 0, y, 0);
    m.scale.set(l, f, high);
    m.rotation.x = Math.PI / 2;
    return m;
  };
  // Round coat with fur on the front, collar, and hem.
  oval(p, c.clothing, 0, 0.58, 0, 0.68, 0.7, 0.56);
  for (const x of [-1, 1]) oval(p, c.clothing, x * 0.6, 0.94, 0.02, 0.26, 0.25, 0.26);
  addMesh(p, tube(bend([0, 1.12, 0.36], [0, 0.85, 0.52], [0, 0.55, 0.56], [0, 0.2, 0.49], [0, 0.02, 0.38]), () => 0.09, 0, 1, 14, 10), FUR, 0, 0, 0);
  wheel(p, FUR, 1.16, 0.4, 0.38, 0.5);
  wheel(p, FUR, 0.06, 0.46, 0.38, 0.42);
  // Belt with a gold buckle.
  wheel(p, 0x20202c, 0.42, 0.53, 0.445, 0.42);
  addMesh(p, box(0.38, 0.32, 0.09), c.gold, 0, 0.42, 0.65);
  addMesh(p, box(0.22, 0.17, 0.09), 0x20202c, 0, 0.42, 0.665);

  // Face and white hair.
  oval(head, c.skin, 0, 0, 0.02, 0.7, 0.68, 0.66);
  oval(head, FUR, 0, -0.08, -0.14, 0.74, 0.66, 0.6);
  oval(head, 0xf08a78, 0, -0.04, 0.72, 0.13, 0.115, 0.12);
  for (const x of [-1, 1]) {
    oval(head, c.skin, x * 0.7, 0, 0.04, 0.12, 0.17, 0.14);
    oval(head, 0xf49a8a, x * 0.4, -0.1, 0.5, 0.17, 0.13, 0.14);
    // Friendly eyes, bushy eyebrows, and round glasses.
    oval(head, 0x2a1c18, x * 0.24, 0.11, 0.625, 0.075, 0.1, 0.05);
    oval(head, 0xffffff, x * 0.24 + 0.025, 0.15, 0.67, 0.025, 0.03, 0.015);
    oval(head, FUR, x * 0.25, 0.3, 0.62, 0.18, 0.065, 0.09).rotation.z = -x * 0.2;
    const lens = addMesh(head, new THREE.TorusGeometry(0.17, 0.022, 6, 22), c.gold, x * 0.24, 0.09, 0.71);
    lens.rotation.y = x * 0.2;
    addMesh(head, tube(bend([x * 0.41, 0.1, 0.67], [x * 0.62, 0.1, 0.42], [x * 0.72, 0.08, 0.1]), () => 0.02, 0, 1, 6, 6), c.gold, 0, 0, 0);
  }
  addMesh(head, tube(bend([-0.075, 0.1, 0.73], [0, 0.13, 0.76], [0.075, 0.1, 0.73]), () => 0.02, 0, 1, 6, 6), c.gold, 0, 0, 0);

  // Layers of curls make the beard reach the chest.
  oval(head, FUR, 0, -0.52, 0.26, 0.56, 0.42, 0.4);
  for (const [x, y, z, l, a, f] of [[0.6, -0.22, 0.12, 0.17, 0.32, 0.24], [0.48, -0.5, 0.3, 0.24, 0.27, 0.26], [0.3, -0.74, 0.42, 0.24, 0.26, 0.23], [0.13, -0.92, 0.46, 0.19, 0.24, 0.19]])
    for (const side of [-1, 1]) oval(head, FUR, side * x, y, z, l, a, f).rotation.z = side * 0.25;
  oval(head, FUR, 0, -0.66, 0.5, 0.22, 0.32, 0.2);
  // Smile and mustache with upturned ends.
  oval(head, 0x9c2b34, 0, -0.31, 0.645, 0.13, 0.085, 0.06);
  for (const x of [-1, 1])
    addMesh(head, tube(bend([0, -0.15, 0.71], [x * 0.2, -0.22, 0.72], [x * 0.4, -0.21, 0.61], [x * 0.54, -0.1, 0.5]), (t) => 0.035 + 0.075 * Math.sin((0.25 + t * 0.75) * Math.PI), 0, 1, 14, 10), 0xffffff, 0, 0, 0);

  // Hat slouched to the side.
  const cap = bend([0, 0.42, -0.04], [0, 0.68, -0.06], [0.14, 0.92, -0.12], [0.48, 1.02, -0.2], [0.82, 0.78, -0.24]);
  addMesh(head, tube(cap, (t) => 0.6 * (1 - t) ** 0.8 + 0.1, 0, 1, 22, 20), c.clothing, 0, 0, 0);
  const bar = wheel(head, FUR, 0.42, 0.61, 0.62, 0.62);
  bar.position.z = -0.03;
  bar.rotation.x = Math.PI / 2 - 0.1;
  oval(head, FUR, 0.87, 0.66, -0.25, 0.19, 0.19, 0.19);
}
