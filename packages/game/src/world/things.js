// The things around the track. Each one has a detailed version, for when someone passes close to it, and a simple one for the distance.
// The graphics chip keeps each shape once and draws all of its copies together. What shines by itself is a third shape, without shade.
import * as pc from 'playcanvas';
import { device, showOnlyIn, viewSight } from '../draw/screen.js';
import { colorOf, flat, matte } from '../draw/materials.js';

const NEAR = 100, FAR = 520; // Meters: where the simple version starts, and where the air hides everything.
const SHADE = 0.88; // Under the sun of the track, a pure white would lose its shape.
const NUMBERS = 16; // In the matrix of each copy.

// The copies of one shape and color that one view sees.
function createCrowd(j, mesh, look, most, parent) {
  const matrices = new Float32Array(most * NUMBERS), shown = new Int32Array(most).fill(-1), mi = new pc.MeshInstance(mesh, look), entity = new pc.Entity('things');
  const buffer = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), most, { usage: pc.BUFFER_DYNAMIC, data: matrices.buffer });
  mi.setInstancing(buffer, true); // Without `true`, every view would draw it.
  showOnlyIn(j, mi); // The copies out of its sight are already left out.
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
    free() { buffer.destroy(); },
  };
}

const turn = (axis, angle) => new pc.Quat().setFromAxisAngle(axis, angle * pc.math.RAD_TO_DEG);
// `versions` has the shapes and the paint or picture of the near version and of the far one. `lamps` has the shapes that shine, and `lights`
// draws all of them where they move together. What is always far away has only the far version. Everything goes inside the entity `root`.
export function createThings({ versions, lamps = {}, lights }, root) {
  const things = [], kinds = [], looks = [];
  // Each view has its own crowds. Those of the second one wait until it looks at the world, in a mirror or in a duo.
  const crowdOf = (kind, j) => (kind.crowds[j] ??= createCrowd(j, kind.mesh, kind.look, kind.most, root));
  function kindOf(mesh, look, most) {
    const kind = { mesh, look, most, crowds: [] };
    crowdOf(kind, 0);
    kinds.push(kind);
    return kind;
  }
  const own = (look) => { looks.push(look); return look; };
  // Room for `most` copies of a thing. `look` changes how its lamps are drawn, and `fog` says whether the air covers it.
  function group(name, most, { tint = 0xffffff, fog = true, look = {} } = {}) {
    const lamp = lamps[`${name}-lamps`] ?? lamps[name], solids = versions.filter(({ shapes }) => shapes[name]);
    // The glow of the paint follows the tint too, or a strong color would turn pale.
    const { r, g, b } = colorOf(tint), painted = (paint) => paint && { ...paint, emissive: new pc.Color(r * paint.emissive.r, g * paint.emissive.g, b * paint.emissive.b) };
    const [far, near = far] = solids.map(({ shapes, picture, paint, shade = SHADE }) => kindOf(shapes[name].mesh, own(matte(picture, colorOf(tint).mulScalar(shade), { useFog: fog, ...painted(paint) })), most)).reverse();
    const light = lamp && kindOf(lamp.mesh, lights?.lamp ?? own(flat({ emissiveVertexColor: true, emissive: colorOf(tint), useFog: fog, ...look })), most);
    const { center, halfExtents } = (solids[0]?.shapes[name] ?? lamp).mesh.aabb, reach = center.length() + halfExtents.length();
    // The ball around all the versions and lamps of the thing.
    const around = (far ?? light).mesh.aabb.clone();
    for (const kind of [near, light]) if (kind) around.add(kind.mesh.aabb);
    const middle = around.center, wide = around.halfExtents.length();
    return (i, size) => {
      const thing = { i, x: 0, y: 0, z: 0, matrix: null, near, far, light, reach: reach * size, unit: reach, middle, wide, ball: { center: new pc.Vec3(), radius: 0 }, fog, moves: false };
      things.push(thing);
      return thing;
    };
  }
  function place(thing, size) {
    const { matrix: m, middle: { x, y, z }, ball } = thing;
    ball.center.set(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
    ball.radius = thing.wide * size;
  }
  return {
    // Things that never move, a name per `yield`: x, y, z, width, height, depth, turn, lean forward, lean sideways and color.
    * stand(places) {
      for (const [name, list] of Object.entries(places)) {
        for (const tint of new Set(list.map((place) => place.at(-1)))) {
          const mine = list.filter((place) => place.at(-1) === tint), add = group(name, mine.length, { tint });
          mine.forEach(([x, y, z, width, height, depth, yaw, forward, sideways], i) => {
            const rotation = turn(pc.Vec3.UP, yaw).mul(turn(pc.Vec3.RIGHT, forward)).mul(turn(pc.Vec3.BACK, sideways));
            const size = Math.max(width, height, depth), matrix = new pc.Mat4().setTRS(new pc.Vec3(x, y, z), rotation, new pc.Vec3(width, height, depth)).data;
            place(Object.assign(add(i, size), { x, y, z, matrix }), size);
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
          const size = matrix.getMaxScaleOnAxis();
          thing.reach = thing.unit * size;
          place(thing, size);
        };
      });
    },
    // Every view must already aim at its place. `whole` also shows what is out of sight.
    show(cameras, whole = false) {
      cameras.forEach(({ from }, j) => {
        const sight = viewSight(j);
        for (const s of things) {
          if (s.hidden || !(whole || sight.containsSphere(s.ball))) continue;
          const distance = Math.hypot(s.x - from.x, s.y - from.y, s.z - from.z) - s.reach;
          if (distance >= FAR && s.fog && !whole) continue;
          const solid = distance < NEAR ? s.near : s.far;
          if (solid) crowdOf(solid, j).add(s);
          if (s.light) crowdOf(s.light, j).add(s);
        }
        for (const { crowds } of kinds) crowds[j]?.show();
      });
    },
    // After the entities are gone.
    free() {
      for (const { crowds } of kinds) for (const crowd of crowds) crowd?.free();
      for (const look of looks) look.destroy();
    },
  };
}
