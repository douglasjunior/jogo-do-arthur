// The life of the Clouds: balloons that go up and down, flags in the wind on the castle and clouds that drift around the track.
// Every pose comes straight from the clock of the race, which may stop, jump or start again.
import * as pc from 'playcanvas';
import * as THREE from 'three';
import { createSeededRandom } from './workshop.js';

const TURN = Math.PI * 2, BALLOON = /^balloon/;

// ---------- Balloons ----------
const RISE = 2.7, SWAY = 0.21; // Meters and radians.
function createBalloons(things, places, luck) {
  const o = new THREE.Object3D();
  const balloons = Object.entries(places).filter(([name]) => BALLOON.test(name)).map(([name, [[x, y, z, size]]]) => ({ move: things.actors(name, 1)[0], x, y, z, size, start: luck() * TURN, takes: luck.between(24, 43) }));
  return (time) => {
    for (const { move, x, y, z, size, start, takes } of balloons) {
      const wave = Math.sin((time / takes) * TURN + start);
      o.position.set(x, y + wave * RISE, z);
      o.rotation.y = start + wave * SWAY;
      o.scale.setScalar(size);
      o.updateMatrix();
      move(o.matrix);
    }
  };
}

// ---------- Flags ----------
const WIND = { angle: 0.35, swing: 0.29, takes: 4.1, size: 1.15 };
function createFlags(things, places) {
  const o = new THREE.Object3D(), flags = places.map((place) => ({ move: things.actors('flag', 1, { tint: place.at(-1) })[0], place }));
  return (time) => {
    flags.forEach(({ move, place: [x, y, z] }, i) => {
      const beat = (time / WIND.takes) * TURN + i * 0.52;
      o.position.set(x, y, z);
      o.rotation.set(0.09 * Math.sin(beat * 2 + 1), WIND.angle + WIND.swing * Math.sin(beat), 0.05 * Math.sin(beat * 3));
      o.scale.set(WIND.size * (1 + 0.05 * Math.sin(beat * 2)), WIND.size, WIND.size);
      o.updateMatrix();
      move(o.matrix);
    });
  };
}

// ---------- Clouds that drift ----------
// Two layers of clouds go around slowly, each one as a whole. Some low banks soften the open horizon.
const EACH = 13, DRIFT = 180, LAYERS = [{ x: 15, z: 8, start: 0 }, { x: 25, z: 13, start: 1.5 }]; // Seconds, and meters to each side.
const BANKS = [[149, 23, -203, 2.6], [-288, 27, 107, 2.8], [-105, 20, 209, 2.7]];
function createDrift(things, luck) {
  const clouds = LAYERS.flatMap((layer, n) => Array.from({ length: EACH }, (_, i) => {
    const a = ((i + n * 0.5 + luck.between(-0.27, 0.27)) * TURN) / EACH, away = luck.between(125, 272);
    return { layer, x: Math.cos(a) * away, y: luck.between(42, 70) + 25 * n, z: Math.sin(a) * away, size: luck.between(1.1, 2.2), yaw: luck() * TURN };
  }));
  clouds.push(...BANKS.map(([x, y, z, size]) => ({ layer: LAYERS[0], x, y, z, size, yaw: luck() * TURN })));
  const o = new THREE.Object3D(), kinds = [0, 1, 2].map((k) => things.actors(`cloud${k}`, Math.ceil(clouds.length / 3)));
  clouds.forEach((cloud, i) => { cloud.move = kinds[i % 3][Math.floor(i / 3)]; });
  return (time) => {
    for (const { layer, x, y, z, size, yaw, move } of clouds) {
      const a = (time / DRIFT) * TURN + layer.start;
      o.position.set(x + Math.sin(a) * layer.x, y, z + Math.cos(a) * layer.z);
      o.rotation.y = yaw;
      o.scale.setScalar(size);
      o.updateMatrix();
      move(o.matrix);
    }
  };
}

// Puts everything in place, a part per `yield`, and returns what moves it to a moment of the clock.
export function* createMorning(things, { places: { flag, rainbow: [[x, y, z, , , , yaw]], ...places } }) {
  const luck = createSeededRandom(29);
  yield* things.stand(Object.fromEntries(Object.entries(places).filter(([name]) => !BALLOON.test(name))));
  // The sky shows a little through the rainbow, so it comes after everything else.
  const [rainbow] = things.actors('rainbow', 1, { look: { opacity: 0.78, blendType: pc.BLEND_NORMAL, depthWrite: false } });
  rainbow(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z));
  const parts = [createBalloons(things, places, luck), createFlags(things, flag), createDrift(things, luck)];
  yield;
  return { move(time) { for (const move of parts) move(time); } };
}
