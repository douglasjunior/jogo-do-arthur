import * as THREE from 'three';
import { shape, SMALL_BALL } from '../workshop.js';
import { GUNMETAL, DARK, STEEL, BONE, RUST, SAND, OLIVE, CONCRETE, RED, AMBER, ENGINE, WARM, tube, hex, block, slope, join } from './stars-kit.js';

// The moon's rock and the outpost's buildings, as shapes to be instanced.

// Low-polygon rounds for the many small things on the ground.
const chip = new THREE.OctahedronGeometry(1, 0), bag = new THREE.SphereGeometry(1, 6, 4);

// A mesa or a cliff: a ragged column of rock in colored strata, one unit across and one tall.
export function mesa(luck, sides = 11) {
  const layers = [[1.25, 0], [1, 0.16], [0.86, 0.22], [0.8, 0.48], [0.9, 0.52], [0.74, 0.72], [0.68, 0.76], [0.6, 1]];
  const strata = [0x7a5444, 0x8e644c, 0x6c4c44, 0x9a7254, 0x72503f, 0xa47c5c, 0x80594a].map((c) => new THREE.Color(c));
  const reach = Array.from({ length: sides }, () => luck.between(0.7, 1.15));
  const rings = layers.map(([r, y]) => reach.map((q, k) => {
    const a = (k / sides) * Math.PI * 2, wide = r * q * luck.between(0.93, 1.07);
    return [Math.cos(a) * wide * 0.5, y + (y > 0 && y < 1 ? luck.between(-0.02, 0.02) : 0), Math.sin(a) * wide * 0.5];
  }));
  const positions = [], colors = [], face = (tint, ...corners) => corners.forEach((c) => { positions.push(...c); colors.push(tint.r, tint.g, tint.b); });
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) {
    const a = rings[i][k], b = rings[i][(k + 1) % sides], c = rings[i + 1][(k + 1) % sides], d = rings[i + 1][k];
    face(strata[i], a, c, b); face(strata[i], a, d, c);
  }
  const top = new THREE.Color(0x8c7260);
  for (let k = 0; k < sides; k++) face(top, [0, 1.02, 0], rings.at(-1)[(k + 1) % sides], rings.at(-1)[k]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

export function boulder(luck) {
  const g = new THREE.IcosahedronGeometry(1, 0), at = g.attributes.position, moved = new Map();
  for (let i = 0; i < at.count; i++) {
    const key = `${at.getX(i).toFixed(2)},${at.getY(i).toFixed(2)},${at.getZ(i).toFixed(2)}`;
    if (!moved.has(key)) moved.set(key, luck.between(0.65, 1.3));
    const k = moved.get(key);
    at.setXYZ(i, at.getX(i) * k, at.getY(i) * k, at.getZ(i) * k);
  }
  return g;
}

// A crater: a broken rim around a scorched floor.
export function crater(luck) {
  const rim = new THREE.TorusGeometry(1, 0.2, 4, 14).rotateX(Math.PI / 2), at = rim.attributes.position;
  for (let i = 0; i < at.count; i++) { const a = Math.atan2(at.getZ(i), at.getX(i)); at.setY(i, at.getY(i) * (0.9 + 0.6 * Math.sin(a * 7) * Math.sin(a * 3 + 1))); }
  return shape([
    { geo: rim, y: 0.03, a: 0.8, tint: 0x8a7364 },
    { geo: new THREE.CircleGeometry(1.45, 14), rx: -Math.PI / 2, y: 0.06, tint: 0x4e433f },
    { geo: new THREE.CircleGeometry(0.86, 14), rx: -Math.PI / 2, y: 0.1, tint: 0x25201f },
    ...Array.from({ length: 5 }, () => { const a = luck() * 6.28, r = luck.between(1.2, 1.7); return { geo: chip, x: Math.cos(a) * r, y: 0.08, z: Math.sin(a) * r, l: luck.between(0.05, 0.14), tint: 0x6a574d }; }),
  ]);
}

// Sloped concrete bunker with a lit firing slit. It faces +Z.
export function bunker() {
  const body = [
    { geo: slope(0.74), y: 2, l: 11, a: 4, p: 9, tint: CONCRETE },
    { geo: slope(0.86), y: 4.4, l: 8.6, a: 0.8, p: 7.2, tint: 0x6f6a62 },
    { y: 2.7, z: 3.95, l: 6, a: 0.9, p: 0.7, tint: DARK }, { y: 3.3, z: 4.15, l: 6.8, a: 0.35, p: 1, tint: CONCRETE },
    { geo: tube, x: -1.6, y: 2.7, z: 4.9, rx: Math.PI / 2, l: 0.13, a: 2, tint: DARK },
    { geo: tube, x: 2.6, y: 5, l: 1.4, a: 0.6, tint: GUNMETAL }, { geo: tube, x: -3, y: 6.6, z: -1.5, l: 0.08, a: 4, tint: STEEL },
    ...[-1, 1].flatMap((x) => [0, 1, 2, 3].map((n) => ({ geo: bag, x: x * (5.4 + (n % 2) * 0.3), y: 0.35 + (n > 1 ? 0.6 : 0), z: 5 - n * 0.9 + (n > 1 ? 1 : 0), l: 0.9, a: 0.45, p: 0.65, tint: SAND }))),
  ];
  const lights = [{ y: 2.72, z: 4.32, l: 5, a: 0.3, p: 0.04, tint: AMBER }, { geo: SMALL_BALL, x: -3, y: 8.7, z: -1.5, l: 0.18, tint: RED }];
  return [shape(body), shape(lights)];
}

// An arched hangar with its blast doors slid half open and a lit hold. It faces +Z.
export function hangar() {
  const arch = (radius, long) => new THREE.CylinderGeometry(radius, radius, long, 16, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
  const body = [
    { geo: arch(11, 18), tint: GUNMETAL },
    ...[-8.8, -4.4, 0, 4.4, 8.8].map((z) => ({ geo: new THREE.TorusGeometry(11.1, 0.32, 4, 20, Math.PI), z, tint: STEEL })),
    { geo: new THREE.CircleGeometry(11, 16, 0, Math.PI), z: -8.9, tint: 0x4c4a48 },
    { y: 0.1, z: 1, l: 22, a: 0.2, p: 22, tint: 0x5c5852 },
    // The frame, the doors and their warning stripes.
    ...[-1, 1].flatMap((x) => [
      { x: x * 11.4, y: 4.4, z: 9.4, l: 2.2, a: 8.8, p: 1.8, tint: CONCRETE },
      { x: x * 7.6, y: 4, z: 9.3, l: 5.6, a: 8, p: 0.7, tint: 0x6d727a },
      ...[1.2, 6.6].map((y) => ({ x: x * 7.6, y, z: 9.7, l: 5.6, a: 0.45, p: 0.1, tint: DARK })),
      ...[0, 1, 2, 3, 4, 5].map((n) => ({ x: x * 5.05, y: 1.1 + n * 1.25, z: 9.72, l: 0.5, a: 0.62, p: 0.12, tint: AMBER })),
      { x: x * 6, y: 1.2, z: -5, l: 2.6, a: 2.2, p: 2.6, tint: OLIVE }, { x: x * 6.2, y: 3, z: -5, l: 1.6, a: 1.4, p: 1.6, tint: RUST },
    ]),
    { y: 9.6, z: 9.4, l: 13, a: 1.6, p: 1.2, tint: CONCRETE },
  ];
  const lights = [
    { y: 3.4, z: -8.8, l: 12, a: 5.6, p: 0.1, tint: 0x9a6a38 },
    ...[-7, 0, 7].map((z) => ({ y: 10.75, z, l: 4, a: 0.18, p: 0.5, tint: WARM })),
    ...[-1, 1].map((x) => ({ geo: SMALL_BALL, x: x * 11.4, y: 9.2, z: 9.6, l: 0.35, tint: RED })),
    { y: 9.6, z: 10.05, l: 7, a: 0.3, p: 0.04, tint: AMBER },
  ];
  return [shape(body), shape(lights)];
}

// A lattice mast from the ground to `high`, narrowing toward the top.
function lattice(high, foot, head, tint) {
  const parts = [], LEVELS = Math.round(high / 3.5);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push({
    x: (x * (foot + head)) / 2, y: high / 2, z: (z * (foot + head)) / 2, rz: (x * (foot - head)) / high, rx: (-z * (foot - head)) / high, l: 0.22, a: high, p: 0.22, tint,
  });
  for (let n = 1; n <= LEVELS; n++) {
    const y = (n / LEVELS) * high, wide = foot + (head - foot) * (n / LEVELS), rise = high / LEVELS;
    const tilt = Math.atan2(rise, wide * 2), long = Math.hypot(rise, wide * 2);
    for (const side of [-1, 1]) parts.push(
      { y, z: side * wide, l: wide * 2, a: 0.14, tint }, { x: side * wide, y, l: 0.14, p: wide * 2, a: 0.14, tint },
      { y: y - rise / 2, z: side * wide, rz: side * tilt, l: long, a: 0.1, p: 0.1, tint },
      { x: side * wide, y: y - rise / 2, rx: side * tilt, l: 0.1, a: 0.1, p: long, tint },
    );
  }
  return parts;
}
export const RADAR_HEIGHT = 16;
export const radarMast = () => shape([...lattice(RADAR_HEIGHT, 2.4, 1.1, STEEL), { y: RADAR_HEIGHT, l: 3, a: 0.4, p: 3, tint: GUNMETAL }, { geo: tube, y: RADAR_HEIGHT + 1.2, l: 0.4, a: 2.4, tint: DARK }]);
// A square bar from one point to another.
function strut([x, y, z], [toX, toY, toZ], thick, tint) {
  const dx = toX - x, dy = toY - y, dz = toZ - z, long = Math.hypot(dx, dy, dz);
  return { x: x + dx / 2, y: y + dy / 2, z: z + dz / 2, steering: Math.atan2(dx, dz), rx: -Math.asin(dy / long), l: thick, a: thick, p: long, tint };
}

// The turning part of a radar, around its own vertical axis: a head on the mast's post, a yoke holding the dish
// ahead of it, a counterweight behind and the receiver at the dish's focus. The post ends 0.4 m below the origin.
const DISH = { radius: 6, angle: Math.PI * 0.3, tilt: 0.35, height: 1.6, back: 1 };
export function radarDish() {
  const { radius, angle, tilt, height, back } = DISH, sin = Math.sin(tilt), cos = Math.cos(tilt);
  // A point `out` meters along the dish's axis from its back, and `x` and `up` across it.
  const at = (out, x = 0, up = 0) => [x, height + out * sin + up * cos, back + out * cos - up * sin];
  const center = at(radius), rim = radius * Math.sin(angle), depth = radius * (1 - Math.cos(angle)), focus = at(radius / 2);
  const hub = at(-0.25);
  return shape([
    { geo: new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, angle), x: center[0], y: center[1], z: center[2], rx: -Math.PI / 2 - tilt, l: radius, tint: BONE },
    { geo: tube, y: -0.05, l: 0.85, a: 0.7, tint: GUNMETAL },
    ...[-1, 1].map((x) => strut([x * 0.55, 0, 0], at(0, x * 1.3), 0.38, GUNMETAL)),
    strut(at(0, -1.4), at(0, 1.4), 0.34, DARK),
    { geo: tube, x: hub[0], y: hub[1], z: hub[2], rx: Math.PI / 2 - tilt, l: 0.7, a: 0.7, tint: DARK },
    strut([0, 0.1, 0], [0, 0.7, -1.7], 0.36, GUNMETAL), { y: 0.75, z: -1.9, l: 1.2, a: 0.9, p: 0.7, tint: RUST },
    ...[0, 1, 2, 3].map((n) => { const a = (n + 0.5) * (Math.PI / 2); return strut(at(depth, Math.cos(a) * rim, Math.sin(a) * rim), focus, 0.14, GUNMETAL); }),
    { geo: SMALL_BALL, x: focus[0], y: focus[1], z: focus[2], l: 0.45, tint: RUST },
  ]);
}

// A pylon that projects the outpost's shield, ringed with blue coils.
export function shieldTower() {
  const body = [
    { geo: hex, y: 1, l: 4, a: 2, tint: CONCRETE },
    { geo: new THREE.CylinderGeometry(0.8, 1.8, 1, 8), y: 11, a: 18, tint: GUNMETAL },
    ...[0, 1, 2].map((n) => ({ geo: block, x: Math.cos(n * 2.09) * 2.4, y: 4, z: Math.sin(n * 2.09) * 2.4, steering: -n * 2.09, l: 2.6, a: 7, p: 0.4, tint: STEEL })),
    ...[9, 13, 17].map((y) => ({ geo: tube, y, l: 2.1 - y * 0.05, a: 0.5, tint: DARK })),
    { geo: tube, y: 22, l: 0.25, a: 4, tint: STEEL },
    ...[0, 1, 2, 3].map((n) => ({ x: Math.cos((n * Math.PI) / 2) * 1.3, y: 21, z: Math.sin((n * Math.PI) / 2) * 1.3, rz: -Math.cos((n * Math.PI) / 2) * 0.4, rx: Math.sin((n * Math.PI) / 2) * 0.4, l: 0.25, a: 4, p: 0.25, tint: BONE })),
  ];
  const coil = (y) => 1.86 - (y - 2) / 18;
  const lights = [...[9.7, 13.7, 17.7].map((y) => ({ geo: new THREE.TorusGeometry(1, 0.13, 4, 18), y, rx: Math.PI / 2, l: coil(y), a: coil(y), p: 1, tint: ENGINE })), { geo: SMALL_BALL, y: 24.4, l: 0.7, tint: 0xbfeaff }];
  return [shape(body), shape(lights)];
}

// Three fuel tanks on saddles with a pipe across them.
export function fuelTanks() {
  return shape([
    ...[-4.4, 0, 4.4].flatMap((x, n) => [
      { geo: tube, x, y: 2.6, rx: Math.PI / 2, l: 1.9, a: 7.6, tint: [BONE, SAND, BONE][n] },
      ...[-3.8, 3.8].map((z) => ({ geo: SMALL_BALL, x, y: 2.6, z, l: 1.9, a: 1.9, p: 0.8, tint: [BONE, SAND, BONE][n] })),
      ...[-2.2, 2.2].flatMap((z) => [{ geo: tube, x, y: 2.6, z, rx: Math.PI / 2, l: 1.97, a: 0.35, tint: RUST }, { x, y: 0.7, z, l: 2.8, a: 1.4, p: 0.8, tint: CONCRETE }]),
      { geo: tube, x, y: 4.8, l: 0.35, a: 0.7, tint: GUNMETAL },
    ]),
    { geo: tube, y: 5.2, rz: Math.PI / 2, l: 0.22, a: 9, tint: RUST },
    { y: 0.12, z: 6, l: 11, a: 0.24, p: 0.35, tint: DARK }, { x: 3, y: 0.12, z: 8, steering: 0.7, l: 0.3, a: 0.24, p: 5, tint: DARK },
  ]);
}

// A floodlight pole with a bank of lamps that faces +Z.
export function floodlight() {
  const body = [...lattice(11, 0.7, 0.3, GUNMETAL), { y: 11.3, l: 3.4, a: 1.2, p: 0.6, tint: DARK }];
  const lights = [-1.15, 0, 1.15].map((x) => ({ x, y: 11.3, z: 0.34, l: 0.85, a: 0.75, p: 0.05, tint: 0xfff2d2 }));
  return [shape(body), shape(lights)];
}

// A radio mast with crossbars and guy wires.
export const antenna = () => shape([
  { geo: tube, y: 8, l: 0.18, a: 16, tint: STEEL },
  ...[10, 13, 15.4].map((y, n) => ({ y, l: 3 - n * 0.8, a: 0.12, p: 0.12, tint: GUNMETAL })),
  ...[-1, 1].flatMap((s) => [{ x: s * 2, y: 5.5, rz: s * 0.35, l: 0.04, a: 11.7, p: 0.04, tint: DARK }, { z: s * 2, y: 5.5, rx: -s * 0.35, l: 0.04, a: 11.7, p: 0.04, tint: DARK }]),
  { y: 0.3, l: 1.6, a: 0.6, p: 1.6, tint: CONCRETE },
]);

// A steel tank trap of three crossed beams.
export const trap = () => shape([
  { y: 1, rz: 0.78, rx: 0.3, l: 3, a: 0.32, p: 0.32, tint: RUST }, { y: 1, rz: -0.78, rx: -0.3, l: 3, a: 0.32, p: 0.32, tint: RUST },
  { y: 1, rx: 0.78, l: 0.32, a: 0.32, p: 3, tint: GUNMETAL },
]);
// A short wall of sandbags.
export const sandbags = () => shape([0, 1, 2].flatMap((row) => Array.from({ length: 5 - row }, (_, i) => ({
  geo: bag, x: (i - (4 - row) / 2) * 1.25, y: 0.3 + row * 0.46, z: (row % 2) * 0.1, l: 0.72, a: 0.3, p: 0.5, tint: (i + row) % 2 ? SAND : 0x93805f,
}))));

// An armored barrier with sloped faces.
export const barrier = () => join(shape([
  { geo: slope(0.55), y: 0.8, l: 4, a: 1.6, p: 1.4, tint: CONCRETE },
  { y: 1.66, l: 2.4, a: 0.14, p: 0.86, tint: GUNMETAL },
  { x: 1.1, y: 0.9, z: 0.57, rx: -0.2, l: 0.7, a: 0.5, p: 0.08, tint: 0x2c2624 },
]));

// A landing slab of armored concrete with a marked deck. Its deck is at y = 0.
export const PAD = 8.6;
export const landingSlab = () => shape([
  { geo: new THREE.CylinderGeometry(1, 1, 1, 8), y: -0.45, l: PAD, a: 0.9, tint: CONCRETE },
  { geo: new THREE.CylinderGeometry(1, 1, 1, 8), y: 0.02, l: PAD - 0.9, a: 0.06, tint: 0x5e5c58 },
  { geo: new THREE.RingGeometry(PAD - 2.3, PAD - 1.8, 24), rx: -Math.PI / 2, y: 0.08, tint: 0xc9a02c },
  { geo: new THREE.CylinderGeometry(1, 0.82, 1, 8), y: -3.6, l: PAD - 0.9, a: 5.5, tint: 0x524a46 },
]);
