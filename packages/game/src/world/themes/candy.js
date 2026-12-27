import * as THREE from 'three';
import { createSeededRandom, replay, scatter, paintwork, roadsidePoints, offTrackPoints, BALL, SMALL_BALL, lambert } from '../workshop.js';
import { createRoad, createStartGate, barrierWallPositions } from '../road.js';

// Candy world with pink frosting ground, a chocolate road, and giant sweets along the sides.
export const sky = { backgroundColor: 0xffc9e3, fogColor: 0xffdcec, fogNear: 130, fogFar: 460, high: 0xffffff, low: 0xe8a3bd };
const GROUND = -5, HAPPY_THEMES = [0xff4f7b, 0xffc22e, 0x35c4ff, 0x9b6bff, 0x4fd47a, 0xff8a3c];

const spiral = (a, b) => paintwork(256, 256, (x) => {
  x.fillStyle = a; x.fillRect(0, 0, 256, 256);
  x.fillStyle = b;
  for (let n = 0; n < 6; n++) {
    x.beginPath(); x.moveTo(128, 128);
    for (let r = 0; r <= 180; r += 6) { const g = (n / 6) * 6.283 + r * 0.016; x.lineTo(128 + Math.cos(g) * r, 128 + Math.sin(g) * r); }
    for (let r = 180; r >= 0; r -= 6) { const g = ((n + 0.5) / 6) * 6.283 + r * 0.016; x.lineTo(128 + Math.cos(g) * r, 128 + Math.sin(g) * r); }
    x.fill();
  }
});
const stripes = (a, b) => paintwork(64, 64, (x) => {
  x.fillStyle = a; x.fillRect(0, 0, 64, 64);
  x.fillStyle = b;
  for (const d of [-64, 0, 64]) { x.beginPath(); x.moveTo(d, 64); x.lineTo(d + 32, 64); x.lineTo(d + 96, 0); x.lineTo(d + 64, 0); x.fill(); }
}, { repeats: true });
const striped = (a, b, timesX, timesY) => { const t = stripes(a, b); t.repeat.set(timesX, timesY); return lambert({ map: t }); };

export function* build(group, T) {
  const luck = createSeededRandom(23);
  yield* createRoad(group, T, {
    edge: (i) => ((i >> 3) % 2 ? 0xffb3d4 : 0xffa6cc),
    road: (i) => ((i >> 3) % 2 ? 0x87583f : 0x7e5139),
    curb: (i) => ((i >> 2) % 2 ? 0xffffff : 0xf0325a),
    risk: 0xfff3dc, start: [0xfffaf0, 0x4a2a1c],
    walls: (stripe, l, barrierWall) => {
      stripe(barrierWall(l), -0.06, barrierWall(l, 0.5), -1.2, () => 0xfff1f7); // Dripping icing.
      stripe(barrierWall(l, 0.4), -1.2, barrierWall(l, 2.5), { ground: GROUND }, (i) => ((i >> 2) % 2 ? 0xe9b277 : 0xe2a869)); // Cookie.
    },
  });
  yield;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(900, 40), lambert({ color: 0xffc3dc }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = GROUND;
  group.add(ground);
  // Chocolate lakes and patches of icing.
  const spots = offTrackPoints(T, luck, { howMany: 26, clearance: 24 }).map((m, i) => ({ ...m, y: GROUND + 0.05, l: luck.between(11, 20), a: 0.12, p: luck.between(9, 17), steering: luck() * 3, tint: [0x8a5234, 0xfff0d6, 0xd6f3e6][i % 3] }));
  replay(group, new THREE.CylinderGeometry(1, 1, 1, 26), lambert(), spots);
  yield;
  // A barrier wall of small candies.
  replay(group, SMALL_BALL, lambert({ emissive: 0xffffff, emissiveIntensity: 0.05 }), barrierWallPositions(T, 4, 0.35).map((m) => ({ ...m, l: 0.95, a: 0.85, tint: HAPPY_THEMES[m.number % 6] })));
  yield;
  // Gumdrop hills in the distance.
  replay(group, new THREE.SphereGeometry(1, 22, 10, 0, 6.284, 0, 1.6), lambert(), offTrackPoints(T, luck, { howMany: 34, area: 430, clearance: 34 }).map((m) => { const l = luck.between(12, 24); return { ...m, y: GROUND - 0.2, l, a: l * luck.between(0.55, 0.95), tint: luck.one([0xff9cc0, 0xb9f0c6, 0xffdf94, 0xc9b6ff, 0xa9e4ff]) }; }));
  yield;

  // Alternate the sweets along the track.
  const slots = roadsidePoints(T, luck, { each: 13, fromOffset: 7, until: 17, clearance: 7, startPoint: 6 }).map((v) => ({ ...v, y: GROUND, steering: v.facingTrack + v.trackSide * 0.35, size: luck.between(0.9, 1.35) }));
  const types = ['lollipop', 'chocolate', 'candyPiece', 'cane', 'donut', 'lollipop', 'iceCream', 'chocolate', 'cotton', 'candyPiece', 'lollipop', 'cupcake'];
  const candy = Object.fromEntries(types.map((t) => [t, []]));
  slots.forEach((v, i) => candy[types[(i * 5 + (i >> 3)) % types.length]].push(v));
  offTrackPoints(T, luck, { howMany: 60, clearance: 22 }).forEach((l, i) => candy[types[i % types.length]].push({ ...l, y: GROUND, steering: luck() * 6, size: luck.between(1.3, 2) }));

  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 10), wheel = new THREE.CylinderGeometry(1, 1, 1, 24), white = lambert({ color: 0xffffff });
  for (const [n, [a, b]] of [['#ff4f7b', '#fff4f8'], ['#35b8ff', '#fff7c9'], ['#9b5bf0', '#ffd0ee'], ['#ff8a2b', '#fff3b8']].entries()) {
    const face = lambert({ map: spiral(a, b) }), edgeLip = lambert({ color: a });
    yield* scatter(group, [
      { geo: cylinder, material: white, y: 5, l: 0.32, a: 10 },
      { geo: wheel, material: [edgeLip, face, face], y: 11.6, rx: Math.PI / 2, l: 3.7, a: 1.1 },
    ], candy.lollipop.filter((_, i) => i % 4 === n));
  }
  yield;
  // A slightly tilted chocolate bar with the bottom still wrapped.
  const bar = [{ tint: 0x6b3a22, y: 5.5, l: 6, a: 12, p: 0.9 }, { tint: 'wrapper', y: 2, l: 6.5, a: 6.4, p: 1.5 }, { tint: 0xf0f3fa, y: 5.5, l: 6.4, a: 0.9, p: 1.4 }];
  for (const x of [-2, 0, 2]) for (const y of [7.3, 9.1, 10.7]) for (const z of [-0.5, 0.5]) bar.push({ tint: 0x7d4629, x, y, z, l: 1.65, a: 1.4, p: 0.45 });
  yield* scatter(group, bar, candy.chocolate.map((d, i) => ({ ...d, rz: (i % 2 ? 1 : -1) * luck.between(0.12, 0.3), rx: luck.between(-0.12, 0.12), wrapper: HAPPY_THEMES[i % 6] })));
  // Wrapped candy lying on the ground.
  const cone = new THREE.ConeGeometry(1, 1, 12, 1, true);
  for (const n of [0, 1, 2]) {
    const pair = [['#ff4f7b', '#ffffff'], ['#2fbf71', '#f4ffd9'], ['#ffb01f', '#fff6d8']][n], wrapper = lambert({ color: pair[0], side: THREE.DoubleSide });
    yield* scatter(group, [
      { geo: new THREE.SphereGeometry(1, 14, 9), material: striped(...pair, 4, 2), l: 3, a: 2.5, p: 2.5, y: 2.3 },
      { geo: cone, material: wrapper, x: -3.7, y: 2.3, rz: -Math.PI / 2, l: 1.7, a: 2.6 },
      { geo: cone, material: wrapper, x: 3.7, y: 2.3, rz: Math.PI / 2, l: 1.7, a: 2.6 },
    ], candy.candyPiece.filter((_, i) => i % 3 === n).map((d) => ({ ...d, rz: luck.between(-0.2, 0.2) })));
  }
  // Candy cane.
  const hook = new THREE.CatmullRomCurve3([[0, -1, 0], [0, 4, 0], [0, 8.5, 0], [0.5, 10.7, 0], [2.2, 11.8, 0], [3.9, 10.8, 0], [4.3, 9, 0]].map((p) => new THREE.Vector3(...p)));
  yield* scatter(group, [{ geo: new THREE.TubeGeometry(hook, 18, 0.75, 7), material: striped('#ffffff', '#f0325a', 12, 1) }], candy.cane);
  yield;
  // A glazed donut with sprinkles, half buried. The glaze sits well clear of the dough,
  // and the sprinkles sit entirely above it because nearly overlapping surfaces flicker as the kart moves.
  const SHELL = 1.85, sprinkles = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * 6.283, tube = [0, 0.55, -0.5, 0.25, -0.2][i % 5], r = 3.6 + SHELL * Math.sin(tube);
    return { x: Math.cos(a) * r, y: 3.1 + Math.sin(a) * r, z: SHELL * Math.cos(tube) + 0.08, rz: i * 1.9, l: 0.34, a: 1, p: 0.34, tint: HAPPY_THEMES[i % 6] };
  });
  const profile = Array.from({ length: 9 }, (_, i) => { const a = -1.45 + (i / 8) * 2.9; return new THREE.Vector2(3.6 + SHELL * Math.sin(a), SHELL * Math.cos(a)); });
  const glaze = new THREE.LatheGeometry([new THREE.Vector2(profile[0].x + 0.35, -0.1), ...profile, new THREE.Vector2(profile[8].x - 0.35, -0.1)].reverse(), 24).rotateX(Math.PI / 2);
  yield* scatter(group, [
    { geo: new THREE.TorusGeometry(3.6, 1.6, 10, 24), tint: 0xe0a25c, y: 3.1 },
    { geo: glaze, tint: 'icing', y: 3.1 }, ...sprinkles,
  ], candy.donut.map((d, i) => ({ ...d, icing: [0xff7fb2, 0x7a4630, 0xb79bff][i % 3] })));
  // An upright ice cream cone set into the ground.
  yield* scatter(group, [
    { geo: new THREE.ConeGeometry(1, 1, 14), material: striped('#e3a45c', '#c98540', 6, 4), rx: Math.PI, y: 3, l: 2.6, a: 7.5 },
    { geo: BALL, tint: 'a', y: 7.4, l: 2.9 }, { geo: BALL, tint: 'b', y: 10.4, l: 2.3 }, { geo: BALL, tint: 0xe8203f, y: 12.8, l: 0.8 },
  ], candy.iceCream.map((d, i) => ({ ...d, a: [0xffb6d0, 0x8a5234, 0xb6f0d0][i % 3], b: [0xfff3d6, 0xffb6d0, 0x8a5234][i % 3] })));
  // Cotton candy tree.
  yield* scatter(group, [{ geo: cylinder, material: white, y: 3.2, l: 0.35, a: 6.6 }, ...[[0, 8, 0, 3], [1.9, 7.2, 0.6, 2], [-1.8, 7.4, -0.5, 2.1], [0.3, 10.2, 0.2, 2.1], [0, 7.2, 1.8, 1.9]].map(([x, y, z, l]) => ({ geo: BALL, tint: 'tint', x, y, z, l }))],
    candy.cotton.map((d, i) => ({ ...d, tint: [0xffa8d3, 0xa9dcff][i % 2] })));
  // Cupcake with a cherry.
  yield* scatter(group, [
    { geo: new THREE.CylinderGeometry(1.25, 0.9, 1, 16), material: striped('#ffffff', '#ff7fb2', 8, 0.01), y: 2, l: 2.9, a: 4.4 },
    { geo: BALL, tint: 'cream', y: 4.7, l: 3.7, a: 1.7 }, { geo: BALL, tint: 'cream', y: 6.2, l: 2.6, a: 1.4 }, { geo: BALL, tint: 'cream', y: 7.4, l: 1.5, a: 1.2 }, { geo: BALL, tint: 0xe8203f, y: 8.8, l: 0.85 },
  ], candy.cupcake.map((d, i) => ({ ...d, cream: [0xfff6e6, 0xffc0da, 0xc7f2dd][i % 3] })));
  yield;
  // Small candies scattered on the ground and clouds of cotton candy.
  replay(group, SMALL_BALL, lambert(), roadsidePoints(T, luck, { each: 5, fromOffset: 4, until: 24, clearance: 4 }).map((m, i) => ({ ...m, y: GROUND + 0.3, l: luck.between(0.5, 1.1), a: 0.5, tint: HAPPY_THEMES[i % 6] })));
  yield;
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const a = luck() * 6.28, r = luck.between(90, 400), y = luck.between(55, 90), tint = luck.one([0xffffff, 0xffb8dc, 0xc4e6ff]);
    for (let n = 0; n < 4; n++) { const l = luck.between(10, 17); clouds.push({ x: Math.cos(a) * r + n * 11, y: y + luck() * 4, z: Math.sin(a) * r + luck() * 10, l, a: l * 0.5, tint }); }
  }
  replay(group, BALL, lambert({ emissive: 0xc987a8, emissiveIntensity: 0.5 }), clouds);
  yield;
  const sweet = striped('#ffffff', '#f0325a', 2, 5);
  createStartGate(group, T, (gate, x) => {
    const c = new THREE.Mesh(cylinder, sweet);
    c.scale.set(1.1, 12, 1.1); c.position.set(x, 6, 0); c.castShadow = true;
    gate.add(c);
  }, [0xfffaf0, 0xf0325a]);
}
