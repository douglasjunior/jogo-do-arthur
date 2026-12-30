// The things around the track. Each one has a detailed version, for when someone passes close to it, and a simple one for the distance.
// The graphics chip keeps each shape once and draws all of its copies together. What shines by itself is a third shape, without shade.
import * as pc from 'playcanvas';
import { device } from '../draw/screen.js';
import { colorOf, flat, matte } from '../draw/materials.js';

const NEAR = 100, FAR = 520; // Meters: where the simple version starts, and where the air hides everything.
const SHADE = 0.88; // Under the sun of the track, a pure white would lose its shape.
const NUMBERS = 16; // In the matrix of each copy.

// All the copies of one shape and color.
function createCrowd(mesh, look, most, parent, shared = false) {
  const matrices = new Float32Array(most * NUMBERS), shown = new Int32Array(most).fill(-1), mi = new pc.MeshInstance(mesh, look), entity = new pc.Entity('things');
  const buffer = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), most, { usage: pc.BUFFER_DYNAMIC, data: matrices.buffer });
  mi.setInstancing(buffer);
  mi.cull = false; // The copies out of sight are already left out.
  entity.addComponent('render', { meshInstances: [mi], castShadows: false, receiveShadows: false });
  parent.addChild(entity);
  let count = 0, changed = false;
  return {
    add({ i, matrix, moves }) {
      if (moves || count >= mi.instancingCount || shown[count] !== i) { shown[count] = i; matrices.set(matrix, count * NUMBERS); changed = true; }
      count++;
    },
    show() {
      if (changed) buffer.setData(matrices.buffer);
      mi.instancingCount = count;
      mi.visible = count > 0;
      count = 0; changed = false;
    },
    free() { buffer.destroy(); if (!shared) look.destroy(); },
  };
}

const turn = (axis, angle) => new pc.Quat().setFromAxisAngle(axis, angle * pc.math.RAD_TO_DEG);
// `versions` has the shapes and the picture of the near version and of the far one. `lamps` has the shapes that shine, and `lights`
// draws all of them where they move together. What is always far away has only the far version. Everything goes inside the entity `root`.
export function createThings({ versions, lamps = {}, lights }, root) {
  const things = [], crowds = [];
  // Room for `most` copies of a thing. `look` changes how its lamps are drawn, and `fog` says whether the air covers it.
  function group(name, most, { tint = 0xffffff, fog = true, look = {} } = {}) {
    const lamp = lamps[`${name}-lamps`] ?? lamps[name], kinds = versions.filter(({ shapes }) => shapes[name]), solid = kinds[0]?.shapes[name], { center, halfExtents } = (solid ?? lamp).mesh.aabb;
    const [far, near = far] = kinds.reverse().map(({ shapes, picture }) => createCrowd(shapes[name].mesh, matte(picture, colorOf(tint).mulScalar(SHADE), { useFog: fog }), most, root));
    const light = lamp && createCrowd(lamp.mesh, lights?.lamp ?? flat({ emissiveVertexColor: true, emissive: colorOf(tint), useFog: fog, ...look }), most, root, Boolean(lights));
    crowds.push(...new Set([near, far, light].filter(Boolean)));
    const reach = center.length() + halfExtents.length();
    return (i, size) => {
      const thing = { i, x: 0, y: 0, z: 0, matrix: null, near, far, light, reach, radius: reach * size, fog, moves: false };
      things.push(thing);
      return thing;
    };
  }
  return {
    // Things that never move, a name per `yield`: x, y, z, width, height, depth, turn, lean forward, lean sideways and color.
    * stand(places) {
      for (const [name, list] of Object.entries(places)) {
        for (const tint of new Set(list.map((place) => place.at(-1)))) {
          const mine = list.filter((place) => place.at(-1) === tint), add = group(name, mine.length, { tint });
          mine.forEach(([x, y, z, width, height, depth, yaw, forward, sideways], i) => {
            const rotation = turn(pc.Vec3.UP, yaw).mul(turn(pc.Vec3.RIGHT, forward)).mul(turn(pc.Vec3.BACK, sideways));
            Object.assign(add(i, Math.max(width, height, depth)), { x, y, z, matrix: new pc.Mat4().setTRS(new pc.Vec3(x, y, z), rotation, new pc.Vec3(width, height, depth)).data });
          });
          yield;
        }
      }
    },
    // Things that move. Each one gets a function that takes a Three.js matrix, or nothing to hide it.
    actors(name, count, options) {
      const add = group(name, count, options);
      return Array.from({ length: count }, (_, i) => {
        const thing = Object.assign(add(i, 1), { moves: true, hidden: true, matrix: new Float32Array(NUMBERS) });
        return (matrix) => {
          thing.hidden = !matrix;
          if (!matrix) return;
          thing.matrix.set(matrix.elements);
          [thing.x, thing.y, thing.z] = matrix.elements.slice(12, 15);
          thing.radius = thing.reach * matrix.getMaxScaleOnAxis();
        };
      });
    },
    show(cameras) {
      const eyes = cameras.map(({ from, to }) => {
        const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z, length = Math.hypot(x, y, z) || 1;
        return { from, x: x / length, y: y / length, z: z / length };
      });
      for (const s of things) {
        if (s.hidden) continue;
        let nearest = Infinity;
        for (const { from, x, y, z } of eyes) {
          const a = s.x - from.x, b = s.y - from.y, c = s.z - from.z;
          if (a * x + b * y + c * z > -s.radius) nearest = Math.min(nearest, Math.hypot(a, b, c) - s.radius);
        }
        if (nearest >= FAR && (s.fog || nearest === Infinity)) continue;
        (nearest < NEAR ? s.near : s.far)?.add(s);
        s.light?.add(s);
      }
      for (const crowd of crowds) crowd.show();
    },
    // After the entities are gone.
    free() { for (const crowd of crowds) crowd.free(); },
  };
}
