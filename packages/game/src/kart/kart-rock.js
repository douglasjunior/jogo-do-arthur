// Rock kart with a guitar on the bumper, speakers behind the seat, and studs on the spoiler.
import * as THREE from 'three';
import { box, cylinder, wheelRim, sphere, addMesh } from './parts.js';

const stud = new THREE.ConeGeometry(0.075, 0.2, 10);

// A speaker facing backward.
function speaker(parent, c, x, y, radius) {
  const disc = (partColor, r, coneDepth, z) => {
    const m = addMesh(parent, cylinder, partColor, x, y, z);
    m.scale.set(coneDepth, r, r);
    m.rotation.y = Math.PI / 2;
  };
  disc(0x0c0c10, radius, 0.05, -0.27);
  disc(0x3d404d, radius * 0.78, 0.05, -0.282);
  disc(0x23242c, radius * 0.6, 0.05, -0.292);
  addMesh(parent, sphere, c.hub, x, y, -0.31).scale.set(radius * 0.3, radius * 0.3, 0.05);
  const border = addMesh(parent, wheelRim, c.metal, x, y, -0.29);
  border.scale.set(radius, radius, 0.25);
}

function guitar(parent, c, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.z = 0.1;
  parent.add(g);
  // An angular rock guitar body with four points.
  const shape = new THREE.Shape();
  [[-0.98, 0.42], [-0.42, 0.2], [0.02, 0.44], [-0.06, 0.1], [0.06, -0.06], [0.1, -0.4], [-0.36, -0.22], [-0.8, -0.42], [-0.66, 0]].forEach(([a, b], i) => (i ? shape.lineTo(a, b) : shape.moveTo(a, b)));
  const border = (measure, coneDepth) => new THREE.ExtrudeGeometry(shape, { depth: coneDepth, bevelEnabled: true, bevelSize: measure, bevelThickness: 0.03, bevelSegments: 2 });
  addMesh(g, border(0.055, 0.1), c.metal, 0, 0, -0.02);
  addMesh(g, border(0.02, 0.1), c.graphic, 0, 0, 0.03);
  // Neck, frets, headstock, tuning pegs, pickups, and strings.
  addMesh(g, box(1.5, 0.15, 0.1), 0x5a3520, 0.72, 0.02, 0.16);
  for (let i = 0; i < 9; i++) addMesh(g, box(0.02, 0.15, 0.02), c.metal, 0.28 + i * 0.13, 0.02, 0.215);
  const hand = addMesh(g, box(0.42, 0.25, 0.09), 0x15151b, 1.56, 0.04, 0.15);
  hand.rotation.z = 0.12;
  for (const a of [1.45, 1.57, 1.69]) for (const l of [-1, 1]) addMesh(g, sphere, c.metal, a, 0.04 + l * 0.15, 0.16).scale.setScalar(0.04);
  for (const a of [-0.12, -0.36]) addMesh(g, box(0.1, 0.24, 0.05), 0x15151b, a, 0.02, 0.17);
  addMesh(g, box(0.07, 0.24, 0.06), c.metal, -0.54, 0.02, 0.17);
  for (const b of [-0.045, -0.015, 0.015, 0.045]) addMesh(g, box(2.0, 0.008, 0.008), 0xf4f6fb, 0.46, 0.02 + b, 0.225);
}

export function decorateRockKart(body, h) {
  const c = h.colors;
  guitar(body, c, -0.42, 0.6, 2.2);
  // The amplifier is the most visible part during the race.
  const sound = new THREE.Group();
  sound.position.set(0, 1.3, -1.6);
  body.add(sound);
  addMesh(sound, box(1.46, 1.02, 0.5), 0x24252e, 0, 0, 0);
  for (const y of [-0.49, 0.49]) addMesh(sound, box(1.5, 0.06, 0.54), c.metal, 0, y, 0);
  speaker(sound, c, -0.35, -0.1, 0.29);
  speaker(sound, c, 0.35, -0.1, 0.29);
  addMesh(sound, box(1.3, 0.16, 0.06), 0xe0b24a, 0, 0.34, -0.25);
  for (let i = -3; i <= 3; i++) addMesh(sound, sphere, i === 3 ? 0xff3326 : 0x15151b, i * 0.17, 0.34, -0.29).scale.setScalar(0.045);
  // Chrome exhaust pipes.
  for (const x of [-0.55, 0.55]) {
    const pipe = (partColor, radius, lengthwise, z) => { const m = addMesh(body, cylinder, partColor, x, 0.66, z); m.scale.set(lengthwise, radius, radius); m.rotation.y = Math.PI / 2; };
    pipe(c.metal, 0.17, 0.9, -2);
    pipe(0x15151b, 0.12, 0.02, -2.455);
  }
  // Pointed studs on the spoiler.
  for (let i = -4; i <= 4; i++) addMesh(body, stud, c.metal, i * 0.28, 2.12, -1.7);
}
