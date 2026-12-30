// The life of the Gamer Circuit, which runs inside a computer: every colored light, the pulses that cross the traces of the road, the
// fans, and the glass on the side of the case, that shows the sun of this world.
// Every pose comes straight from the clock of the race, which may stop, jump or start again.
import * as pc from 'playcanvas';
import * as THREE from 'three';
import { device, skyLayers } from '../draw/screen.js';
import { flat, show } from '../draw/materials.js';
import { createLamps } from './lamps.js';
import suns from './suns.json';

// ---------- Lights ----------
const BOARD = 105, GRAIN = 7; // Meters in the picture of the board, and in one step of the map of the ground (art/lap.py).
// The materials of what shines, of the board and of the glass. `drawing` is the picture of the board, and `bedroom` the one behind the glass.
export function createLights(drawing, bedroom) {
  const { lamp, bright, move, free } = createLamps();
  const board = flat({ emissiveMap: drawing, emissiveMapTiling: new pc.Vec2(GRAIN / BOARD, GRAIN / BOARD), emissiveVertexColor: true, emissiveIntensity: 2, cull: pc.CULLFACE_NONE });
  const room = flat({ emissiveMap: bedroom, useFog: false, cull: pc.CULLFACE_NONE });
  return {
    lamp, bright, room, move,
    // What draws a piece of the ground, or nothing for the usual road.
    ground(name) {
      const [kind, number] = name.split('-');
      if (kind === 'ground') return number >= 100 ? board : null;
      return kind === 'glow' ? lamp : bright;
    },
    free() { free(); board.destroy(); room.destroy(); },
  };
}

// ---------- The glass on the side of the case and the line of light ----------
// Through the glass shows the bedroom where the computer stands, with the sun in its window. It is one flat picture (art/motherboard_room.py)
// that stands on the horizon: for each meter away it is 1 meter wide, and the line of light runs at the height LINE behind it. The corners of the glass are 12% farther than its
// middle, and STEP keeps them in front of the line too.
const TALL = 864 / 1536, FAR = 500, STEP = 90, LINE = 0.245;
function createGlass(around) {
  const a = THREE.MathUtils.degToRad(around), x = Math.cos(a) / 2, z = -Math.sin(a) / 2, mesh = new pc.Mesh(device);
  mesh.setPositions([x, 0, z, -x, 0, -z, -x, TALL, -z, x, TALL, z].map((v, i) => v + [Math.sin(a), 0, Math.cos(a)][i % 3]));
  mesh.setUvs(0, [0, 1, 1, 1, 1, 0, 0, 0]);
  mesh.setIndices([0, 1, 2, 0, 2, 3]);
  mesh.update();
  return mesh;
}
function createWalls(lamps, lights, { entities }) {
  const glass = createGlass(suns.motherboard.around);
  entities.forEach((parent, j) => {
    const how = { parent, solid: false, always: true, layers: [skyLayers()[j]] };
    show(glass, lights.room, how).setLocalScale(FAR, FAR, FAR);
    const line = show(lamps['wallLight-lamps'].mesh, lights.bright, how), wide = FAR + STEP;
    line.setLocalPosition(0, wide * LINE, 0);
    line.setLocalScale(wide, wide, wide);
  });
}

// ---------- The fans of the cooler and of the graphics card ----------
function createFans(things, places) {
  const blades = things.actors('rotor', places.length), o = new THREE.Object3D();
  o.rotation.order = 'YXZ';
  return (time) => places.forEach(([x, y, z, size, yaw], i) => {
    o.position.set(x, y, z);
    o.rotation.set(0, yaw, -time * (2.2 + (i % 3) * 0.3));
    o.scale.setScalar(size);
    o.updateMatrix();
    blades[i](o.matrix);
  });
}

// Puts everything in place, a part per `yield`, and returns what moves it to a moment of the clock.
export function* createComputer(things, { places: { rotor, ...still }, lamps, lights }, heavens) {
  yield* things.stand(still);
  createWalls(lamps, lights, heavens);
  const parts = [lights.move, createFans(things, rotor)];
  return { move(time) { for (const part of parts) part(time); } };
}
