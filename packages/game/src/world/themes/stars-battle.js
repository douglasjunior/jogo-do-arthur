import * as THREE from 'three';
import { shape, replay, createSeededRandom, SMALL_BALL } from '../workshop.js';
import { GUNMETAL, DARK, STEEL, SAND, OLIVE, CONCRETE, AMBER, RED, tube, hex, slope, worn, glowing } from './stars-kit.js';
import { raider } from './stars-ships.js';
import { surface } from '../../look/look.js';

// The fighting around the outpost: soldiers, the chase overhead, anti-aircraft guns and smoke.
// Every pose comes straight from the clock, so the race clock may jump or restart.
const o = new THREE.Object3D(), FORWARD = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
const place = (mesh, i) => { o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); };
const instanced = (parent, geo, material, count, tint) => {
  const m = new THREE.InstancedMesh(geo, material, count);
  if (tint) for (let i = 0; i < count; i++) m.setColorAt(i, new THREE.Color(tint(i)));
  m.frustumCulled = false;
  parent.add(m);
  return m;
};
const bolt = new THREE.BoxGeometry(1, 1, 1);
// Round parts of the figures need few sides: they are seen from the road.
const rod = new THREE.CylinderGeometry(1, 1, 1, 6);
const spark = () => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });

// ---------- Soldiers ----------
// Plate armor over a field suit, an angular helmet with one amber slit and a side sensor, a tall field pack
// and a short shoulder cloak. Each squad has its own colors. They stand on y = 0, face +Z and are 2 m tall.
function soldierShape({ plate, limb, trim, suit, cloth }) {
  const parts = [
    // Hips, belt and torso.
    { y: 0.98, l: 0.42, a: 0.2, p: 0.28, tint: suit }, { y: 1.06, l: 0.46, a: 0.08, p: 0.32, tint: DARK },
    { geo: slope(1.25), y: 1.34, l: 0.4, a: 0.5, p: 0.28, tint: suit },
    { geo: slope(1.15), y: 1.43, z: 0.09, l: 0.42, a: 0.34, p: 0.2, tint: plate }, { y: 1.5, z: 0.21, l: 0.16, a: 0.1, p: 0.04, tint: trim },
    { x: -0.14, y: 1.12, z: 0.19, l: 0.13, a: 0.14, p: 0.1, tint: cloth }, { x: 0.14, y: 1.12, z: 0.19, l: 0.13, a: 0.14, p: 0.1, tint: cloth },
    // Field pack, bedroll and whip antenna.
    { y: 1.4, z: -0.27, l: 0.38, a: 0.52, p: 0.24, tint: cloth }, { geo: rod, y: 1.73, z: -0.27, rz: Math.PI / 2, l: 0.11, a: 0.46, tint: trim },
    { geo: rod, x: -0.15, y: 2.05, z: -0.34, l: 0.012, a: 0.75, tint: DARK },
    // The cloak hangs from one shoulder.
    { x: -0.24, y: 1.15, z: -0.2, rx: 0.12, rz: -0.08, l: 0.3, a: 0.8, p: 0.04, tint: cloth },
    // Neck and helmet: a faceted shell with a flat brow and a chin guard.
    { geo: rod, y: 1.66, l: 0.08, a: 0.14, tint: suit },
    { geo: hex, y: 1.86, l: 0.19, a: 0.26, tint: plate }, { geo: slope(0.55), y: 2.04, l: 0.33, a: 0.12, p: 0.33, tint: plate },
    { y: 1.95, z: 0.12, l: 0.33, a: 0.05, p: 0.14, tint: trim }, { geo: slope(1.4), y: 1.76, z: 0.13, l: 0.16, a: 0.1, p: 0.1, tint: GUNMETAL },
    { geo: rod, x: 0.21, y: 1.9, z: 0.02, rx: Math.PI / 2, l: 0.045, a: 0.2, tint: GUNMETAL },
  ];
  for (const x of [-1, 1]) parts.push(
    { x: x * 0.13, y: 0.74, l: 0.19, a: 0.36, p: 0.21, tint: limb }, { x: x * 0.13, y: 0.76, z: 0.09, l: 0.18, a: 0.28, p: 0.06, tint: plate },
    { x: x * 0.14, y: 0.53, z: 0.11, l: 0.15, a: 0.13, p: 0.08, tint: trim }, { x: x * 0.14, y: 0.32, l: 0.18, a: 0.38, p: 0.2, tint: limb },
    { geo: slope(1.2), x: x * 0.14, y: 0.3, z: 0.08, l: 0.15, a: 0.36, p: 0.08, tint: plate }, { x: x * 0.14, y: 0.07, z: 0.05, l: 0.18, a: 0.15, p: 0.32, tint: DARK },
    // Shoulder plates, arms reaching to the rifle and gloves.
    { geo: slope(0.6), x: x * 0.31, y: 1.57, rz: -x * 0.35, l: 0.24, a: 0.17, p: 0.28, tint: trim },
    { x: x * 0.3, y: 1.37, z: 0.06, rx: -0.45, l: 0.15, a: 0.3, p: 0.16, tint: limb },
    { x: x * 0.22, y: 1.3, z: 0.27, rx: -1.35, steering: -x * 0.45, l: 0.12, a: 0.34, p: 0.13, tint: plate },
    { x: x * 0.09 + 0.07, y: 1.32, z: 0.36 + x * 0.12, l: 0.1, a: 0.11, p: 0.12, tint: DARK },
  );
  // A long rifle with a scope, held at the chest.
  parts.push(
    { x: 0.08, y: 1.38, z: 0.34, l: 0.11, a: 0.16, p: 0.62, tint: DARK }, { geo: rod, x: 0.08, y: 1.4, z: 0.86, rx: Math.PI / 2, l: 0.032, a: 0.46, tint: GUNMETAL },
    { geo: rod, x: 0.08, y: 1.52, z: 0.34, rx: Math.PI / 2, l: 0.045, a: 0.3, tint: GUNMETAL }, { x: 0.08, y: 1.24, z: 0.42, rx: 0.25, l: 0.07, a: 0.2, p: 0.1, tint: GUNMETAL },
    { x: 0.08, y: 1.34, z: -0.02, l: 0.08, a: 0.18, p: 0.18, tint: DARK },
  );
  return shape(parts);
}
const slit = () => shape([{ y: 1.875, z: 0.178, l: 0.24, a: 0.045, p: 0.02, tint: AMBER }, { geo: SMALL_BALL, x: 0.21, y: 1.9, z: 0.125, l: 0.028, tint: 0x7fe0ff }]);

export const STAGE = 1.8; // The soldiers tower over the karts so the firefights can be seen from the road.
// The rock ledge under a firefight, in meters: its height over the road and half of its length and depth.
export const LEDGE = { up: 2.2, along: 11.5 * STAGE, across: 3.4 * STAGE };
const SQUADS = [
  { side: -1, beam: 0xff4a2a, white: true, colors: { plate: 0xf4f6f8, limb: 0xeceff2, trim: 0xb93a2b, suit: 0x23252b, cloth: 0xc9ced4 } },
  { side: 1, beam: 0x49ff9c, colors: { plate: 0x56604c, limb: 0x26262a, trim: SAND, suit: 0x26262a, cloth: 0x4a3c30 } },
];
// Where each soldier takes position: meters from the middle toward its own side, depth, and whether it kneels.
const POSTS = [[6.8, -2.3, 0], [8.6, -1, 1], [7, 0.6, 0], [8.8, 2.2, 0], [10.2, -0.2, 0]];
const COVER = 5.2, CYCLE = 2.7, BOLT_TIME = 0.32, SHOTS = [0.2, 0.36, 0.52];

// White armor keeps its own color under the orange sun: its shading is painted on instead of lit.
function painted(geometry) {
  const normal = geometry.attributes.normal, paint = geometry.attributes.color;
  for (let i = 0; i < paint.count; i++) {
    const shade = 0.78 + 0.16 * Math.abs(normal.getZ(i)) + 0.22 * Math.max(0, normal.getY(i)) - 0.06 * Math.abs(normal.getX(i));
    paint.setXYZ(i, Math.min(1, paint.getX(i) * shade), Math.min(1, paint.getY(i) * shade), Math.min(1, paint.getZ(i) * shade));
  }
  return geometry;
}

// Pairs of squads behind barricades on rock ledges, each firing along its own ledge, never toward the track.
// A site's own X axis runs from one squad to the other, and its -Z looks at the road.
export function* createFirefight(group, luck, rockShape, sites) {
  const stages = sites.map((q) => new THREE.Matrix4().compose(new THREE.Vector3(q.x, q.y, q.z), new THREE.Quaternion().setFromAxisAngle(UP, q.steering), new THREE.Vector3().setScalar(STAGE)));
  const placed = sites.map((q) => ({ x: q.x, y: q.y, z: q.z, steering: q.steering, l: STAGE }));
  const pebble = new THREE.OctahedronGeometry(1, 0), bag = new THREE.SphereGeometry(1, 6, 4);
  replay(group, shape([
    { y: -0.35, l: 23, a: 0.7, p: 7.4, tint: 0x7d6354 }, { geo: slope(1.04), y: -3, l: 24, a: 5, p: 8.2, tint: 0x6a5245 },
    // Scorch marks across the open ground, among loose stones.
    ...[[-2.4, -1.4, 1.2], [1.6, 1, 1.5], [3.2, -2, 0.8], [-1, 2.4, 0.9]].map(([px, pz, l]) => ({ geo: new THREE.CircleGeometry(1, 8), x: px, y: 0.02, z: pz, rx: -Math.PI / 2, l, a: l * 0.7, tint: 0x3a2e2a })),
    ...Array.from({ length: 40 }, () => ({ geo: pebble, x: luck.between(-11, 11), y: 0.03, z: luck.between(-3.5, 3.5), steering: luck() * 6, l: luck.between(0.08, 0.3), a: luck.between(0.06, 0.18), p: luck.between(0.08, 0.28), tint: luck.one([0x5f4a3f, 0x9a7c66, 0x4a3c36]) })),
  ]), surface({ vertexColors: true, flatShading: true }), placed);
  yield;
  replay(group, shape(SQUADS.flatMap(({ side }) => [
    ...[-2.4, 0, 2.3].flatMap((depth, i) => [
      { geo: slope(0.55), x: side * COVER, y: 0.45, z: depth, steering: Math.PI / 2 + (i - 1) * 0.14, l: 2, a: 0.9, p: 0.8, tint: CONCRETE },
      { x: side * COVER, y: 0.93, z: depth, steering: Math.PI / 2 + (i - 1) * 0.14, l: 1.2, a: 0.1, p: 0.5, tint: GUNMETAL },
      { x: side * (COVER - 0.34), y: 0.5, z: depth + 0.4, rz: side * 0.3, l: 0.06, a: 0.4, p: 0.55, tint: 0x2a2220 },
    ]),
    ...[-1.2, 1.2].map((depth, i) => ({ geo: bag, x: side * (COVER + 0.15), y: 0.25 + i * 0.3, z: depth, l: 0.4, a: 0.22, p: 0.55, tint: SAND })),
    { x: side * 10.8, y: 0.45, z: 2.8, steering: 0.3, l: 1.3, a: 0.9, p: 1, tint: OLIVE },
  ])), worn(0.9), placed);
  yield;
  const rocks = [[-12.6, 2], [-12, -2.6], [12.2, -2.4], [12.6, 2.2], [-6, 4.2], [0, 4.4], [6, 4.2], [-8, -4], [0, -4.1], [8, -4]];
  replay(group, rockShape, surface({ finish: 'stone', flatShading: true, color: 0x8a6a58 }), sites.flatMap((q) => rocks.map(([px, pz], i) => {
    const y = i < 4 ? -0.9 : -2, at = new THREE.Vector3(px, y, pz).multiplyScalar(STAGE).applyAxisAngle(UP, q.steering);
    return { x: q.x + at.x, y: q.y + at.y, z: q.z + at.z, l: STAGE * (i < 4 ? 1.5 : 1.3), a: STAGE * (i < 4 ? 2 : 1.3), steering: i * 2.1 };
  })));
  yield;

  const soldiers = sites.flatMap((_, k) => SQUADS.flatMap((squad, n) => POSTS.map(([px, pz, kneels], i) => ({
    stage: stages[k], squad, n, body: k * POSTS.length + i, x: squad.side * px, z: pz, kneels, phase: (i * 0.41 + n * 0.23 + k * 0.17) % 1,
    size: luck.between(1.7, 1.85), aim: luck.between(-2.2, 2.2), high: luck.between(1, 2),
  }))));
  const bodies = [];
  for (const squad of SQUADS) {
    const figure = soldierShape(squad.colors);
    bodies.push(instanced(group, squad.white ? painted(figure) : figure,
      squad.white ? new THREE.MeshBasicMaterial({ vertexColors: true }) : worn(0.35, { side: THREE.FrontSide, emissive: 0x302c28 }), sites.length * POSTS.length));
    yield;
  }
  const slits = instanced(group, slit(), glowing(), soldiers.length);
  const shots = instanced(group, bolt, new THREE.MeshBasicMaterial(), soldiers.length * SHOTS.length, (i) => soldiers[Math.floor(i / SHOTS.length)].squad.beam);
  const hits = instanced(group, new THREE.OctahedronGeometry(1, 0), spark(), soldiers.length * SHOTS.length, () => 0xffc070);

  const from = new THREE.Vector3(), to = new THREE.Vector3(), way = new THREE.Vector3(), world = new THREE.Matrix4();
  const stand = (mesh, i, stage) => { o.updateMatrix(); mesh.setMatrixAt(i, world.multiplyMatrices(stage, o.matrix)); };
  const pose = (time) => {
    soldiers.forEach((g, i) => {
      const u = (((time / CYCLE + g.phase) % 1) + 1) % 1, side = g.squad.side;
      // Up to fire, then down behind the barricade.
      const up = THREE.MathUtils.smoothstep(u, 0, 0.13) * (1 - THREE.MathUtils.smoothstep(u, 0.72, 0.84));
      const turn = Math.atan2(-side * COVER - g.x, g.aim - g.z * 0.65), low = (1 - up) * 1.1 + g.kneels * 0.5;
      o.position.set(g.x, -low, g.z);
      o.rotation.set((1 - up) * 0.35, turn, 0, 'YXZ');
      o.scale.setScalar(g.size);
      stand(bodies[g.n], g.body, g.stage);
      stand(slits, i, g.stage);
      SHOTS.forEach((leaves, n) => {
        const slot = i * SHOTS.length + n, aimZ = g.z * 0.35 + g.aim * (1 - n * 0.7), shot = ((u - leaves) * CYCLE) / BOLT_TIME, since = (shot - 1) * BOLT_TIME;
        // From the muzzle to a point on the other squad's cover.
        from.set(0.08, 1.4 * g.size - low, 1.15 * g.size).applyAxisAngle(UP, turn).add(o.position.set(g.x, 0, g.z));
        to.set(-side * (COVER - 0.5), g.high, aimZ);
        way.subVectors(to, from);
        const far = way.length(), long = 2.2;
        way.normalize();
        o.quaternion.setFromUnitVectors(FORWARD, way);
        const thick = shot >= 0 && shot <= 1 ? 0.16 : 0;
        o.position.copy(from).addScaledVector(way, long / 2 + (far - long) * THREE.MathUtils.clamp(shot, 0, 1));
        o.scale.set(thick, thick, long);
        stand(shots, slot, g.stage);
        const flash = since >= 0 && since < 0.18 ? Math.sin((since / 0.18) * Math.PI) : 0;
        o.position.copy(to);
        o.rotation.set(time * 9, time * 7, slot);
        o.scale.set(flash * 0.42, flash * 0.12, flash * 0.12);
        stand(hits, slot, g.stage);
      });
    });
    for (const m of [...bodies, slits, shots, hits]) m.instanceMatrix.needsUpdate = true;
  };
  pose(0);
  return pose;
}

// ---------- The battle overhead ----------
// Each pair is a craft and the one chasing it along the same path, a moment behind.
const PAIRS = [
  { x: 40, z: -60, wide: 130, long: 90, high: 36, rise: 9, speed: 0.31, phase: 0, prey: 0 },
  { x: -30, z: 60, wide: 100, long: 150, high: 50, rise: 11, speed: -0.25, phase: 2.2, prey: 1 },
  { x: 0, z: -20, wide: 160, long: 130, high: 64, rise: 8, speed: 0.22, phase: 4.1, prey: 0 },
];
const DELAY = 1.15, BOLT_EVERY = 1.9, BOLT_SPEED = 150;

function route(pair, time, out) {
  const a = time * pair.speed + pair.phase;
  return out.set(pair.x + Math.cos(a) * pair.wide + Math.sin(a * 2.3) * 25, pair.high + Math.sin(a * 1.7) * pair.rise, pair.z + Math.sin(a) * pair.long + Math.sin(a * 3.1) * 18);
}

export function createDogfight(group) {
  const metal = worn(1.1), lamps = glowing({ side: THREE.DoubleSide });
  const craft = [0, 1].map((side) => {
    const { body, lights } = raider(side);
    return { body: instanced(group, body, metal, PAIRS.length), lights: instanced(group, lights, lamps, PAIRS.length) };
  });
  const bolts = instanced(group, bolt, new THREE.MeshBasicMaterial({ fog: false }), PAIRS.length * 3, (i) => (PAIRS[Math.floor(i / 3)].prey ? 0xff5a32 : 0x56ff9e));
  // Brief bursts far away, small against the sky.
  const flashes = instanced(group, new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 4);
  const here = new THREE.Vector3(), next = new THREE.Vector3(), before = new THREE.Vector3(), aim = new THREE.Vector3();
  const fly = (side, i, pair, time) => {
    route(pair, time, here); route(pair, time + 0.12, next); route(pair, time - 0.12, before);
    o.position.copy(here);
    const heading = Math.atan2(next.x - here.x, next.z - here.z);
    const swing = Math.atan2(Math.sin(heading - Math.atan2(here.x - before.x, here.z - before.z)), Math.cos(heading - Math.atan2(here.x - before.x, here.z - before.z)));
    o.rotation.set(-Math.atan2(next.y - here.y, Math.hypot(next.x - here.x, next.z - here.z)), heading, THREE.MathUtils.clamp(-swing * 14, -1.1, 1.1), 'YXZ');
    o.scale.setScalar(2.4);
    place(craft[side].body, i); place(craft[side].lights, i);
  };
  return (time) => {
    PAIRS.forEach((pair, i) => {
      fly(pair.prey, i, pair, time);
      fly(1 - pair.prey, i, pair, time - DELAY);
      // A burst of three bolts, aimed where the prey was when each left.
      for (let n = 0; n < 3; n++) {
        const offset = i * 0.63 + n * 0.14, fired = Math.floor((time - offset) / BOLT_EVERY) * BOLT_EVERY + offset, age = time - fired;
        route(pair, fired - DELAY, here); route(pair, fired + 0.1, aim);
        aim.sub(here).normalize();
        o.position.copy(here).addScaledVector(aim, 10 + age * BOLT_SPEED);
        o.quaternion.setFromUnitVectors(FORWARD, aim);
        const thick = age < 0.55 ? 0.6 : 0;
        o.scale.set(thick, thick, 9);
        place(bolts, i * 3 + n);
      }
    });
    for (let i = 0; i < flashes.count; i++) {
      const every = 2.3 + i * 0.7, turn = Math.floor(time / every), age = time - turn * every;
      const luck = (k) => { const v = Math.sin((turn * 37 + i * 11 + k) * 12.9898) * 43758.5453; return v - Math.floor(v); };
      const a = luck(1) * Math.PI * 2, r = 330 + luck(2) * 90;
      o.position.set(Math.cos(a) * r, 60 + luck(3) * 90, Math.sin(a) * r);
      o.rotation.set(luck(4) * 6, luck(5) * 6, 0, 'XYZ');
      o.scale.setScalar(age < 0.3 ? Math.sin((age / 0.3) * Math.PI) * (3 + luck(6) * 3) : 0);
      place(flashes, i);
    }
    for (const m of [...craft.flatMap((c) => [c.body, c.lights]), bolts, flashes]) m.instanceMatrix.needsUpdate = true;
  };
}

// Twin anti-aircraft guns that now and then fire into the sky.
export function createGuns(group, sites) {
  const PITCH = 0.85;
  replay(group, shape([
    { geo: hex, y: 0.8, l: 3.6, a: 1.6, tint: CONCRETE }, { geo: tube, y: 2, l: 1.9, a: 0.9, tint: GUNMETAL },
    { geo: slope(0.7), y: 3.3, z: -0.3, l: 3.4, a: 1.9, p: 3, tint: OLIVE }, { x: 1.7, y: 3.2, l: 0.8, a: 1.1, p: 1.4, tint: DARK },
    ...[-0.8, 0.8].flatMap((x) => [
      { geo: tube, x, y: 3.6 + Math.sin(PITCH) * 3.2, z: Math.cos(PITCH) * 3.2, rx: Math.PI / 2 - PITCH, l: 0.22, a: 5.6, tint: STEEL },
      { geo: tube, x, y: 3.6 + Math.sin(PITCH) * 1.5, z: Math.cos(PITCH) * 1.5, rx: Math.PI / 2 - PITCH, l: 0.42, a: 2, tint: DARK },
    ]),
    { x: -1.45, y: 3.4, z: -0.3, l: 0.05, a: 0.4, p: 1.4, tint: RED },
  ]), worn(1), sites);
  const bolts = instanced(group, bolt, new THREE.MeshBasicMaterial({ color: 0xffd070, fog: false }), sites.length * 2);
  const way = new THREE.Vector3();
  return (time) => {
    sites.forEach((q, i) => {
      for (let n = 0; n < 2; n++) {
        const every = 3.4 + (i % 3) * 0.8, offset = i * 1.1 + n * 0.22, age = (((time - offset) % every) + every) % every;
        way.set(Math.sin(q.steering) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(q.steering) * Math.cos(PITCH));
        o.position.set(q.x, q.y + 3.6, q.z).addScaledVector(way, 6 + age * 130);
        o.quaternion.setFromUnitVectors(FORWARD, way);
        const thick = age < 1.1 ? 0.55 : 0;
        o.scale.set(thick, thick, 8);
        place(bolts, i * 2 + n);
      }
    });
    bolts.instanceMatrix.needsUpdate = true;
  };
}

// ---------- Smoke and embers ----------
// Puffs rise in columns from craters and wrecks. The GPU moves them, so they cost two draw calls in all.
export function createSmoke(group, columns, haze) {
  const luck = createSeededRandom(63);
  const points = (perColumn, high) => {
    const at = [], seed = [];
    for (const c of columns) for (let i = 0; i < perColumn; i++) {
      at.push(c.x + luck.between(-1, 1) * c.wide, c.y, c.z + luck.between(-1, 1) * c.wide);
      seed.push((i + luck() * 0.6) / perColumn, high * c.tall * luck.between(0.85, 1.1), c.wide);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 3));
    return g;
  };
  const uniforms = { time: { value: 0 }, tall: { value: 800 }, haze: { value: new THREE.Vector3(haze >> 16, (haze >> 8) & 255, haze & 255).divideScalar(255) } };
  const viewport = new THREE.Vector4();
  const cloud = (geometry, period, size, fragment, options) => {
    const m = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, ...options,
      vertexShader: `
        uniform float time, tall;
        attribute vec3 seed;
        varying float age, far_, turn;
        void main() {
          age = fract(time / ${period.toFixed(1)} + seed.x);
          turn = seed.x * 40.0;
          vec3 p = position + vec3(age * age * 9.0 + sin(age * 7.0 + turn) * 1.3, age * seed.y, age * age * 4.0);
          vec4 v = viewMatrix * vec4(p, 1.0);
          far_ = smoothstep(170.0, 520.0, -v.z);
          gl_Position = projectionMatrix * v;
          gl_PointSize = min(220.0, ${size} * projectionMatrix[1][1] * tall * 0.5 / max(1.0, -v.z));
        }`,
      fragmentShader: `uniform vec3 haze; varying float age, far_, turn; void main() { vec2 p = gl_PointCoord - 0.5; ${fragment}
        #include <screen_color>
      }`,
    }));
    m.frustumCulled = false;
    m.onBeforeRender = (renderer) => { uniforms.tall.value = renderer.getCurrentViewport(viewport).w; };
    group.add(m);
  };
  cloud(points(12, 44), 15, '(2.0 + age * 9.0) * seed.z', `
    float lumps = 0.07 * sin(atan(p.y, p.x) * 5.0 + turn) + 0.05 * sin(p.x * 17.0 + turn) * sin(p.y * 15.0 - turn);
    float a = (1.0 - smoothstep(0.22, 0.48, length(p) + lumps)) * smoothstep(0.0, 0.07, age) * (1.0 - age) * 0.85;
    if (a < 0.02) discard;
    vec3 smoke = mix(vec3(0.13, 0.11, 0.11), vec3(0.42, 0.37, 0.36), age + 0.5 * max(0.0, -p.y));
    smoke += vec3(0.6, 0.22, 0.05) * max(0.0, 0.22 - age) * 2.5;
    gl_FragColor = vec4(mix(smoke, haze, far_), a * (1.0 - 0.6 * far_));`);
  cloud(points(14, 14), 3, '(0.3 + 1.6 * max(0.0, 0.25 - age) * seed.z)', `
    float a = (1.0 - smoothstep(0.2, 0.5, length(p))) * (1.0 - age) * (0.6 + 0.4 * sin(turn + age * 30.0));
    if (a < 0.02) discard;
    gl_FragColor = vec4(1.0, 0.55, 0.15, a);`, { blending: THREE.AdditiveBlending });
  return (time) => { uniforms.time.value = time; };
}
