// The life of Arthur's Track: animals that eat, scratch and hop, blocks of smoke over the chimneys and pools that shine with the sky.
// Every pose comes straight from the clock of the race, which may stop, jump or start again.
import * as pc from 'playcanvas';
import * as THREE from 'three';
import { device } from '../draw/screen.js';
import { colorOf, flat, show, textureOf } from '../draw/materials.js';
import { createSeededRandom } from './workshop.js';

const { smoothstep } = THREE.MathUtils, TURN = Math.PI * 2, fraction = (v) => v - Math.floor(v);
const near = (eyes, x, z, reach) => eyes.some((eye) => Math.hypot(eye.x - x, eye.z - z) < reach);

// ---------- Animals ----------
// They only move near the players. Each one stays around its place, so that it never walks into a tree or off a hill.
const AWAKE = 90; // Meters.
const NECK = new THREE.Vector3(0, 1.75, 1.3); // As in art/meadow.py.
// Each pose changes the turn, the height and the lean of the animal at a moment of its own clock.
const POSES = {
  sheep(o, time) { o.rotation.z += 0.018 * Math.sin(time * 1.9); },
  pig(o, time, size) {
    // Three little hops, and a rest.
    const beat = fraction(time / 4.6) * 7, up = beat < 3 ? Math.sin(fraction(beat) * Math.PI) : 0;
    o.position.y += up * 0.62 * size;
    o.rotation.x -= beat < 3 ? 0.16 * Math.cos(fraction(beat) * Math.PI) : 0;
    o.rotation.y += 0.5 * Math.sin((Math.floor(time / 4.6) + smoothstep(beat, 0, 3)) * 2.4);
  },
  chick(o, time, size) {
    // Two pecks at the ground, then it looks to another side.
    const beat = fraction(time / 3.1) * 6, peck = beat < 2 ? Math.sin(fraction(beat) * Math.PI) : 0;
    o.rotation.x += 0.62 * peck;
    o.position.y += (beat > 4 && beat < 5 ? 0.16 * Math.sin((beat - 4) * Math.PI) : 0) * size;
    o.rotation.y += 0.9 * Math.sin((Math.floor(time / 3.1) + smoothstep(beat, 4, 5)) * 2.1);
  },
};
function createAnimals(things, places, luck) {
  const animals = Object.keys(POSES).flatMap((kind) => [...new Set(places[kind].map((place) => place.at(-1)))].flatMap((tint) => {
    const mine = places[kind].filter((place) => place.at(-1) === tint), moves = things.actors(kind, mine.length, { tint }), heads = kind === 'sheep' && things.actors('sheephead', mine.length, { tint });
    return mine.map(([x, y, z, size, , , yaw], i) => ({ kind, x, y, z, size, yaw, move: moves[i], head: heads && heads[i], start: luck() * 40, asleep: false }));
  }));
  const o = new THREE.Object3D(), head = new THREE.Object3D();
  o.rotation.order = 'YXZ';
  o.add(head);
  return (time, eyes) => {
    for (const animal of animals) {
      const awake = near(eyes, animal.x, animal.z, AWAKE), now = awake ? time + animal.start : animal.start;
      if (!awake && animal.asleep) continue;
      animal.asleep = !awake;
      o.position.set(animal.x, animal.y, animal.z);
      o.rotation.set(0, animal.yaw, 0);
      o.scale.setScalar(animal.size);
      POSES[animal.kind](o, now, animal.size);
      o.updateMatrix();
      animal.move(o.matrix);
      if (!animal.head) continue;
      // It eats for a while with its mouth on the grass, and then looks around.
      const beat = fraction(now / 9) * 9, down = smoothstep(beat, 0.4, 1.4) * (1 - smoothstep(beat, 5.6, 6.5));
      head.position.set(NECK.x, NECK.y - 0.55 * down, NECK.z);
      head.rotation.set(0.8 * down + 0.07 * down * Math.sin(now * 8), 0.45 * Math.sin(now * 0.9) * (1 - down), 0);
      head.updateMatrix();
      animal.head(head.matrixWorld.multiplyMatrices(o.matrix, head.matrix));
    }
  };
}

// ---------- Smoke ----------
const PUFFS = 5, RISES = 6.5, SMOKING = 190; // Blocks of each chimney, the seconds that each one lasts, and meters.
const CHIMNEY = [2.5, 11.3, -1.9]; // As in art/meadow.py.
function createSmoke(things, houses, luck) {
  const o = new THREE.Object3D(), top = new THREE.Vector3(), moves = things.actors('puff', houses.length * PUFFS);
  const chimneys = houses.map(([x, y, z, size, , , yaw], i) => ({ ...top.set(...CHIMNEY).multiplyScalar(size).applyAxisAngle(o.up, yaw).add({ x, y, z }), moves: moves.slice(i * PUFFS, (i + 1) * PUFFS), start: luck() * RISES }));
  return (time, eyes) => {
    for (const { x, y, z, moves: puffs, start } of chimneys) {
      const smokes = near(eyes, x, z, SMOKING);
      puffs.forEach((move, k) => {
        if (!smokes) return move(null);
        const u = fraction((time + start) / RISES + k / PUFFS), spin = Math.sin(k * 2.4 + start);
        o.position.set(x + u * u * 3.2 + 0.3 * spin * u, y + u * 6.5, z + 0.9 * u * spin);
        o.rotation.y = spin + u * 1.3;
        o.scale.setScalar(0.05 + (0.65 + u * 0.95) * smoothstep(u, 0, 0.14) * (1 - smoothstep(u, 0.62, 1)));
        o.updateMatrix();
        move(o.matrix);
      });
    }
  };
}

// ---------- Pools ----------
const SIDE = 8, WATER = -3.82, RIPPLE = 20; // Meters: a block of land, the height of the water, and one picture of the ripples.
// Squares of water in many blues, and a few that catch the sun.
function drawRipples() {
  const SQUARES = 16, c = document.createElement('canvas'), x = c.getContext('2d'), luck = createSeededRandom(7);
  c.width = c.height = SQUARES * 8;
  for (let i = 0; i < SQUARES; i++) for (let j = 0; j < SQUARES; j++) {
    x.fillStyle = luck() < 0.035 ? '#ffd9b0' : ['#2f86cf', '#3a93d8', '#4a9fdd', '#3d8dd6', '#5fa9e0', '#7d9fe0'][Math.floor(luck() * 6)];
    x.fillRect(i * 8, j * 8, 8, 8);
  }
  return c;
}
function createPools(spots, root) {
  const mesh = new pc.Mesh(device), half = SIDE / 2, points = spots.flatMap(([x, z]) => [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => [x + a * half, z + b * half]));
  mesh.setPositions(points.flatMap(([x, z]) => [x, WATER, z]));
  mesh.setNormals(points.flatMap(() => [0, 1, 0]));
  mesh.setUvs(0, points.flatMap(([x, z]) => [x / RIPPLE, z / RIPPLE]));
  mesh.setIndices(spots.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => k + i * 4)));
  mesh.update();
  // The sun would turn all of the water white, so the pools have only their own colors and the sky.
  const ripples = textureOf(drawRipples(), { repeats: true }), look = flat({ emissiveMap: ripples, useSkybox: true, specular: colorOf(0x6f7f90), gloss: 0.95 });
  show(mesh, look, { parent: root, solid: false });
  return {
    move(time) {
      look.emissiveMapOffset.set(1 + fraction(time * 0.02) * 0.999 + 0.0005, 1 + fraction(time * 0.013) * 0.999 + 0.0005);
      look.update();
    },
    free() { look.destroy(); ripples.destroy(); },
  };
}

// Puts everything in place, a part per `yield`, and returns what moves it to a moment of the clock.
export function* createMeadow(things, { places: { sheep, pig, chick, water, ...places } }, heavens, root) {
  const luck = createSeededRandom(17);
  yield* things.stand(places);
  const houses = Object.entries(places).filter(([name]) => name.startsWith('house')).flatMap(([, list]) => list), pools = createPools(water, root);
  const parts = [createAnimals(things, { sheep, pig, chick }, luck), createSmoke(things, houses, luck), pools.move];
  yield;
  return { move(time, eyes) { for (const move of parts) move(time, eyes); }, free: pools.free };
}
