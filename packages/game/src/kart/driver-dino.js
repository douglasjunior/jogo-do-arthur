// A boy in a T. rex costume, with his face inside the open mouth of the hood.
import * as THREE from 'three';
import { materialForColor, addMesh, sphere, hoodShape, capsule } from './parts.js';
import { surface } from '../look/look.js';

const IVORY = 0xfff6dc, MOUTH = 0x8f2238;
const cone = new THREE.ConeGeometry(1, 1, 8);

// Merge teeth or claws into one piece. Each one gives [x, y, z, size, x rotation, z rotation].
export function tips(list, thickness = 0.42) {
  const parts = list.map(([x, y, z, t, gx = 0, gz = 0]) => {
    const g = cone.toNonIndexed();
    return g.scale(t * thickness, t, t * thickness).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(gx, 0, gz))).translate(x, y, z);
  });
  const geo = new THREE.BufferGeometry();
  for (const name of ['position', 'normal'])
    geo.setAttribute(name, new THREE.Float32BufferAttribute(parts.flatMap((g) => [...g.attributes[name].array]), 3));
  return geo;
}

// The hood is a sphere with a round hole facing +Z so the boy's face shows.
const OPENING = 0.86;
const hood = new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, OPENING, Math.PI - OPENING).rotateX(Math.PI / 2);
const edgeLip = new THREE.TorusGeometry(Math.sin(OPENING), 0.075, 8, 30).translate(0, 0, Math.cos(OPENING));
const lining = surface({ color: MOUTH, side: THREE.BackSide });

const onArc = (n, open, make) => Array.from({ length: n }, (_, i) => make(((i / (n - 1)) * 2 - 1) * open));
// The largest teeth are the fangs.
const UP = [0.15, 0.19, 0.17, 0.29, 0.18, 0.15, 0.18, 0.29, 0.17, 0.19, 0.15], LOW = [0.15, 0.24, 0.15, 0.14, 0.15, 0.24, 0.15];
const upperTeeth = tips(onArc(UP.length, 1.6, (a) => [Math.sin(a) * 0.6, 0, 0.4 + Math.cos(a) * 1.06]).map((d, i) => [d[0], 0.44 - UP[i] / 2, d[2], UP[i], Math.PI]));
const lowerTeeth = tips(onArc(LOW.length, 1.25, (a) => [Math.sin(a) * 0.5, 0, 0.36 + Math.cos(a) * 0.82]).map((d, i) => [d[0], -0.5 + LOW[i] / 2, d[2], LOW[i]]));

// The curved claw starts at the fingertip (+Z) and bends down.
export const claw = new THREE.ConeGeometry(0.085, 0.3, 8, 4).translate(0, 0.15, 0);
{
  const p = claw.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 1.7 * p.getY(i) ** 2);
  claw.rotateX(Math.PI / 2).computeVertexNormals();
}

// Each thick dinosaur finger has a claw. The T. rex has two fingers and the others have three.
export function dinoHand(parent, h, x, y, z) {
  const hand = new THREE.Group();
  hand.position.set(x, y, z);
  parent.add(hand);
  addMesh(hand, sphere, h.colors.accentDetail, 0, 0, 0).scale.set(0.2, 0.19, 0.2);
  for (const lipSide of h.raptor || h.ptero || h.spino ? [-1.25, 0, 1.25] : [-1, 1]) {
    const finger = new THREE.Group();
    finger.position.set(lipSide * 0.1, 0.03, 0.12);
    finger.rotation.set(0.35, lipSide * 0.28, 0);
    hand.add(finger);
    addMesh(finger, sphere, h.colors.accentDetail, 0, 0, 0.06).scale.set(0.1, 0.105, 0.17);
    addMesh(finger, claw, h.colors.claw ?? IVORY, 0, 0.01, 0.17);
  }
  return hand;
}

// Find a point on the skin so the features follow the curve of the face.
const onSkin = (x, y, outside = 0) => new THREE.Vector3(x, y, 0.08 + outside + 0.58 * Math.sqrt(1 - (x / 0.64) ** 2 - ((y + 0.04) / 0.6) ** 2));
const stroke = (points, thickness, outside) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([x, y]) => onSkin(x, y, outside))), 14, thickness, 6);
// A mischievous look with a crooked smile and one slanted eyebrow higher than the other.
const SMILE = [[-0.17, -0.25], [-0.07, -0.305], [0.06, -0.3], [0.17, -0.235], [0.25, -0.13]];
const crookedSmile = stroke(SMILE, 0.027, 0.01);
const dimple = stroke([[0.215, -0.105], [0.255, -0.115], [0.285, -0.15]], 0.017, 0.008);
const eyebrows = [
  stroke([[-0.36, 0.2], [-0.23, 0.185], [-0.09, 0.125]], 0.032, 0.025),
  stroke([[0.09, 0.165], [0.22, 0.25], [0.37, 0.25]], 0.032, 0.025),
];
const smallTooth = tips([[...onSkin(0.12, -0.325, 0.035).toArray(), 0.12, Math.PI]]);

export function dinoDriver(p, head, h) {
  const c = h.colors;
  const oval = (parent, partColor, x, y, z, l, a, f) => {
    const m = addMesh(parent, sphere, partColor, x, y, z);
    m.scale.set(l, a, f);
    return m;
  };
  // Costume body with a light striped belly.
  oval(p, c.clothing, 0, 0.6, 0, 0.6, 0.64, 0.48);
  oval(p, c.belly, 0, 0.58, 0.2, 0.4, 0.53, 0.35);
  for (const [y, l] of [[0.36, 0.09], [0.56, 0.1], [0.76, 0.09]]) {
    const streak = addMesh(p, capsule, c.accent, 0, y, y === 0.56 ? 0.545 : 0.515);
    streak.scale.set(0.022, l, 0.022);
    streak.rotation.z = Math.PI / 2;
  }
  for (const x of [-1, 1]) oval(p, c.clothing, x * 0.56, 0.86, 0.05, 0.22, 0.22, 0.22);

  // The boy's face.
  oval(head, c.skin, 0, -0.04, 0.08, 0.64, 0.6, 0.58);
  oval(head, c.skin, 0, -0.1, 0.67, 0.08, 0.07, 0.07);
  for (const x of [-1, 1]) {
    oval(head, 0xffffff, x * 0.21, 0.01, 0.6, 0.105, 0.115, 0.05);
    // Looking sideways with the eyelid slightly lowered.
    oval(head, 0x1c1c2e, x * 0.21 + 0.03, 0, 0.64, 0.062, 0.085, 0.03);
    oval(head, 0xffffff, x * 0.21 + 0.05, 0.035, 0.668, 0.02, 0.025, 0.012);
    oval(head, c.skin, x * 0.21, x < 0 ? 0.095 : 0.115, 0.605, 0.125, 0.06, 0.075).rotation.z = x * 0.25;
    oval(head, 0xff9d8a, x * 0.38, -0.15, 0.53, 0.085, 0.055, 0.04);
  }
  eyebrows.forEach((geo) => addMesh(head, geo, c.hair, 0, 0, 0));
  addMesh(head, crookedSmile, 0x7a2230, 0, 0, 0);
  addMesh(head, dimple, 0x7a2230, 0, 0, 0);
  addMesh(head, smallTooth, 0xffffff, 0, 0, 0);
  for (const [x, steering] of [[-0.17, 0.5], [0.02, 0.1], [0.2, -0.45]]) oval(head, c.hair, x, 0.36, 0.53, 0.13, 0.15, 0.1).rotation.z = steering;

  // Hood, mouth lining, and rim.
  addMesh(head, hood, c.clothing, 0, 0.03, -0.02).scale.setScalar(0.86);
  const inside = new THREE.Mesh(hood, lining);
  inside.position.set(0, 0.03, -0.02);
  inside.scale.setScalar(0.835);
  head.add(inside);
  addMesh(head, edgeLip, c.clothing, 0, 0.03, -0.02).scale.setScalar(0.86);

  // Snout above the forehead, including the palate, nostrils, and teeth.
  const snout = new THREE.Group();
  snout.position.set(0, -0.03, 0);
  snout.rotation.x = -0.13;
  head.add(snout);
  addMesh(snout, hoodShape, c.clothing, 0, 0.42, 0.38).scale.set(0.72, 0.42, 1.22);
  oval(snout, MOUTH, 0, 0.42, 0.38, 0.69, 0.03, 1.18);
  oval(snout, c.clothing, 0, 0.63, 1.06, 0.42, 0.2, 0.47);
  for (const x of [-1, 1]) {
    oval(snout, c.clothing, x * 0.19, 0.75, 1.32, 0.13, 0.1, 0.15);
    oval(snout, c.accent, x * 0.2, 0.76, 1.44, 0.055, 0.045, 0.04);
    // Wrinkles make the snout look angry.
    for (const [y, z] of [[0.84, 1.02], [0.86, 0.86], [0.88, 0.7]]) oval(snout, c.accentDetail, x * 0.13, y, z, 0.13, 0.035, 0.045).rotation.z = x * 0.45;
    // The scowling brow partly covers the dinosaur's eyes.
    oval(snout, c.clothing, x * 0.42, 0.86, 0.2, 0.25, 0.24, 0.25);
    oval(snout, 0xffd21f, x * 0.45, 0.88, 0.33, 0.165, 0.16, 0.15);
    oval(snout, 0x1c1c2e, x * 0.44, 0.87, 0.46, 0.035, 0.11, 0.04);
    oval(snout, c.accentDetail, x * 0.42, 1, 0.36, 0.25, 0.085, 0.2).rotation.z = x * 0.42;
  }
  addMesh(snout, upperTeeth, IVORY, 0, 0, 0);

  // Dinosaur chin.
  oval(head, c.clothing, 0, -0.61, 0.34, 0.62, 0.17, 0.94);
  oval(head, MOUTH, 0, -0.51, 0.36, 0.53, 0.07, 0.83);
  addMesh(head, lowerTeeth, IVORY, 0, 0, 0);

  // Small spikes on the back of the hood.
  for (const [y, z, t] of [[0.8, -0.44, 0.2], [0.44, -0.76, 0.23], [0.02, -0.88, 0.21], [-0.4, -0.76, 0.17]])
    oval(head, c.accent, 0, y, z, 0.1, t, t);
}

// A toothed mouth on the bumper gives the kart a dinosaur face too.
export function bumperMouth(body) {
  const teeth = [];
  for (let i = 0; i < 9; i++) teeth.push([-0.96 + i * 0.24, 0.63, 2.21, 0.17, Math.PI]);
  for (let i = 0; i < 8; i++) teeth.push([-0.84 + i * 0.24, 0.49, 2.21, 0.15]);
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 0.32), materialForColor(MOUTH));
  mouth.position.set(0, 0.56, 2.182);
  body.add(mouth);
  addMesh(body, tips(teeth), IVORY, 0, 0, 0);
}
