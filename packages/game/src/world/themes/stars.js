import * as THREE from 'three';
import { createSeededRandom, replay, shape, vertexColored, paintwork, roadsidePoints, offTrackPoints, distanceToTrack, SMALL_BALL, CUBE } from '../workshop.js';
import { createRoad, createStartGate, barrierWallPositions } from '../road.js';
import { HAZE, PLANET_YAW, bakeSky, duskSky } from './stars-sky.js';
import { GUNMETAL, DARK, STEEL, CONCRETE, AMBER, RED, worn, glowing, pack, indexQuads, slope } from './stars-kit.js';
import { strikeFighter, gunship, bomber, wreck, cruiser } from './stars-ships.js';
import * as base from './stars-base.js';
import { createFirefight, LEDGE, createDogfight, createGuns, createSmoke } from './stars-battle.js';
import { surface } from '../../look/look.js';

// A besieged outpost on a dusty moon at dusk: canyon rock, bunkers, hangars and towers, military ships on their slabs,
// a war cruiser circling overhead, a chase in the sky and squads trading fire on rock ledges around the lap.
export const sky = { backgroundColor: HAZE, fogColor: HAZE, fogNear: 160, fogFar: 520, high: 0xc6d2f4, low: 0x8a6a54, light: 2, sunIntensity: 2.5, sunColor: 0xffc894, sunOffset: [-42, 56, 28] };
const GROUND = -4;
const SHIP_SIZE = 1.55; // Ships are large enough to be recognized from a kart at full speed.
const SLAB_SIZE = 1.25, DECK_HEIGHT = 2; // A ship's slab, raised so the whole ship shows over the wall.

// ---------- Road ----------
function* createPavement(group, T, luck) {
  // Scorch marks where shots have hit the road: a ragged dark patch, a segment along and a tile across.
  const marks = Array.from({ length: 34 }, () => ({ i: Math.floor(luck() * T.pos.length), x: Math.floor(luck() * 6), r: luck.between(1, 2.6) }));
  const plates = [0x5a5b60, 0x55565b, 0x5f5f63, 0x525358], plate = Array.from({ length: 997 }, () => luck.one(plates));
  const scorched = (i, x) => {
    for (const m of marks) {
      const along = (i - m.i) / (m.r * 2), across = (x - m.x) * 2, far = Math.hypot(along, across / 0.8) + 0.35 * Math.sin(i * 1.7 + x * 2.3);
      if (far < m.r) return far < m.r * 0.5 ? 0x34302f : 0x45413f;
    }
    return null;
  };
  yield* createRoad(group, T, {
    tiles: 6,
    edge: (i) => ((i >> 3) % 2 ? 0x8a7462 : 0x826d5c),
    road: (i, x) => scorched(i, x) ?? (i % 9 === 0 ? 0x44454a : plate[(Math.floor(i / 9) * 13 + x * 7) % 997]),
    curb: (i) => ((i >> 2) % 2 ? 0xe4dfd2 : 0xa9362c),
    risk: 0xd9a520, start: [0xe8e4da, 0x24252a],
    walls: (stripe, l, barrierWall) => {
      // Armored concrete with a band of warning stripes along some stretches.
      stripe(barrierWall(l), -0.06, barrierWall(l), 0.28, (i) => ((i >> 6) % 3 ? 0x55524e : (i >> 1) % 2 ? 0xd9a520 : 0x26252a));
      stripe(barrierWall(l), 0.28, barrierWall(l), 0.95, (i) => ((i >> 3) % 5 ? CONCRETE : 0x78736a));
      stripe(barrierWall(l), 0.95, barrierWall(l, 0.7), 0.95, () => 0x5a5d64);
      stripe(barrierWall(l, 0.7), 0.95, barrierWall(l, 1.4), { ground: GROUND }, (i) => ((i >> 4) % 2 ? 0x6b564a : 0x745e50));
    },
  });
  yield;
  // The road's strips share their corners, which spares a third of their memory.
  for (const strip of group.children) if (!strip.geometry.index) {
    indexQuads(strip.geometry);
    pack(strip.geometry);
    yield;
  }
  // Metal buttresses with a lamp on every fourth, and lights set into the pavement.
  const posts = barrierWallPositions(T, 8, 0);
  replay(group, shape([{ y: 0.55, l: 0.6, a: 1.3, p: 1, tint: GUNMETAL }, { y: 1.26, l: 0.7, a: 0.14, p: 1.1, tint: DARK }]), vertexColored(), posts);
  replay(group, CUBE, new THREE.MeshBasicMaterial({ color: 0xffb347 }), posts.filter((q) => q.number % 3 === 0).map((q) => ({ ...q, y: q.y + 1.45, l: 0.28, a: 0.22, p: 0.5 })));
  yield;
  const f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() }, lane = [];
  for (let s = 8; s < T.LENGTH - 4; s += 12) {
    T.frame(s, f);
    for (const side of [-1, 1]) lane.push({ x: f.p.x + f.r.x * side * 17.4, y: f.p.y + 0.04, z: f.p.z + f.r.z * side * 17.4, steering: Math.atan2(f.t.x, f.t.z), l: 0.3, a: 0.06, p: 1.1 });
  }
  replay(group, CUBE, new THREE.MeshBasicMaterial({ color: 0xbfdcff }), lane);
}

// ---------- Ground ----------
function* createGround(group, luck) {
  const SIZE = 1200, CELLS = 80, plane = new THREE.PlaneGeometry(SIZE, SIZE, CELLS, CELLS).rotateX(-Math.PI / 2);
  const at = plane.attributes.position, colors = new Float32Array(at.count * 3), dust = new THREE.Color(0x9a7c66), rock = new THREE.Color(0x6e5a54), ash = new THREE.Color(0x58504e), tint = new THREE.Color();
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), z = at.getZ(i), blend = Math.sin(x * 0.031 + Math.sin(z * 0.023) * 2) + Math.sin(z * 0.037 - x * 0.012);
    tint.copy(dust).lerp(rock, THREE.MathUtils.smoothstep(blend, 0.1, 1.1)).lerp(ash, THREE.MathUtils.smoothstep(-blend, 0.6, 1.5));
    tint.multiplyScalar(0.9 + luck() * 0.2);
    colors.set([tint.r, tint.g, tint.b], i * 3);
    if (i % 1600 === 1599) yield;
  }
  plane.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // Grit, pebbles and cracks.
  const grit = paintwork(256, 256, (x) => {
    x.fillStyle = '#dcdcdc'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1500; i++) { x.fillStyle = luck.one(['#b4b4b4', '#c6c6c6', '#f6f6f6', '#9a9a9a']); x.beginPath(); x.arc(luck() * 256, luck() * 256, luck.between(0.5, 2.6), 0, 7); x.fill(); }
    x.strokeStyle = '#8a8a8a'; x.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      let px = luck() * 256, py = luck() * 256;
      x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 4; k++) { px += luck.between(-18, 18); py += luck.between(-18, 18); x.lineTo(px, py); }
      x.stroke();
    }
  }, { repeats: true });
  grit.repeat.set(48, 48);
  const ground = new THREE.Mesh(plane, surface({ finish: 'stone', map: grit, vertexColors: true }));
  ground.position.y = GROUND;
  group.add(ground);
}

// ---------- The war cruiser ----------
const LAP_TIME = 90, CRUISER_SIZE = 1.35, ORBIT = { x: 0, z: -18, wide: 190, long: 240, high: 76 };
function* createCruiser(group) {
  const { body, lights, flames } = yield* cruiser();
  const ship = new THREE.Group(), flame = new THREE.Mesh(flames, glowing({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  flame.position.z = -46;
  ship.add(new THREE.Mesh(body, worn(3.2, { fog: false, emissive: 0x262a36 })), new THREE.Mesh(lights, glowing({ fog: false })), flame);
  ship.rotation.order = 'YXZ';
  ship.scale.setScalar(CRUISER_SIZE);
  group.add(ship);
  return (time) => {
    const a = (time / LAP_TIME) * Math.PI * 2 + 0.6;
    ship.position.set(ORBIT.x + Math.cos(a) * ORBIT.wide, ORBIT.high + 2 * Math.sin(a * 3), ORBIT.z + Math.sin(a) * ORBIT.long);
    // It leans slightly into its own turn.
    ship.rotation.set(0, Math.atan2(-Math.sin(a) * ORBIT.wide, Math.cos(a) * ORBIT.long), 0.07);
    ship.updateMatrix();
    flame.scale.z = 1 + 0.1 * Math.sin(time * 13);
    flame.updateMatrix();
    ship.updateMatrixWorld(true);
  };
}

export function* build(group, T) {
  const luck = createSeededRandom(131);
  yield* createPavement(group, T, luck);
  yield;
  yield* createGround(group, luck);
  yield;

  const f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), k: 0 };
  const rockShape = base.boulder(luck);
  const taken = [];
  const free = (x, z, wide) => taken.every((q) => Math.hypot(q.x - x, q.z - z) > q.wide + wide);
  // Only low scenery stands in the corner of the sky where the podium shows the planet.
  const gate = T.frame(30, f).p.clone();
  const behindPodium = (x, z) => Math.abs(THREE.MathUtils.radToDeg(Math.atan2(x - gate.x, z - gate.z)) - PLANET_YAW + 6) < 30;

  // A long plot right against the wall, where the driver sees it. It never takes the inside of a curve,
  // where anything tall would hide the road ahead.
  const roadside = (near, along, across, preferred) => {
    // The preferred side is searched first, a little way along the lap, before the other one.
    for (const [side, steps] of [[preferred, 13], [-preferred, 13], [preferred, 25], [-preferred, 25]]) {
      for (let step = 0; step < steps; step++) {
        const s = (near + Math.ceil(step / 2) * (step % 2 ? 12 : -12) + T.LENGTH) % T.LENGTH;
        let inside = false;
        for (let ds = -40; ds <= 20; ds += 10) inside ||= T.frame((s + ds + T.LENGTH) % T.LENGTH, f).k * side > 0.011;
        if (inside) continue;
        T.frame(s, f);
        for (const extra of [0, 3, 6]) {
          const d = (T.grassAt(s, side) + across + 1.5 + extra) * side, x = f.p.x + f.r.x * d, z = f.p.z + f.r.z * d;
          const fits = [-1, -0.5, 0, 0.5, 1].every((u) => [-1, 0, 1].every((v) => {
            const px = x + f.t.x * u * along + f.r.x * v * across, pz = z + f.t.z * u * along + f.r.z * v * across;
            return distanceToTrack(T, px, pz) > 1 && free(px, pz, 1) && !(behindPodium(px, pz) && Math.hypot(px - gate.x, pz - gate.z) < 150);
          }));
          if (!fits) continue;

          for (const u of [-0.6, 0, 0.6]) taken.push({ x: x + f.t.x * u * along, z: z + f.t.z * u * along, wide: Math.max(across, along * 0.5) });
          return { x, z, road: f.p.y, side, t: f.t.clone(), r: f.r.clone() };
        }
      }
    }
    return null;
  };

  // Firefights on ledges around the lap, the first one in sight of the starting grid.
  const ledges = [[190, -1], [520, -1], [1150, -1], [1452, -1]].map(([s, side]) => roadside(s, LEDGE.along, LEDGE.across, side)).filter(Boolean)
    .map((q) => ({ x: q.x, y: q.road + LEDGE.up, z: q.z, steering: Math.atan2(q.t.x, q.t.z) - (q.side * Math.PI) / 2 }));
  const fight = yield* createFirefight(group, luck, rockShape, ledges);
  yield;

  // Ships on their slabs, side-on to the road with their noses turned a little toward the karts coming.
  const designs = [];
  for (const design of [strikeFighter, gunship, bomber]) {
    designs.push(design());
    yield;
  }
  const fleet = [[], [], []], slabs = [], lamps = [];
  const RADIUS = base.PAD * SLAB_SIZE;
  const moorings = [[55, 1], [300, -1], [410, -1], [640, -1], [700, -1], [1270, -1], [1350, 1], [1060, -1]];
  for (const [n, [s, side]] of moorings.entries()) {
    const q = roadside(s, RADIUS, RADIUS, side);
    if (q) {
      const spot = { x: q.x, y: q.road + DECK_HEIGHT, z: q.z, steering: Math.atan2(-q.t.x - q.r.x * q.side * 0.5, -q.t.z - q.r.z * q.side * 0.5) };
      slabs.push({ ...spot, l: SLAB_SIZE });
      fleet[n % 3].push({ ...spot, l: SHIP_SIZE });
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) / 8) * Math.PI * 2;
        lamps.push({ x: spot.x + Math.cos(a) * (RADIUS - 0.8), y: spot.y + 0.2, z: spot.z + Math.sin(a) * (RADIUS - 0.8), l: 0.22 });
      }
    }
    yield;
  }
  replay(group, base.landingSlab(), worn(2.2), slabs);
  const metal = worn(1.3), lit = glowing();
  lit.side = THREE.DoubleSide;
  designs.forEach(({ body, lights }, n) => { replay(group, body, metal, fleet[n]); replay(group, lights, lit, fleet[n]); });
  const beacons = new THREE.MeshBasicMaterial({ color: AMBER });
  replay(group, new THREE.OctahedronGeometry(1, 1), beacons, lamps);
  yield;

  // A place beside the road, outside the walls, as near the given point of the lap as there is room for.
  const beside = (near, wide, preferOutside = true) => {
    for (let attempt = 0; attempt < 72; attempt++) {
      const s = (near + ((attempt % 12) - 6) * 14 + T.LENGTH) % T.LENGTH;
      T.frame(s, f);
      const side = ((f.k > 0) === preferOutside ? -1 : 1) * (attempt % 24 < 12 ? 1 : -1);
      const d = T.grassAt(s, side) + wide + 3.5 + Math.floor(attempt / 24) * 6, x = f.p.x + f.r.x * d * side, z = f.p.z + f.r.z * d * side;
      if (distanceToTrack(T, x, z) < wide + 2.5 || !free(x, z, wide + 3) || (behindPodium(x, z) && Math.hypot(x - gate.x, z - gate.z) < 220)) continue;
      taken.push({ x, z, wide });
      // It faces the road and a little back along it, to meet the karts.
      return { x, z, y: f.p.y - 0.2, steering: Math.atan2(-f.r.x * side - f.t.x * 0.8, -f.r.z * side - f.t.z * 0.8) };
    }
    return null;
  };

  // Downed fighters, hangars, bunkers, towers and guns near the road.
  const wrecks = [250, 900, 1330].map((s) => beside(s, 11)).filter(Boolean);
  yield;
  replay(group, wreck(), metal, wrecks.map((q, i) => ({ ...q, y: GROUND, steering: q.steering + 1.4 + i, l: 1.3 })));
  yield;
  const sites = (list, wide, preferOutside) => list.map((s) => beside(s, wide, preferOutside)).filter(Boolean);
  const hangars = sites([130, 560, 1000, 1210], 18);
  yield;
  const bunkers = sites([40, 330, 470, 700, 830, 1120, 1420], 10);
  yield;
  const radars = sites([210, 640, 1060, 1390], 6), shields = sites([390, 780, 1270], 6);
  yield;
  const guns = sites([90, 520, 940, 1180], 6), tanks = sites([290, 730, 1340], 11);
  yield;
  const both = ([body, lights], list, material = metal) => { replay(group, body, material, list); replay(group, lights, lit, list); };
  // Hangar shells and radar dishes are single sheets, seen from both sides.
  const sheet = worn(1.3, { side: THREE.DoubleSide });
  // The buildings stand on rock shelves level with the road, so they show over its walls. Each shelf's flat top
  // is as wide and deep as what stands on it.
  const sized = (list, l) => list.map((q) => ({ ...q, y: q.y + 0.6, l }));
  const TOP = 0.86, shelves = [[hangars, 31, 27], [bunkers, 20, 16], [radars, 9, 9], [shields, 11, 11], [guns, 11, 11], [tanks, 20, 28]]
    .flatMap(([list, wide, deep]) => list.map((q) => {
      const tall = q.y + 0.6 - GROUND + 0.5;
      return { x: q.x, y: GROUND - 0.5 + tall / 2, z: q.z, l: wide / TOP, a: tall, p: deep / TOP, steering: q.steering };
    }));
  replay(group, slope(TOP), surface({ finish: 'stone', color: 0x75594a, flatShading: true }), shelves);
  both(base.hangar(), sized(hangars, 1.25), sheet);
  replay(group, designs[0].body, metal, sized(hangars, 1.2).map((q) => ({ ...q, y: q.y + 0.2 })));
  yield;
  both(base.bunker(), sized(bunkers, 1.35));
  yield;
  replay(group, base.radarMast(), metal, sized(radars, 1.3));
  const dishAt = sized(radars, 1.3).map((q) => ({ ...q, y: q.y + (base.RADAR_HEIGHT + 2.8) * 1.3 }));
  const dishes = replay(group, base.radarDish(), sheet, dishAt);
  both(base.shieldTower(), sized(shields, 1.25));
  replay(group, base.fuelTanks(), metal, sized(tanks, 1.3));
  yield;
  const fireGuns = createGuns(group, sized(guns, 1.4));
  yield;

  // Floodlights, masts and defences along the walls.
  const posts = roadsidePoints(T, luck, { each: 110, fromOffset: 3, until: 5, clearance: 3, startPoint: 30 }).filter((q) => q.trackSide < 0 && free(q.x, q.z, 2));
  both(base.floodlight(), posts.map((q) => ({ x: q.x, y: GROUND, z: q.z, l: 1.1, steering: q.facingTrack + (q.trackSide * Math.PI) / 2 })));
  yield;
  const spots = offTrackPoints(T, luck, { howMany: 26, area: 260, clearance: 12 }).filter((q) => free(q.x, q.z, 5));
  replay(group, base.antenna(), vertexColored(), spots.filter((q) => !behindPodium(q.x, q.z)).slice(0, 14).map((q) => ({ ...q, y: GROUND, l: luck.between(0.8, 1.4), steering: luck() * 6 })));
  yield;
  const defences = roadsidePoints(T, luck, { each: 21, fromOffset: 4, until: 11, clearance: 4, startPoint: 3 }).filter((q) => free(q.x, q.z, 3))
    .map((q) => ({ x: q.x, y: GROUND + 0.1, z: q.z, steering: q.heading + luck.between(-0.4, 0.4) + Math.PI / 2, l: 1.3 }));
  yield;
  const bags = base.sandbags(), walls = base.barrier();
  replay(group, base.trap(), metal, defences.filter((_, i) => i % 3 === 0));
  replay(group, bags, metal, defences.filter((_, i) => i % 3 === 1));
  replay(group, walls, metal, defences.filter((_, i) => i % 3 === 2));
  yield;

  // Craters, some of them still burning.
  const craters = offTrackPoints(T, luck, { howMany: 48, area: 220, clearance: 12 }).filter((q) => free(q.x, q.z, 6))
    .map((q) => ({ x: q.x, y: GROUND, z: q.z, l: luck.between(2.5, 6), steering: luck() * 6 }));
  craters.forEach((q) => { q.a = q.l * 0.7; q.p = q.l; });
  yield;
  replay(group, base.crater(luck), vertexColored(), craters);
  const burning = craters.filter((q) => distanceToTrack(T, q.x, q.z) > 40 && !behindPodium(q.x, q.z)).filter((_, i) => i % 2 === 0).slice(0, 11);
  // Distant fires frame the podium's view without covering the planet.
  const fires = [[76, 150], [88, 230], [134, 170], [150, 120]].map(([yaw, far]) => {
    const a = THREE.MathUtils.degToRad(yaw);
    return { x: gate.x + Math.sin(a) * far, z: gate.z + Math.cos(a) * far, l: 5 };
  }).filter((q) => distanceToTrack(T, q.x, q.z) > 24);
  burning.push(...fires);
  const smoke = createSmoke(group, [
    ...burning.map((q) => ({ x: q.x, y: GROUND + 0.5, z: q.z, wide: q.l * 0.4, tall: 1.2 })),
    ...wrecks.map((q) => ({ x: q.x, y: GROUND + 1.5, z: q.z, wide: 1, tall: 0.6 })),
  ], HAZE);
  replay(group, new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7a22 }), burning.map((q) => ({ x: q.x, y: GROUND + 0.16, z: q.z, l: q.l * 0.34 })));
  yield;

  // Boulders, mesas in the middle distance and canyon walls around the horizon.
  const rocks = [...roadsidePoints(T, luck, { each: 15, fromOffset: 6, until: 18, clearance: 6, startPoint: 9 }), ...offTrackPoints(T, luck, { howMany: 100, area: 320, clearance: 10 })]
    .filter((q) => free(q.x, q.z, 3)).map((q) => ({ x: q.x, y: GROUND, z: q.z, l: luck.between(0.7, 2.6), a: luck.between(0.5, 2), p: luck.between(0.7, 2.6), steering: luck() * 6, tint: luck.one([0x8a6c5a, 0x6e5850, 0x9c7c62]) }));
  replay(group, rockShape, surface({ finish: 'stone', flatShading: true }), rocks);
  yield;
  const stone = surface({ finish: 'stone', vertexColors: true, flatShading: true });
  const forms = [base.mesa(luck), base.mesa(luck, 9), base.mesa(luck, 13)], masses = [[], [], []];
  offTrackPoints(T, luck, { howMany: 60, area: 340, clearance: 34 }).filter((q) => free(q.x, q.z, 14)).slice(0, 30).forEach((q, i) => {
    const l = luck.between(14, 30);
    masses[i % 3].push({ x: q.x, y: GROUND, z: q.z, l, a: luck.between(8, 24) * (behindPodium(q.x, q.z) ? 0.3 : 1), p: l * luck.between(0.6, 1.3), steering: luck() * 6 });
  });
  yield;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + luck() * 0.08, r = luck.between(350, 450), l = luck.between(48, 90), x = Math.sin(a) * r, z = Math.cos(a) * r;
    masses[i % 3].push({ x, y: GROUND, z, l, a: luck.between(26, 72) * (behindPodium(x, z) ? 0.3 : 1), p: l * luck.between(0.5, 1), steering: luck() * 6 });
  }
  forms.forEach((g, i) => replay(group, g, stone, masses[i]));
  yield;

  const moveCruiser = yield* createCruiser(group);
  yield;
  const fly = createDogfight(group);
  yield;
  const heavens = duskSky(yield* bakeSky());
  group.add(...heavens.meshes);
  buildGate(group, T);
  yield;
  const shapes = new Set();
  group.traverse((o) => { if (o.geometry && o.geometry !== CUBE && o.geometry !== SMALL_BALL) shapes.add(o.geometry); });
  let packed = 0;
  for (const geometry of shapes) {
    pack(geometry);
    packed += geometry.attributes.position?.count ?? 0;
    if (packed > 6000) { packed = 0; yield; }
  }

  const axis = new THREE.Object3D();
  group.userData.animate = (time) => {
    heavens.time.value = time;
    beacons.color.setHex(AMBER).multiplyScalar(0.45 + 0.55 * THREE.MathUtils.clamp(0.5 + 2 * Math.sin(time * 2.4), 0, 1));
    dishAt.forEach((q, i) => {
      axis.position.set(q.x, q.y, q.z);
      axis.scale.setScalar(q.l);
      axis.rotation.set(0, time * 0.7 + i * 2, 0);
      axis.updateMatrix();
      dishes.setMatrixAt(i, axis.matrix);
    });
    if (dishes) dishes.instanceMatrix.needsUpdate = true;
    fight(time);
    fly(time);
    fireGuns(time);
    smoke(time);
    moveCruiser(time);
  };
  group.userData.animate(0);
}

// An industrial gantry holds the banner between two braced towers with floodlights.
function buildGate(group, T) {
  createStartGate(group, T, (gate, x, l) => {
    const parts = [{ y: 0.6, l: 3.4, a: 1.2, p: 3.4, tint: CONCRETE }, { y: 15.4, l: 3, a: 0.5, p: 2, tint: DARK }];
    for (const px of [-0.85, 0.85]) for (const pz of [-0.85, 0.85]) parts.push({ x: px, y: 8, z: pz, l: 0.32, a: 14.8, p: 0.32, tint: GUNMETAL });
    for (let n = 0; n < 6; n++) for (const side of [-0.85, 0.85]) parts.push(
      { y: 2 + n * 2.3, z: side, rz: n % 2 ? 0.93 : -0.93, l: 2.7, a: 0.18, p: 0.18, tint: STEEL },
      { x: side, y: 2 + n * 2.3, rx: n % 2 ? 0.93 : -0.93, l: 0.18, a: 0.18, p: 2.7, tint: STEEL },
    );
    for (const y of [3.2, 3.9]) parts.push({ y, z: 0.9, l: 2.1, a: 0.4, p: 0.12, tint: 0xd9a520 });
    // An arm reaches back over the road side to carry the lamps.
    parts.push({ x: -l * 1.9, y: 15.6, l: 3.8, a: 0.35, p: 0.6, tint: GUNMETAL }, { x: -l * 3.4, y: 15.2, l: 2, a: 0.8, p: 0.7, tint: DARK });
    const tower = new THREE.Mesh(shape(parts), worn(1.2));
    tower.position.x = x;
    tower.castShadow = true;
    const lamps = new THREE.Mesh(shape([
      ...[-0.55, 0.55].flatMap((q) => [1, -1].map((z) => ({ x: -l * 3.4 + q, y: 15.1, z: z * 0.37, l: 0.7, a: 0.5, p: 0.04, tint: 0xfff2d2 }))),
      { geo: SMALL_BALL, y: 16, l: 0.3, tint: RED },
    ]), glowing());
    lamps.position.x = x;
    gate.add(tower, lamps);
  }, [0xe8e4da, 0x24252a]);
  // The banner's blocks merge into one shape, which spares a draw call for each.
  const gate = group.children.at(-1), blocks = gate.children.filter((m) => m.geometry === CUBE);
  const banner = new THREE.Mesh(shape(blocks.map((m) => ({ x: m.position.x, y: m.position.y, z: m.position.z, l: m.scale.x, a: m.scale.y, p: m.scale.z, tint: m.material.color.getHex() }))), vertexColored());
  gate.remove(...blocks);
  gate.add(banner);
}
