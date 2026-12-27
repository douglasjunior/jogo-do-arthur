import * as THREE from 'three';
import { shape, createSeededRandom, BALL, SMALL_BALL } from '../workshop.js';
import { GUNMETAL, DARK, STEEL, BONE, RUST, SAND, OLIVE, RED, AMBER, ENGINE, WARM, GLASS, tube, hex, block, join, darken, slab, hull, greebles } from './stars-kit.js';

// The outpost's ships. Each is a worn metal shape and an unlit shape for lamps and engines.
// Ships face +Z, and parked ones stand on y = 0.

// Three struts with skid feet.
const gear = (spots, high) => spots.flatMap(([x, z]) => [
  { geo: tube, x, y: high / 2, z, l: 0.16, a: high, tint: STEEL },
  { geo: tube, x: x * 0.86, y: high * 0.62, z, rz: x ? Math.sign(x) * 0.5 : 0, l: 0.07, a: high * 0.8, tint: DARK },
  { x, y: 0.09, z, l: 0.55, a: 0.18, p: 1.1, tint: DARK },
]);
const nozzle = (x, y, z, wide) => ({ geo: new THREE.CylinderGeometry(0.85, 1, 1, 12, 1, true), x, y, z, rx: Math.PI / 2, l: wide, a: 0.9, tint: DARK });
const flame = (x, y, z, wide) => ({ geo: new THREE.CircleGeometry(1, 12), x, y, z, l: wide * 0.78, a: wide * 0.78, tint: ENGINE });

// A strike fighter: a long chined nose, drooping swept wings with missiles, twin canted fins and two engines.
export function strikeFighter() {
  const wing = (side) => slab([[0, 1.6], [3.4 * side, -1.6], [5.4 * side, -2.2], [5.4 * side, -3.6], [2.6 * side, -3.3], [0, -4.2]], 0.22);
  const fin = slab([[0, 0], [1.9, -1.6], [1.9, -2.7], [0, -2.3]], 0.14);
  const body = [
    ...[-1, 1].flatMap((x) => [
      { geo: wing(x), x: x * 1, y: 2.05, z: 0, rz: -x * 0.13, tint: GUNMETAL },
      { geo: slab([[x * 2.9, -1.6], [x * 4.6, -2.4], [x * 4.6, -3], [x * 2.9, -2.5]], 0.05), x: x * 1, y: 2.2, z: 0, rz: -x * 0.13, tint: RED },
      { geo: tube, x: x * 6.4, y: 1.33, z: -2.7, rx: Math.PI / 2, l: 0.2, a: 2.8, tint: BONE },
      { geo: new THREE.ConeGeometry(1, 1, 10), x: x * 6.4, y: 1.33, z: -1, rx: Math.PI / 2, l: 0.2, a: 0.6, tint: RED },
      // Intakes and engine housings along the flanks.
      { geo: block, x: x * 1.12, y: 2.05, z: -1.8, l: 0.95, a: 0.95, p: 4.6, tint: GUNMETAL },
      { geo: block, x: x * 1.12, y: 2.05, z: 0.55, l: 0.8, a: 0.75, p: 0.12, tint: DARK },
      nozzle(x * 1.05, 2.05, -4.5, 0.55),
      { geo: fin, x: x * 1.25, y: 2.5, z: -2.2, rx: 0, rz: x * (Math.PI / 2 - 0.42), tint: GUNMETAL },
      { geo: tube, x: x * 0.62, y: 1.55, z: 3.6, rx: Math.PI / 2, l: 0.09, a: 3, tint: DARK },
    ]),
    { y: 2.95, z: -1.6, l: 0.7, a: 0.3, p: 4, tint: DARK },
    ...gear([[0, 3.6], [-1.5, -2], [1.5, -2]], 1.6),
  ];
  const nose = hull([[-4.4, 0.85, 1.6, 2.7], [-1, 1.1, 1.5, 2.95], [2.4, 0.85, 1.55, 2.85], [5.2, 0.45, 1.75, 2.4], [7.4, 0.07, 1.95, 2.08]], 0x6a727c);
  const canopy = hull([[0.6, 0.5, 2.7, 3.15], [1.9, 0.55, 2.7, 3.5], [3.1, 0.42, 2.65, 3.2], [3.9, 0.2, 2.6, 2.8]], GLASS);
  const marks = hull([[4.75, 0.55, 1.72, 2.48], [5.15, 0.48, 1.74, 2.43]], RED);
  const lights = [
    flame(-1.05, 2.05, -4.6, 0.55), flame(1.05, 2.05, -4.6, 0.55),
    { geo: SMALL_BALL, x: -6.4, y: 1.55, z: -3.6, l: 0.14, tint: RED }, { geo: SMALL_BALL, x: 6.4, y: 1.55, z: -3.6, l: 0.14, tint: 0x55ff99 },
    { y: 3.14, z: -1.6, l: 0.12, a: 0.1, p: 0.4, tint: AMBER },
  ];
  return { body: join(shape(body), nose, canopy, marks), lights: shape(lights) };
}

// A heavy transport: a wide flat armored hull carried by four ducted thrusters at its corners, with a raised
// flight deck to one side, a chin gun and an open ramp.
export function gunship() {
  const luck = createSeededRandom(19);
  const body = [
    ...[-1, 1].flatMap((x) => [
      ...[-2.9, 2.4].flatMap((z) => [
        { x: x * 3, y: 2.7, z, l: 1.6, a: 0.45, p: 0.9, tint: DARK },
        { geo: hex, x: x * 4.4, y: 2.7, z, l: 1.45, a: 1.5, tint: GUNMETAL },
        { geo: hex, x: x * 4.4, y: 3.5, z, l: 1.55, a: 0.2, tint: RUST },
        { geo: hex, x: x * 4.4, y: 3.52, z, l: 1.1, a: 0.22, tint: DARK },
      ]),
      { x: x * 2.75, y: 2.6, z: -0.2, l: 0.3, a: 1.1, p: 3.4, tint: BONE },
    ]),
    { geo: BALL, y: 1.75, z: 5, l: 0.65, a: 0.5, p: 0.75, tint: DARK },
    ...[-0.22, 0.22].map((x) => ({ geo: tube, x, y: 1.6, z: 6, rx: Math.PI / 2, l: 0.09, a: 1.8, tint: DARK })),
    { geo: hex, x: -1, y: 4.55, z: -2, l: 0.8, a: 0.5, tint: GUNMETAL }, { geo: tube, x: -1, y: 4.85, z: -0.9, rx: Math.PI / 2, l: 0.1, a: 2.2, tint: DARK },
    { geo: tube, x: 1.4, y: 5.3, z: -3, l: 0.05, a: 2, tint: STEEL },
    ...greebles(luck, 16, { x: -0.4, y: 4.2, z: -1, wide: 3, long: 6 }),
    // The ramp reaches the ground behind the open hold.
    { y: 0.95, z: -6.1, rx: -0.42, l: 3, a: 0.2, p: 4, tint: GUNMETAL },
    ...[-1, 1].map((x) => ({ x: x * 1.4, y: 1.07, z: -6.1, rx: -0.42, l: 0.2, a: 0.14, p: 4, tint: AMBER })),
    { y: 2.85, z: -4.35, l: 3.2, a: 2.2, p: 0.1, tint: DARK },
    ...gear([[-1.9, 2.6], [1.9, 2.6], [-1.9, -2.6], [1.9, -2.6]], 1.7),
  ];
  const fuselage = hull([[-4.4, 2.2, 1.7, 4], [-3, 2.7, 1.55, 4.15], [2.4, 2.7, 1.55, 4.1], [5.6, 1.7, 1.9, 3.3]], RUST);
  const armor = hull([[-3.6, 2.35, 3.6, 4.3], [1.8, 2.35, 3.6, 4.3], [3.4, 1.7, 3.5, 3.95]], BONE);
  const deck = hull([[0.6, 0.85, 4, 5.3], [2.8, 0.85, 4, 5.25], [4.2, 0.65, 3.6, 4.55]], RUST).translate(1.1, 0, 0);
  const windows = hull([[2.9, 0.75, 4.5, 5.28], [4, 0.6, 4, 4.75]], GLASS).translate(1.1, 0, 0);
  const lights = [
    ...[-1, 1].flatMap((x) => [-2.9, 2.4].map((z) => ({ geo: new THREE.CircleGeometry(1, 12), x: x * 4.4, y: 1.93, z, rx: Math.PI / 2, l: 0.95, a: 0.95, tint: ENGINE }))),
    { y: 2.85, z: -4.43, l: 2.7, a: 1.7, p: 0.02, tint: 0x7a3c16 }, { y: 3.75, z: -4.43, l: 2.5, a: 0.14, p: 0.06, tint: WARM },
    { geo: SMALL_BALL, y: 1.7, z: 5.75, l: 0.14, tint: RED }, { geo: SMALL_BALL, x: 1.4, y: 6.35, z: -3, l: 0.18, tint: AMBER },
  ];
  return { body: join(shape(body), fuselage, armor, deck, windows), lights: shape(lights) };
}

// A long-range bomber: a long spine with racks of bombs, an offset cockpit and a heavy block of four engines.
export function bomber() {
  const luck = createSeededRandom(29);
  const body = [
    { geo: hex, y: 2.9, z: 0, rx: Math.PI / 2, l: 0.95, a: 11, tint: BONE },
    ...[-3, -0.5, 2].map((z) => ({ geo: hex, y: 2.9, z, rx: Math.PI / 2, l: 1.12, a: 0.35, tint: RUST })),
    ...[-1, 1].flatMap((x) => [
      { geo: slab([[0, 1.2], [3.8, -1.4], [3.8, -2.8], [0, -2.6]].map(([a, b]) => [a * x, b]), 0.3), x: x * 1.2, y: 2.9, z: -3, tint: BONE },
      { x: x * 5.1, y: 2.9, z: -5.1, l: 0.22, a: 2.2, p: 1.9, tint: RUST },
      { geo: tube, x: x * 3.2, y: 3.2, z: -3.4, rx: Math.PI / 2, l: 0.13, a: 3.6, tint: DARK },
      // Bomb racks under the spine.
      { x: x * 1.15, y: 2.5, z: 0.4, l: 0.25, a: 0.2, p: 5.6, tint: DARK },
      ...[-1.6, 0.4, 2.4].flatMap((z) => [
        { geo: tube, x: x * 1.15, y: 1.95, z, rx: Math.PI / 2, l: 0.42, a: 1.5, tint: GUNMETAL },
        { geo: SMALL_BALL, x: x * 1.15, y: 1.95, z: z + 0.75, l: 0.42, a: 0.42, p: 0.55, tint: RUST },
      ]),
      ...[2.3, 3.55].map((y) => nozzle(x * 0.75, y, -6.5, 0.6)),
    ]),
    { y: 2.92, z: -5.2, l: 3, a: 2.6, p: 2, tint: GUNMETAL },
    { geo: hex, y: 4, z: -1.5, l: 0.75, a: 0.5, tint: GUNMETAL }, { geo: tube, y: 4.3, z: -0.6, rx: Math.PI / 2, l: 0.1, a: 2, tint: DARK },
    ...greebles(luck, 16, { x: 0, y: 3.75, z: 1.2, wide: 1.1, long: 7 }),
    { geo: tube, y: 4.6, z: -5.4, l: 0.05, a: 1.8, tint: STEEL },
    ...gear([[0, 4.6], [-2.2, -4], [2.2, -4]], 1.9),
  ];
  const cockpit = hull([[4.6, 1.1, 2, 3.8], [6.4, 1.15, 1.95, 3.7], [8, 0.6, 2.2, 3.1]], BONE);
  const glass = hull([[5.8, 0.85, 3.45, 3.9], [7, 0.75, 3.05, 3.65], [7.8, 0.45, 2.85, 3.2]], GLASS);
  const lights = [
    ...[-1, 1].flatMap((x) => [flame(x * 0.75, 2.3, -6.75, 0.6), flame(x * 0.75, 3.55, -6.75, 0.6), { geo: SMALL_BALL, x: x * 5.1, y: 4.1, z: -5.1, l: 0.15, tint: AMBER }]),
    { geo: SMALL_BALL, y: 5.55, z: -5.4, l: 0.16, tint: RED },
  ];
  return { body: join(shape(body), cockpit, glass), lights: shape(lights) };
}

// A fighter that was shot down: scorched, tipped over and half buried, among its own debris.
export function wreck() {
  const luck = createSeededRandom(31), ship = strikeFighter().body.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.2, 0, 0.42)));
  const debris = shape(Array.from({ length: 30 }, () => {
    const a = luck() * Math.PI * 2, r = 3 + luck() * 9;
    return { x: Math.cos(a) * r, y: 0.1 + luck() * 0.3, z: Math.sin(a) * r, steering: luck() * 6, rx: luck() - 0.5, rz: luck() - 0.5, l: 0.3 + luck() * 2, a: 0.1 + luck() * 0.25, p: 0.3 + luck() * 1.3, tint: luck.one([DARK, GUNMETAL, RUST]) };
  }));
  return join(darken(ship.translate(0, -1.4, 0), 0.55), debris);
}

// Small craft for the battle overhead, built with few triangles. Each side has its own silhouette.
export function raider(side) {
  const tint = side ? SAND : STEEL, mark = side ? OLIVE : RED;
  const wings = side
    ? [-1, 1].map((x) => ({ geo: slab([[0, -1.2], [4.2 * x, 1.4], [4.2 * x, 0.2], [0, -3.2]], 0.18, 0.02), tint }))
    : [-1, 1].map((x) => ({ geo: slab([[0, 1], [4.4 * x, -2.6], [4.4 * x, -3.4], [0, -2.6]], 0.18, 0.02), tint }));
  const body = shape([
    ...wings,
    { geo: slab([[0, 0], [1.7, -1.4], [1.7, -2.2], [0, -1.9]], 0.12, 0.02), y: side ? -0.3 : 0.3, z: -1.6, rz: side ? -Math.PI / 2 : Math.PI / 2, tint: mark },
    ...[-1, 1].map((x) => ({ x: x * 2.4, y: 0.14, z: side ? -0.9 : -2, l: 0.5, a: 0.08, p: 0.9, tint: mark })),
  ]);
  const fuselage = hull([[-3.4, 0.55, -0.45, 0.45], [0, 0.65, -0.5, 0.55], [2.4, 0.4, -0.3, 0.4], [4, 0.05, -0.05, 0.08]], tint);
  return { body: join(body, fuselage), lights: shape([{ geo: new THREE.CircleGeometry(0.5, 8), z: -3.45, tint: ENGINE }]) };
}

// The war cruiser: a long layered hull with a blunt armored bow, a bridge tower to one side, turret decks,
// a hanging keel, a glowing launch bay and four great engines. Its bow points to +Z.
export function* cruiser() {
  const luck = createSeededRandom(53);
  const HULL = 0x737a85, PLATE = 0x8d929a, SHADE = 0x4b515b;
  const main = hull([[-42, 8, -5, 4.5], [-24, 9, -6, 5], [8, 7.5, -5, 4.5], [30, 8.5, -4.5, 4], [46, 7, -2.5, 2.8], [52, 6, -0.8, 1.4]], HULL);
  const deck = hull([[-36, 5.5, 4, 8], [-6, 6, 4, 8.2], [6, 4, 4, 6.6], [24, 3, 3.5, 5.4]], PLATE);
  const belly = hull([[-34, 4.5, -9, -4.5], [-4, 4.5, -9.5, -4.5], [10, 2.5, -7, -4]], SHADE);
  const sponsons = [-1, 1].map((x) => hull([[-38, 2.6, -3, 1.6], [-30, 3, -3.5, 2], [2, 3, -3.5, 2], [12, 1.4, -2, 1]], SHADE).translate(x * 11.2, 0, 0));
  const turret = (x, y, z, size = 1, aim = 0) => [
    { geo: hex, x, y: y + 0.5 * size, z, l: 1.5 * size, a: size, tint: GUNMETAL },
    { x, y: y + 1.35 * size, z, steering: aim, l: 2 * size, a: 0.9 * size, p: 2.2 * size, tint: PLATE },
    ...[-0.5, 0.5].map((q) => ({ geo: tube, x: x + q * size + Math.sin(aim) * 2.4 * size, y: y + 1.4 * size, z: z + Math.cos(aim) * 2.4 * size, rx: Math.PI / 2, steering: aim, l: 0.2 * size, a: 3.4 * size, tint: DARK })),
  ];
  const parts = [
    // The bridge tower stands off the center line.
    { geo: block, x: 3.4, y: 10.5, z: -21, l: 4.5, a: 6, p: 8, tint: HULL },
    { x: 3.4, y: 14.6, z: -20, l: 9, a: 2.6, p: 6, tint: PLATE }, { x: 3.4, y: 16.4, z: -21, l: 5, a: 1.2, p: 4, tint: SHADE },
    ...[[1.5, -22, 6], [5.4, -20, 4], [3.4, -23, 8]].map(([x, z, a]) => ({ geo: tube, x, y: 17 + a / 2, z, l: 0.18, a, tint: GUNMETAL })),
    { geo: new THREE.SphereGeometry(1, 12, 6), x: -3.5, y: 9.4, z: -29, l: 2.4, tint: PLATE },
    ...turret(0, 6.4, 10, 1.3), ...turret(0, 5.4, 20, 1), ...turret(-3, 8, -8, 1.1, 0.5), ...turret(0, 3.4, 40, 1.1),
    ...[-1, 1].flatMap((x) => [...turret(x * 11.2, 2, -24, 1, x * 1.2), ...turret(x * 11.2, 2, -10, 1, x * 1.2), ...turret(x * 11.2, 2, 0, 0.9, x * 1.2),
      // Armor belts, bow plates and the keel.
      { x: x * 8.6, y: -1, z: -14, l: 0.8, a: 2.4, p: 40, tint: PLATE }, { x: x * 7.4, y: 0.4, z: 36, steering: -x * 0.04, l: 0.6, a: 2.6, p: 17, tint: RUST },
      { x: x * 4.2, y: -0.2, z: 50.4, l: 2.6, a: 1.2, p: 4, tint: SHADE },
    ]),
    { y: -13, z: -24, l: 0.9, a: 8, p: 12, tint: SHADE }, { y: -17, z: -28, l: 0.5, a: 1.5, p: 5, tint: RUST },
    { x: 0, y: 4.7, z: 30, l: 7, a: 0.4, p: 2.5, tint: RED },
    ...greebles(luck, 110, { x: 0, y: 8.3, z: -19, wide: 9, long: 32 }),
    ...greebles(luck, 70, { x: 0, y: 4.7, z: 18, wide: 12, long: 28 }),
    ...greebles(luck, 50, { x: 0, y: -9.4, z: -16, wide: 8, long: 30 }),
    ...[-1, 1].flatMap((x) => greebles(luck, 25, { x: x * 11.2, y: 2.1, z: -16, wide: 4, long: 32 })),
    // Four engines across the stern.
    ...[-1, 1].flatMap((x) => [-2.8, 2.4].flatMap((y) => [
      { geo: hex, x: x * 3.6, y, z: -43.5, rx: Math.PI / 2, l: 2.4, a: 3.4, tint: GUNMETAL },
      { geo: new THREE.CylinderGeometry(1, 0.8, 1, 12, 1, true), x: x * 3.6, y, z: -45.8, rx: Math.PI / 2, l: 2.2, a: 1.6, tint: DARK },
    ])),
    { y: -0.3, z: -43, l: 15, a: 8.6, p: 1.4, tint: SHADE },
  ];
  yield;
  const armored = shape(parts);
  yield;
  // Hundreds of tiny windows in broken rows.
  const lights = [];
  const row = (x, y, from, to, step) => {
    for (let z = from; z < to; z += step) if (luck() < 0.68) lights.push({ x, y, z, l: 0.12, a: 0.3, p: 0.55, tint: luck() < 0.8 ? WARM : 0xbfe4ff });
  };
  for (const side of [-1, 1]) {
    for (const y of [-2.2, -0.2, 1.8]) row(side * 9.2, y, -35, 7, 1.25);
    row(side * 14.3, -0.4, -30, 2, 1.1);
    for (const y of [5.4, 6.8]) row(side * 6.05, y, -34, -8, 1.2);
    row(side * 8.55, 0, 24, 38, 1.3);
    row(3.4 + side * 4.55, 14.7, -22.5, -17, 0.8);
    lights.push({ x: side * 4.62, y: -7.2, z: -18, l: 0.1, a: 2.2, p: 12, tint: 0xd8761e }, { geo: SMALL_BALL, x: side * 14.4, y: 1, z: -37, l: 0.4, tint: side < 0 ? RED : 0x55ff99 });
    for (const y of [-2.8, 2.4]) lights.push({ geo: new THREE.CircleGeometry(1, 14), x: side * 3.6, y, z: -46, l: 1.85, a: 1.85, tint: ENGINE }, { geo: new THREE.CircleGeometry(1, 10), x: side * 3.6, y, z: -46.1, steering: Math.PI, l: 0.9, a: 0.9, tint: 0xffffff });
  }
  lights.push({ x: 3.4, y: 15.2, z: -16.95, l: 8, a: 0.45, p: 0.1, tint: WARM }, { geo: SMALL_BALL, x: 3.4, y: 25.2, z: -23, l: 0.45, tint: RED });
  // Each engine trails a fading glow.
  const trail = new THREE.CylinderGeometry(1.7, 0.3, 20, 10, 6, true).rotateX(Math.PI / 2).translate(0, 0, -10).toNonIndexed();
  const at = trail.attributes.position, fade = [];
  for (let i = 0; i < at.count; i++) { const k = Math.max(0, 1 + at.getZ(i) / 20) ** 2; fade.push(0.16 * k, 0.5 * k, 0.75 * k); }
  trail.setAttribute('color', new THREE.Float32BufferAttribute(fade, 3));
  const trails = [-1, 1].flatMap((x) => [-2.8, 2.4].map((y) => trail.clone().translate(x * 3.6, y, 0)));
  const flames = new THREE.BufferGeometry();
  for (const name of ['position', 'color']) flames.setAttribute(name, new THREE.Float32BufferAttribute(trails.flatMap((q) => Array.from(q.attributes[name].array)), 3));
  const windows = shape(lights);
  yield;
  return { body: join(main, deck, belly, ...sponsons, armored), lights: windows, flames };
}
