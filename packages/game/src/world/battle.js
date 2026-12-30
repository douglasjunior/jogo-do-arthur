// The life of the outpost of the stars track: squads trading fire, the chase overhead, the guns, the great ship and the smoke.
// Every pose comes straight from the clock of the race, which may stop, jump or start again.
import * as pc from 'playcanvas';
import * as THREE from 'three';
import { device } from '../draw/screen.js';
import { ball, toy } from '../draw/materials.js';

const FORWARD = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0), { clamp, smoothstep } = THREE.MathUtils;
const o = new THREE.Object3D(), pose = () => { o.updateMatrix(); return o.matrix; };
o.rotation.order = 'YXZ';
const BRIGHT = { blendType: pc.BLEND_ADDITIVEALPHA, depthWrite: false };
const fraction = (v) => v - Math.floor(v);
const chance = (n) => fraction(Math.sin(n * 12.9898) * 43758.5453); // From 0 to 1, always the same for the same number.

// ---------- Squads ----------
const STAGE = 1.8; // The soldiers tower over the karts so that the fight can be seen from the road.
const SQUADS = [{ name: 'soldier0', side: -1, beam: 0xff4a2a }, { name: 'soldier1', side: 1, beam: 0x49ff9c }];
const COVER = 5.2, CYCLE = 2.7, BOLT_TIME = 0.32, SHOTS = [0.2, 0.36, 0.52], MUZZLE = { x: 0.06, y: 1.13, z: 1.15 };
// A soldier of the model, in meters: where the hips and the ankles are, how long each bone is, and how far it can crouch.
const HIPS = 0.8, ANKLE = 0.14, THIGH = 0.345, SHIN = 0.335, CROUCH = 0.4, KNEEL = 0.27, LEAN = 0.42;

// The squads fire along their own ledge, never toward the track.
// `posts` says where each soldier stands: meters from the middle toward its own side, depth, and whether it kneels.
function createSquads(things, ledges, posts) {
  const stages = ledges.map(([x, y, z, yaw]) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, yaw), new THREE.Vector3().setScalar(STAGE)));
  const total = stages.length * posts.length, thighs = things.actors('thigh', total * 4), boots = things.actors('boot', total * 4);
  const soldiers = SQUADS.flatMap(({ name, side, beam }, n) => {
    const bodies = things.actors(name, total), shins = things.actors(`shin${n}`, total * 2), bolts = things.actors('bolt', bodies.length * SHOTS.length, { tint: beam }), hits = things.actors('spark', bodies.length * SHOTS.length, { look: BRIGHT });
    return stages.flatMap((stage, k) => posts.map(([x, z, kneels], i) => {
      const slot = k * posts.length + i, seed = slot * 3 + n * 101, mine = (list) => list.slice(slot * SHOTS.length, (slot + 1) * SHOTS.length);
      return { stage, side, x: side * x, z, kneels, body: bodies[slot], legs: [-1, 1].map((side, j) => ({ side, thigh: thighs[(n * total + slot) * 2 + j], shin: shins[slot * 2 + j], boot: boots[(n * total + slot) * 2 + j] })), bolts: mine(bolts), hits: mine(hits), phase: fraction(i * 0.41 + n * 0.23 + k * 0.17), size: 1.7 + chance(seed + 1) * 0.15, aim: chance(seed + 2) * 4.4 - 2.2, high: 0.6 + chance(seed + 3) * 0.6 };
    }));
  });
  const from = new THREE.Vector3(), to = new THREE.Vector3(), way = new THREE.Vector3(), world = new THREE.Matrix4(), figure = new THREE.Matrix4();
  const on = (stage) => world.multiplyMatrices(stage, pose());
  const hip = new THREE.Vector3(), knee = new THREE.Vector3(), ankle = new THREE.Vector3(), bone = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
  const part = (move, at, end) => {
    o.position.copy(at);
    if (end) o.quaternion.setFromUnitVectors(DOWN, bone.subVectors(end, at).normalize()); else o.rotation.set(0, 0, 0);
    o.scale.setScalar(1);
    move(on(figure));
  };
  // The boots stay on the ground, one ahead of the other, and the knees bend forward as much as the hips go down.
  function bend({ side, thigh, shin, boot }, crouch) {
    hip.set(side * 0.13, HIPS - crouch, 0);
    ankle.set(side * 0.17, ANKLE, side * -(0.05 + crouch * 0.6));
    const long = bone.subVectors(ankle, hip).length(), near = Math.min(1, (THIGH ** 2 - SHIN ** 2 + long ** 2) / (2 * long * THIGH));
    knee.set(0, -bone.z, bone.y).multiplyScalar(-1).normalize().multiplyScalar(THIGH * Math.sqrt(1 - near ** 2)).addScaledVector(bone, (THIGH * near) / long).add(hip);
    part(thigh, hip, knee);
    part(shin, knee, ankle);
    part(boot, ankle);
  }
  return (time) => {
    for (const g of soldiers) {
      const u = fraction(time / CYCLE + g.phase), up = smoothstep(u, 0, 0.13) * (1 - smoothstep(u, 0.72, 0.84)); // Up to fire, then down behind the cover.
      const turn = Math.atan2(-g.side * COVER - g.x, g.aim - g.z * 0.65), crouch = Math.min(CROUCH, (1 - up) * CROUCH + g.kneels * KNEEL);
      o.position.set(g.x, 0, g.z);
      o.rotation.set(0, turn, 0);
      o.scale.setScalar(g.size);
      figure.copy(on(g.stage));
      for (const leg of g.legs) bend(leg, crouch);
      o.position.set(0, HIPS - crouch, 0);
      o.rotation.set((1 - up) * LEAN, 0, 0);
      g.body(on(figure));
      SHOTS.forEach((leaves, n) => {
        const shot = ((u - leaves) * CYCLE) / BOLT_TIME, since = (shot - 1) * BOLT_TIME, flies = shot >= 0 && shot <= 1, bursts = since >= 0 && since < 0.18;
        if (!flies) g.bolts[n](null);
        if (!bursts) g.hits[n](null);
        if (!flies && !bursts) return;
        // From the muzzle to a point on the cover of the other squad.
        from.set(MUZZLE.x, (MUZZLE.y - crouch) * g.size, MUZZLE.z).applyAxisAngle(UP, turn).add(o.position.set(g.x, 0, g.z));
        to.set(-g.side * (COVER - 0.5), g.high, g.z * 0.35 + g.aim * (1 - n * 0.7));
        if (flies) {
          const long = 2.2, far = way.subVectors(to, from).length();
          o.quaternion.setFromUnitVectors(FORWARD, way.normalize());
          o.position.copy(from).addScaledVector(way, long / 2 + (far - long) * shot);
          o.scale.set(0.16, 0.16, long);
          g.bolts[n](on(g.stage));
        } else {
          o.position.copy(to);
          o.rotation.set(0, 0, 0);
          o.scale.setScalar(Math.sin((since / 0.18) * Math.PI) * 0.3);
          g.hits[n](on(g.stage));
        }
      });
    }
  };
}

// ---------- The chase overhead ----------
// Each pair is a craft and the one that follows it on the same path, a moment behind.
const PAIRS = [
  { x: 40, z: -60, wide: 130, long: 90, high: 36, rise: 9, speed: 0.31, phase: 0, prey: 0 },
  { x: -30, z: 60, wide: 100, long: 150, high: 50, rise: 11, speed: -0.25, phase: 2.2, prey: 1 },
  { x: 0, z: -20, wide: 160, long: 130, high: 64, rise: 8, speed: 0.22, phase: 4.1, prey: 0 },
];
const DELAY = 1.15, BOLT_EVERY = 1.9, BOLT_SPEED = 150, BURST = 3, FLASHES = 4;
function route(pair, time, out) {
  const a = time * pair.speed + pair.phase;
  return out.set(pair.x + Math.cos(a) * pair.wide + Math.sin(a * 2.3) * 25, pair.high + Math.sin(a * 1.7) * pair.rise, pair.z + Math.sin(a) * pair.long + Math.sin(a * 3.1) * 18);
}
function createChase(things) {
  const sky = { fog: false }, craft = [0, 1].map((side) => things.actors(`raider${side}`, PAIRS.length, sky));
  const bolts = PAIRS.map(({ prey }) => things.actors('bolt', BURST, { ...sky, tint: prey ? 0xff5a32 : 0x56ff9e })), flashes = things.actors('spark', FLASHES, { ...sky, look: BRIGHT });
  const here = new THREE.Vector3(), next = new THREE.Vector3(), before = new THREE.Vector3(), aim = new THREE.Vector3();
  const fly = (move, pair, time) => {
    route(pair, time, here); route(pair, time + 0.12, next); route(pair, time - 0.12, before);
    const heading = Math.atan2(next.x - here.x, next.z - here.z), swing = heading - Math.atan2(here.x - before.x, here.z - before.z);
    o.position.copy(here);
    o.rotation.set(-Math.atan2(next.y - here.y, Math.hypot(next.x - here.x, next.z - here.z)), heading, clamp(-Math.atan2(Math.sin(swing), Math.cos(swing)) * 14, -1.1, 1.1));
    o.scale.setScalar(2.4);
    move(pose());
  };
  return (time) => {
    PAIRS.forEach((pair, i) => {
      fly(craft[pair.prey][i], pair, time);
      fly(craft[1 - pair.prey][i], pair, time - DELAY);
      // A burst of bolts, each aimed at where the other was when it left.
      bolts[i].forEach((bolt, n) => {
        const offset = i * 0.63 + n * 0.14, fired = Math.floor((time - offset) / BOLT_EVERY) * BOLT_EVERY + offset, age = time - fired;
        if (age > 0.55) return bolt(null);
        route(pair, fired - DELAY, here); route(pair, fired + 0.1, aim);
        aim.sub(here).normalize();
        o.position.copy(here).addScaledVector(aim, 10 + age * BOLT_SPEED);
        o.quaternion.setFromUnitVectors(FORWARD, aim);
        o.scale.set(0.6, 0.6, 9);
        return bolt(pose());
      });
    });
    // Brief bursts far away.
    flashes.forEach((flash, i) => {
      const every = 2.3 + i * 0.7, round = Math.floor(time / every), age = time - round * every, luck = (k) => chance(round * 37 + i * 11 + k);
      if (age > 0.3) return flash(null);
      const a = luck(1) * Math.PI * 2, r = 330 + luck(2) * 90;
      o.position.set(Math.cos(a) * r, 60 + luck(3) * 90, Math.sin(a) * r);
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(Math.sin((age / 0.3) * Math.PI) * (3 + luck(6) * 3));
      return flash(pose());
    });
  };
}

// ---------- Guns ----------
const PITCH = 0.85;
function createGuns(things, guns) {
  const bolts = guns.map(() => things.actors('bolt', 2, { tint: 0xffd070, fog: false })), way = new THREE.Vector3();
  return (time) => guns.forEach(([x, y, z, size, , , yaw], i) => bolts[i].forEach((bolt, n) => {
    const every = 3.4 + (i % 3) * 0.8, offset = i * 1.1 + n * 0.22, age = fraction((time - offset) / every) * every;
    if (age > 1.1) return bolt(null);
    way.set(Math.sin(yaw) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(yaw) * Math.cos(PITCH));
    const aside = (n ? 0.85 : -0.85) * size;
    o.position.set(x + Math.cos(yaw) * aside, y + 3.7 * size, z - Math.sin(yaw) * aside).addScaledVector(way, 12 + age * 130);
    o.quaternion.setFromUnitVectors(FORWARD, way);
    o.scale.set(0.55, 0.55, 8);
    return bolt(pose());
  }));
}

// ---------- The great ship ----------
const LAP_TIME = 90, SHIP_SIZE = 1.35, ORBIT = { x: 0, z: -18, wide: 190, long: 240, high: 76 };
function createCruiser(things) {
  const [ship] = things.actors('cruiser', 1, { fog: false }), [flame] = things.actors('flames', 1, { fog: false, look: BRIGHT }), trail = new THREE.Matrix4(), stretch = new THREE.Matrix4();
  return (time) => {
    const a = (time / LAP_TIME) * Math.PI * 2 + 0.6;
    o.position.set(ORBIT.x + Math.cos(a) * ORBIT.wide, ORBIT.high + 2 * Math.sin(a * 3), ORBIT.z + Math.sin(a) * ORBIT.long);
    o.rotation.set(0, Math.atan2(-Math.sin(a) * ORBIT.wide, Math.cos(a) * ORBIT.long), 0.07); // It leans a little into its own turn.
    o.scale.setScalar(SHIP_SIZE);
    ship(pose());
    flame(trail.makeTranslation(0, 0, -47).multiply(stretch.makeScale(1, 1, 1 + 0.1 * Math.sin(time * 13))).premultiply(o.matrix));
  };
}

// ---------- Smoke ----------
// Chunky puffs that rise from the fires, swell and shrink away: first the color of the fire, then dark, then dusty.
const PUFFS = 16, RISE_TIME = 11, AGES = [[0.1, 0xff8a3a], [0.24, 0x6e4a44], [0.62, 0x574c55], [1, 0x8b7470]];
function createSmoke(columns, root) {
  const most = columns.length * PUFFS, entity = new pc.Entity('smoke');
  const groups = AGES.map(([until, color]) => {
    const places = new Float32Array(most * 16), mi = new pc.MeshInstance(ball(0.5, 12), toy(color, 0.1));
    const buffer = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), most, { usage: pc.BUFFER_DYNAMIC, data: places.buffer });
    mi.setInstancing(buffer);
    mi.cull = false;
    return { until, places, mi, buffer, count: 0 };
  });
  entity.addComponent('render', { meshInstances: groups.map(({ mi }) => mi), castShadows: false, receiveShadows: false });
  root.addChild(entity);
  return {
    move(time) {
      for (const g of groups) g.count = 0;
      columns.forEach(({ x, y, z, wide, tall }, c) => {
        for (let i = 0; i < PUFFS; i++) {
          const age = fraction(time / RISE_TIME + i / PUFFS + c * 0.37), luck = c * 17 + i, size = wide * (1.6 + age * 4.4) * (0.75 + chance(luck) * 0.5) * Math.min(1, age * 12) * Math.min(1, (1 - age) * 3);
          const g = groups.find(({ until }) => age <= until), at = g.count++ * 16;
          g.places.fill(0, at, at + 16);
          g.places[at] = g.places[at + 5] = g.places[at + 10] = size;
          g.places[at + 12] = x + age * age * 13 + (chance(luck + 0.3) - 0.5) * size * 0.7;
          g.places[at + 13] = y + age * tall;
          g.places[at + 14] = z + age * age * 6 + (chance(luck + 0.7) - 0.5) * size * 0.7;
          g.places[at + 15] = 1;
        }
      });
      for (const { mi, buffer, places, count } of groups) { buffer.setData(places.buffer); mi.instancingCount = count; mi.visible = count > 0; }
    },
    free() { for (const { buffer } of groups) buffer.destroy(); },
  };
}

// Puts everything in place, a part per `yield`, and returns what moves it to a moment of the clock and what frees the smoke.
export function* createBattle(things, { places: { ledge, post, radarDish, beacon, ...still } }, heavens, root) {
  yield* things.stand(still);
  const beacons = things.actors('beacon', beacon.length);
  const dishes = things.actors('radarDish', radarDish.length);
  const smoke = createSmoke([...still.fire.map(([x, y, z, size]) => ({ x, y, z, wide: size * 1.3, tall: 34 })), ...still.wreck.map(([x, y, z]) => ({ x, y: y + 1, z, wide: 1.4, tall: 20 }))], root);
  yield;
  const parts = [smoke.move];
  for (const create of [() => createSquads(things, ledge, post), () => createChase(things), () => createGuns(things, still.guns), () => createCruiser(things)]) {
    parts.push(create());
    yield;
  }
  return {
    move(time) {
      for (const part of parts) part(time);
      radarDish.forEach(([x, y, z, size], i) => {
        o.position.set(x, y, z);
        o.rotation.set(0, time * 0.7 + i * 2, 0);
        o.scale.setScalar(size);
        dishes[i](pose());
      });
      // The lamps of the landing places throb together.
      const throb = 0.7 + 0.5 * clamp(0.5 + 2 * Math.sin(time * 2.4), 0, 1);
      beacon.forEach(([x, y, z, size], i) => {
        o.position.set(x, y, z);
        o.rotation.set(0, 0, 0);
        o.scale.setScalar(size * throb);
        beacons[i](pose());
      });
    },
    free: smoke.free,
  };
}
