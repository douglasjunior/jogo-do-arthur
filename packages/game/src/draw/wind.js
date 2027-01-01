import * as pc from 'playcanvas';
import { Vector3 } from 'three';
import { device, viewLayer } from './screen.js';
import { show, wind } from './materials.js';

const START = 0.75, EDGE = 0.66, WIDTH = 0.06, LENGTH = 3.2;
const NEAR = 7, FAR = 13, SPREAD = 0.9, ENTRY = 0.55;
const CRUISE = 10, DRIFT = 22, BURST = 40;
const FAINT = 0.28, MEDIUM = 0.5, STRONG = 0.72;
const fields = [];
const forward = new Vector3(), up = new Vector3(), right = new Vector3(), delta = new Vector3();
const along = new Vector3(), across = new Vector3(), normal = new Vector3();

function createField(slot) {
  const mesh = new pc.Mesh(device);
  mesh.setPositions([0, 0, 0, -1, 0.4, 0, 0, 1, 0, 1, 0.4, 0, 0, 0.4, 0]);
  mesh.setNormals([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
  const colors = new Uint8Array(20).fill(255);
  for (let i = 0; i < 4; i++) colors[i * 4 + 3] = 0;
  mesh.setColors32(colors);
  mesh.setIndices([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]);
  mesh.update();
  const entity = show(mesh, wind(), { solid: false, always: true, layers: [viewLayer(slot)] });
  const mi = entity.render.meshInstances[0], places = new Float32Array(BURST * 16);
  const buffer = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), BURST, { usage: pc.BUFFER_DYNAMIC, data: places.buffer });
  mi.setInstancing(buffer);
  mi.visible = false;
  return { mi, buffer, places, points: Array.from({ length: BURST }, () => new Vector3()), active: 0 };
}

export function hideWind() {
  for (let i = 0; i < fields.length; i++) {
    if (!fields[i]) continue;
    fields[i].mi.visible = false;
    fields[i].active = 0;
  }
}

// Only the tips are fixed in the world. The ribbons turn to face the eye as it passes.
export function drawWind(slot, camera, speed, burst, drift) {
  const field = fields[slot] ??= createField(slot);
  const { mi, buffer, places, points } = field;
  if (speed <= START) {
    mi.visible = false;
    field.active = 0;
    return;
  }
  const { from, to, fov, aspect } = camera;
  forward.subVectors(to, from).normalize();
  right.set(-forward.z, 0, forward.x).normalize();
  up.crossVectors(right, forward);
  const high = Math.tan(fov * Math.PI / 360), wide = high * aspect;
  const amount = Math.min(1, (speed - START) / (1 - START));
  const count = Math.ceil(amount * (burst ? BURST : drift ? DRIFT : CRUISE));
  let visible = 0;
  for (let i = 0; i < count; i++) {
    const point = points[i];
    delta.subVectors(point, from);
    let depth = delta.dot(forward);
    const x = delta.dot(right) / wide, y = delta.dot(up) / high;
    let edge = Math.max(Math.abs(x), y);
    if (i >= field.active || depth < 1 || Math.max(edge, -y) > depth + LENGTH * speed) {
      const top = i % 8 === 2 || i % 8 === 5, side = i % 2 ? 1 : -1;
      const offset = (2 * Math.random() - 1) * SPREAD, distance = NEAR + Math.random() * (FAR - NEAR);
      const start = i >= field.active ? EDGE + (1 - EDGE) * (i + 0.5) / count : ENTRY;
      point.copy(from).addScaledVector(forward, distance)
        .addScaledVector(right, distance * wide * (top ? offset : side * start))
        .addScaledVector(up, distance * high * (top ? start : offset));
      depth = distance;
      edge = Math.max(start, top ? Math.abs(offset) : offset) * distance;
      delta.subVectors(point, from);
    }
    // Clip the far end too, so even a turn cannot sweep a line across the road.
    const length = Math.min(LENGTH * speed, edge / EDGE - depth);
    if (length <= 0) continue;
    across.crossVectors(delta, forward).normalize();
    normal.crossVectors(across, forward);
    across.multiplyScalar(WIDTH * Math.min(1, length / LENGTH));
    const index = visible++ * 16;
    across.toArray(places, index);
    along.copy(forward).multiplyScalar(length).toArray(places, index + 4);
    normal.toArray(places, index + 8);
    point.toArray(places, index + 12);
    places[index + 15] = 1;
  }
  field.active = count;
  mi.visible = visible > 0;
  if (!visible) return;
  mi.setParameter('material_opacity', amount * (burst ? STRONG : drift ? MEDIUM : FAINT));
  mi.instancingCount = visible;
  buffer.setData(places.buffer);
}
