// The sweets around the track. Each one has a detailed version, for when someone passes close to it, and a simple one for the distance.
// The graphics chip keeps each shape once and draws all of its copies together.
import * as pc from 'playcanvas';
import { app, device } from '../draw/screen.js';
import { colorOf, matte } from '../draw/materials.js';
import { loadModel, loadPlaces, loadTexture } from '../draw/models.js';

const NEAR = 100, FAR = 520; // Meters: where the simple version starts, and where the air hides everything.
const SHADE = 0.88; // Under the sun of the track, a pure white would lose its shape.
const NUMBERS = 16; // In the matrix of each copy.

export async function loadSweets() {
  const [places, near, nearPicture, far, farPicture] = await Promise.all([loadPlaces('candy-sweets'), loadModel('sweets-near.glb'), loadTexture('sweets-near.ktx2'), loadModel('sweets-far.glb'), loadTexture('sweets-far.ktx2')]);
  return { places, versions: [{ shapes: near, picture: nearPicture }, { shapes: far, picture: farPicture }] };
}

// All the copies of one shape and color.
function createCrowd(mesh, look, most) {
  const matrices = new Float32Array(most * NUMBERS), shown = new Int32Array(most).fill(-1), mi = new pc.MeshInstance(mesh, look), e = new pc.Entity('sweets');
  const buffer = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), most, { usage: pc.BUFFER_DYNAMIC, data: matrices.buffer });
  mi.setInstancing(buffer);
  mi.cull = false; // The copies out of sight are already left out.
  e.addComponent('render', { meshInstances: [mi], castShadows: false, receiveShadows: false });
  app.root.addChild(e);
  let count = 0, changed = false;
  return {
    add(i, matrix) {
      if (count >= mi.instancingCount || shown[count] !== i) { shown[count] = i; matrices.set(matrix, count * NUMBERS); changed = true; }
      count++;
    },
    show() {
      if (changed) buffer.setData(matrices.buffer);
      mi.instancingCount = count;
      mi.visible = count > 0;
      count = 0; changed = false;
    },
  };
}

const turn = (axis, angle) => new pc.Quat().setFromAxisAngle(axis, angle * pc.math.RAD_TO_DEG);
export function createSweets({ places, versions }) {
  const sweets = [], crowds = [];
  for (const [name, list] of Object.entries(places)) {
    for (const tint of new Set(list.map((place) => place.at(-1)))) {
      const mine = list.filter((place) => place.at(-1) === tint);
      const [near, far] = versions.map(({ shapes, picture }) => createCrowd(shapes[name].mesh, matte(picture, colorOf(tint).mulScalar(SHADE)), mine.length));
      const { center, halfExtents } = versions[0].shapes[name].mesh.aabb;
      crowds.push(near, far);
      mine.forEach(([x, y, z, width, height, depth, yaw, forward, sideways], i) => {
        const rotation = turn(pc.Vec3.UP, yaw).mul(turn(pc.Vec3.RIGHT, forward)).mul(turn(pc.Vec3.BACK, sideways)), size = Math.max(width, height, depth);
        const { data } = new pc.Mat4().setTRS(new pc.Vec3(x, y, z), rotation, new pc.Vec3(width, height, depth));
        sweets.push({ x, y, z, i, matrix: data, near, far, radius: size * (center.length() + halfExtents.length()) });
      });
    }
  }
  return (cameras) => {
    const eyes = cameras.map(({ from, to }) => {
      const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z, length = Math.hypot(x, y, z) || 1;
      return { from, x: x / length, y: y / length, z: z / length };
    });
    for (const s of sweets) {
      let nearest = Infinity;
      for (const { from, x, y, z } of eyes) {
        const a = s.x - from.x, b = s.y - from.y, c = s.z - from.z;
        if (a * x + b * y + c * z > -s.radius) nearest = Math.min(nearest, Math.hypot(a, b, c) - s.radius);
      }
      if (nearest < FAR) (nearest < NEAR ? s.near : s.far).add(s.i, s.matrix);
    }
    for (const crowd of crowds) crowd.show();
  };
}
