// What turns the shared kart into each hero's kart: the bumper, the sides, the exhausts, and above all the back,
// which is what players see during a race. Kits stay close to the shared outline, because every kart
// takes up the same space on the track.
import * as THREE from 'three';
import { box, cylinder, sphere, wheelRim, capsule, addMesh } from './parts.js';
import { claw, tips } from './driver-dino.js';

const IVORY = 0xfff6dc, DARK = 0x1c2036;
const BACK = -1.325; // The rear face of the panel behind the seat.

const oval = (parent, color, x, y, z, ...scale) => { const m = addMesh(parent, sphere, color, x, y, z); m.scale.set(...scale); return m; };
// A round part lying along the kart.
function lengthwise(body, color, x, y, z, radius, length) {
  const m = addMesh(body, cylinder, color, x, y, z);
  m.scale.set(length, radius, radius);
  m.rotation.y = Math.PI / 2;
}
const hoop = (body, color, x, y, z, radius) => addMesh(body, wheelRim, color, x, y, z).scale.setScalar(radius);
function roundExhausts(body, color, rim, radius = 0.21) {
  for (const x of [-0.5, 0.5]) {
    lengthwise(body, color, x, 0.72, -2, radius, 0.7);
    hoop(body, rim, x, 0.72, -2.35, radius);
    lengthwise(body, DARK, x, 0.72, -2.352, radius * 0.82, 0.02);
  }
}
// A flat shape with rounded edges, drawn facing +Z.
function plate(points, depth) {
  return new THREE.ExtrudeGeometry(new THREE.Shape(points.map((q) => new THREE.Vector2(...q))), { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
}

const wingtip = plate([[-0.32, 0], [-0.52, 0.42], [-0.12, 0.3], [0.32, 0]], 0.08).translate(0, 0, -0.04);
const sailFin = plate([[-0.34, 0], [-0.3, 0.34], [-0.16, 0.28], [-0.04, 0.5], [0.1, 0.34], [0.24, 0.42], [0.34, 0]], 0.06);

const KITS = {
  // Arrows from the hero's chest, and round tanks along the sides.
  web(body, c) {
    for (const x of [-0.42, 0, 0.42]) for (const side of [-1, 1]) {
      const m = addMesh(body, capsule, c.accentDetail, x + side * 0.085, 0.57, 2.17);
      m.scale.setScalar(0.055);
      m.rotation.z = side * 0.75;
    }
    for (const x of [-1, 1]) {
      oval(body, c.accentDetail, x * 1.2, 0.56, 1.95, 0.2, 0.27, 0.27);
      lengthwise(body, c.clothing, x * 1.12, 0.5, 0.05, 0.19, 0.9);
      for (const z of [-0.4, 0.5]) oval(body, c.bumper, x * 1.12, 0.5, z, 0.2, 0.2, 0.13);
    }
    roundExhausts(body, c.accentDetail, c.bumper);
  },
  // Everything is a cube, including the treasure chest carried at the back.
  blocks(body, c) {
    for (const [x, size, color] of [[-1.1, 0.5, c.wheel], [-0.55, 0.36, 0x5ff0e6], [0, 0.42, c.wheel], [0.55, 0.36, 0x5ff0e6], [1.1, 0.5, c.wheel]])
      addMesh(body, box(size, size, 0.24), color, x, 0.56, 2.12);
    for (const x of [-1, 1]) for (const [z, color] of [[-0.3, c.bumper], [0.05, c.wheel], [0.4, c.bumper]]) addMesh(body, box(0.3, 0.3, 0.3), color, x * 1.13, 0.46, z);
    const chest = new THREE.Group();
    chest.position.set(0, 1.22, -1.6);
    body.add(chest);
    addMesh(chest, box(1.12, 0.46, 0.56), 0x9a5f2c, 0, -0.12, 0);
    addMesh(chest, box(1.12, 0.28, 0.56), 0xb87636, 0, 0.26, 0);
    addMesh(chest, box(1.16, 0.07, 0.6), 0x4b2d16, 0, 0.115, 0);
    for (const x of [-0.42, 0.42]) addMesh(chest, box(0.13, 0.78, 0.61), c.wheel, x, 0.02, 0);
    addMesh(chest, box(0.22, 0.26, 0.12), c.wheel, 0, 0.1, -0.3);
    addMesh(chest, box(0.08, 0.1, 0.05), 0x4b2d16, 0, 0.08, -0.36);
    for (const x of [-0.55, 0.55]) {
      addMesh(body, box(0.42, 0.42, 0.7), 0x7d8596, x, 0.68, -1.98);
      addMesh(body, box(0.48, 0.48, 0.16), c.bumper, x, 0.68, -2.24);
      addMesh(body, box(0.28, 0.28, 0.06), DARK, x, 0.68, -2.31);
    }
  },
  // Broken eggs hold the exhausts, and the cracked shell rises around the seat.
  egg(body, c) {
    const crack = [];
    for (const x of [-0.9, 0.9]) for (let i = 0; i < 7; i++) crack.push([x, 1.42, -0.95 + i * 0.25, i % 2 ? 0.26 : 0.34]);
    addMesh(body, tips(crack, 0.42), c.kart, 0, 0, 0);
    for (const x of [-0.55, 0.55]) {
      oval(body, c.kart, x, 0.7, -1.86, 0.33, 0.33, 0.36);
      const jagged = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return [x + Math.cos(a) * 0.29, 0.7 + Math.sin(a) * 0.27, -2.25, 0.2, -Math.PI / 2]; });
      addMesh(body, tips(jagged, 0.5), c.kart, 0, 0, 0);
      lengthwise(body, c.accentDetail, x, 0.7, -2.24, 0.25, 0.04);
      lengthwise(body, DARK, x, 0.7, -2.26, 0.2, 0.04);
    }
    for (const [x, y, size] of [[-0.95, 0.5, 0.11], [0.98, 0.62, 0.09], [1, 0.42, 0.06]]) for (const z of [-0.2, 0.35]) oval(body, c.accentDetail, x * 1.06, y, z, 0.05, size, size);
  },
  // Off-road guards over the rear wheels, ending in claws.
  claws(body, c) {
    for (const x of [-1, 1]) {
      addMesh(body, box(0.74, 0.12, 1.15), c.bumper, x * 1.3, 1.31, -1.12);
      const slope = addMesh(body, box(0.74, 0.12, 0.42), c.bumper, x * 1.3, 1.2, -1.82);
      slope.rotation.x = -0.6;
      for (const dx of [-0.22, 0, 0.22]) {
        const m = addMesh(body, claw, IVORY, x * 1.3 + dx, 1.1, -1.94);
        m.rotation.y = Math.PI;
        m.scale.setScalar(1.15);
      }
      lengthwise(body, c.wheel, x * 1.13, 0.46, 0.05, 0.12, 0.95);
    }
    roundExhausts(body, c.bumper, c.wheel, 0.23);
  },
  // A beak for a nose and raised wingtips on the spoiler.
  flight(body, c) {
    const beak = addMesh(body, new THREE.ConeGeometry(1, 1, 20).rotateX(Math.PI / 2), c.beak, 0, 0.6, 2.36);
    beak.scale.set(0.62, 0.3, 0.62);
    for (const x of [-1, 1]) {
      oval(body, DARK, x * 0.2, 0.75, 2.24, 0.05, 0.035, 0.08);
      oval(body, c.clothing, x * 1.18, 0.56, 1.97, 0.22, 0.26, 0.28);
      // The spoiler ends in raised wingtips, low enough to stay clear of the hero's own wings.
      const tip = addMesh(body, wingtip, c.clothing, x * 1.24, 1.98, -1.7);
      tip.rotation.y = -Math.PI / 2;
      lengthwise(body, c.wheel, x * 1.12, 0.52, 0.05, 0.16, 0.9);
    }
    roundExhausts(body, c.wheel, c.clothing, 0.24);
  },
  // Small sails on the spoiler and fins on the sides, as on a swimmer.
  fins(body, c) {
    for (const x of [-0.92, 0.92]) addMesh(body, sailFin, c.sail, x, 2.02, -1.76);
    addMesh(body, sailFin, c.sail, -0.03, 1.15, 1.22).rotation.y = Math.PI / 2; // A crest along the hood.
    for (const x of [-1, 1]) {
      for (const [z, size] of [[0.42, 0.75], [0.05, 0.95], [-0.32, 0.75]]) {
        const m = addMesh(body, new THREE.ConeGeometry(0.26, 0.42, 12), c.sail, x * 1.17, 0.52, z);
        m.scale.set(size, size, size * 0.42);
        m.rotation.z = -x * 1.75;
      }
      oval(body, c.wheel, x * 1.18, 0.56, 1.96, 0.21, 0.28, 0.28);
    }
    roundExhausts(body, c.wheel, c.bumper, 0.23);
  },
  // A soft cushion around the kart, bones for exhausts, and a big paw print at the back.
  paw(body, c) {
    for (const x of [-1, 1]) {
      for (const z of [-0.32, 0.06, 0.44]) oval(body, c.wheel, x * 1.08, 0.5, z, 0.17, 0.2, 0.24);
      oval(body, c.wheel, x * 1.17, 0.56, 1.96, 0.21, 0.28, 0.28);
    }
    oval(body, c.wheel, 0, 1.14, BACK - 0.01, 0.28, 0.2, 0.09);
    for (const [x, y, size] of [[-0.36, 1.3, 0.1], [-0.13, 1.45, 0.11], [0.13, 1.45, 0.11], [0.36, 1.3, 0.1]]) oval(body, c.wheel, x, y, BACK - 0.01, size, size * 1.2, 0.08);
    for (const x of [-0.55, 0.55]) {
      lengthwise(body, IVORY, x, 0.72, -1.95, 0.13, 0.7);
      for (const side of [-1, 1]) oval(body, IVORY, x + side * 0.12, 0.72, -2.3, 0.17, 0.17, 0.16);
    }
  },
};

export function addKit(body, h) { KITS[h.kit]?.(body, h.colors); }
