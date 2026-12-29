// The life of the Gamer Circuit, which runs inside a computer: every colored light, the pulses that cross the traces of the road, the
// fans, and the glass on the side of the case, that shows the sun of this world.
// Every pose comes straight from the clock of the race, which may stop, jump or start again.
import * as pc from 'playcanvas';
import * as THREE from 'three';
import { device, skyLayers } from '../draw/screen.js';
import { flat, show } from '../draw/materials.js';
import suns from './suns.json';

const { clamp, lerp, smoothstep } = THREE.MathUtils, fraction = (v) => v - Math.floor(v);

// ---------- Lights ----------
// All the lamps read one small picture, a row for each way of shining, and only the picture moves. art/scenery.py says which row each
// lamp takes. From the bottom: steady, rainbow, blinking and pulses. Between the first two the white turns slowly into the rainbow.
const WIDE = 512, HIGH = 64, SPEED = 0.22, BLINKS = 5, PULSES = 2; // Speed in pictures per second.
const rainbow = (u) => [0, 2 / 3, 1 / 3].map((shift) => { const c = clamp(Math.abs(fraction(u + shift) * 6 - 3) - 1, 0, 1); return c * c * (3 - 2 * c); });
const blink = (u) => { const beat = Math.abs(fraction(u * BLINKS) * 2 - 1); return lerp(0.22, 1, smoothstep(beat, 0.4, 0.6)); };
const pulse = (u) => { const beat = fraction(u * PULSES); return smoothstep(beat, 0.72, 1) * (1 - smoothstep(beat, 0.985, 1)); };
function colorAt(u, row) {
  if (row > 0.75) return [0.8, 0.66, 0.34].map((c) => c * pulse(u));
  if (row > 0.5) return Array(3).fill(blink(u));
  return rainbow(u).map((c) => lerp(1, c, clamp((row - 0.125) * 4, 0, 1)));
}
function createPicture() {
  const texture = new pc.Texture(device, { width: WIDE, height: HIGH, format: pc.PIXELFORMAT_SRGBA8, mipmaps: false, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_CLAMP_TO_EDGE }), pixels = texture.lock();
  for (let j = 0; j < HIGH; j++) for (let i = 0; i < WIDE; i++) pixels.set([...colorAt((i + 0.5) / WIDE, 1 - (j + 0.5) / HIGH).map((c) => Math.round(c * 255)), 255], (j * WIDE + i) * 4);
  texture.unlock();
  return texture;
}

const BOARD = 105, GRAIN = 7; // Meters in the picture of the board, and in one step of the map of the ground (art/lap.py).
// The materials of what shines, of the board and of the glass. `drawing` is the picture of the board, and `bedroom` the one behind the glass.
export function createLights(drawing, bedroom) {
  const picture = createPicture(), shining = { emissiveMap: picture, emissiveVertexColor: true, cull: pc.CULLFACE_NONE };
  const lamp = flat(shining), bright = flat({ ...shining, useFog: false, blendType: pc.BLEND_ADDITIVE, depthWrite: false });
  const board = flat({ emissiveMap: drawing, emissiveMapTiling: new pc.Vec2(GRAIN / BOARD, GRAIN / BOARD), emissiveVertexColor: true, emissiveIntensity: 2, cull: pc.CULLFACE_NONE }), moving = [lamp, bright];
  const room = flat({ emissiveMap: bedroom, useFog: false, cull: pc.CULLFACE_NONE });
  const lights = {
    lamp, bright, room,
    // What draws a piece of the ground, or nothing for the usual road.
    ground(name) {
      const [kind, number] = name.split('-');
      if (kind === 'ground') return number >= 100 ? board : null;
      return kind === 'glow' ? lamp : bright;
    },
    // The offset is never 0, because the engine would prepare another material for a picture that stands still.
    move(time) { for (const look of moving) { look.emissiveMapOffset.x = 2 - fraction(time * SPEED); look.update(); } },
    free() { for (const look of [...moving, board, room]) look.destroy(); picture.destroy(); },
  };
  lights.move(0);
  return lights;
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
