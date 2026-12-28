// Merge small parts that move together into a few large meshes.
// Rendering one large mesh is much faster than rendering a hundred smaller ones.
import * as THREE from 'three';
import { lowPolyShape } from './lightweight.js';
import { look } from '../look/look.js';

const merged = look.merged(); // Bake each part's color into its vertices.

// Generator functions pause at each yield and resume later.
// This lets the game build characters between frames without freezing video or audio.
function* merge(pieces, material) {
  const measurements = { position: 3, normal: 3, ...(material.map ? { uv: 2 } : {}), ...(material.vertexColors ? { color: 3 } : {}), ...(pieces[0].finish ? { finish: 4 } : {}) };
  const names = Object.keys(measurements), boxes = [];
  let points = 0, corners = 0;
  for (const { geo } of pieces) { points += geo.attributes.position.count; corners += (geo.index ?? geo.attributes.position).count; }
  const data = Object.fromEntries(names.map((n) => [n, new Float32Array(points * measurements[n])])), faces = new Uint32Array(corners);
  let start = 0, f = 0;
  for (const { geo, matrix, vertexColor, finish } of pieces) {
    const g = geo.clone().applyMatrix4(matrix), total = g.attributes.position.count;
    for (const n of names) {
      if (n === 'color' && vertexColor) for (let i = start * 3; i < (start + total) * 3; i += 3) { data.color[i] = vertexColor.r; data.color[i + 1] = vertexColor.g; data.color[i + 2] = vertexColor.b; }
      else if (n === 'finish') for (let i = start; i < start + total; i++) data.finish.set(finish, i * 4);
      else data[n].set(g.attributes[n].array, start * measurements[n]);
    }
    if (g.index) for (const i of g.index.array) faces[f++] = start + i;
    else for (let i = 0; i < total; i++) faces[f++] = start + i;
    start += total;
    g.computeBoundingBox();
    boxes.push(g.boundingBox);
    yield;
  }
  const mergedGeometry = new THREE.BufferGeometry();
  for (const n of names) mergedGeometry.setAttribute(n, new THREE.BufferAttribute(data[n], measurements[n]));
  mergedGeometry.setIndex(new THREE.BufferAttribute(points > 65535 ? faces : new Uint16Array(faces), 1));
  mergedGeometry.userData.boxes = boxes; // The part dimensions keep the kart above ground during a tumble.
  return mergedGeometry;
}

// Movable parts animate independently. Their pieces still follow their own part.
function* mergeParts(root, movingParts) {
  root.updateMatrixWorld(true);
  const groups = new Map(), inverseMatrices = new Map(movingParts.map((m) => [m, m.matrixWorld.clone().invert()]));
  const size = new THREE.Vector3(), sourceMeshes = [];
  root.traverse((m) => { if (m.isMesh && m.material.depthWrite) sourceMeshes.push(m); });
  for (const m of sourceMeshes) {
    let owner = m.parent;
    while (!inverseMatrices.has(owner)) owner = owner.parent;
    const untextured = Boolean(m.material.userData.plain), material = untextured ? merged : m.material;
    const key = `${owner.uuid} ${material.uuid} ${m.castShadow}`;
    if (!groups.has(key)) groups.set(key, { owner, material, shadow: m.castShadow, pieces: [] });
    groups.get(key).pieces.push({ geo: lowPolyShape(m.geometry, size.setFromMatrixScale(m.matrixWorld)), vertexColor: untextured ? m.material.color : null, finish: untextured ? look.finishOf(m.material.userData.finish) : null, matrix: inverseMatrices.get(owner).clone().multiply(m.matrixWorld) });
    yield;
  }
  sourceMeshes.forEach((m) => m.removeFromParent());
  for (const { owner, material, shadow, pieces } of groups.values()) {
    const m = new THREE.Mesh(yield* merge(pieces, material), material);
    m.castShadow = shadow;
    owner.add(m);
  }
  // Empty groups would add needless work.
  const emptySlots = [];
  root.traverse((g) => { if (g.isGroup && !g.children.length && !inverseMatrices.has(g)) emptySlots.push(g); });
  emptySlots.forEach((g) => g.removeFromParent());
}

// Build each character once, then share the meshes across copies.
// The builder returns { group, ...parts }. Parts can be arrays.
export function cacheModel(build) {
  const models = new Map(), builds = new Map(); // Finished and in-progress models.
  function* buildModel(h) {
    const model = build(h), parts = Object.values(model).flat();
    yield;
    yield* mergeParts(model.group, parts);
    parts.forEach((p, i) => { p.name = `part${i}`; });
    models.set(h, model);
    builds.delete(h);
  }
  // Work on the model until the deadline. Returns true once it is ready.
  function buildUntil(h, until) {
    if (!models.has(h) && !builds.has(h)) builds.set(h, buildModel(h));
    while (!models.has(h) && performance.now() < until) builds.get(h).next();
    return models.has(h);
  }
  function deliver(h) {
    buildUntil(h, Infinity);
    const { group: original, ...others } = models.get(h), group = original.clone(true);
    const find = (p) => group.getObjectByName(p.name);
    return { group, ...Object.fromEntries(Object.entries(others).map(([partName, p]) => [partName, Array.isArray(p) ? p.map(find) : find(p)])) };
  }
  return Object.assign(deliver, { buildUntil, ready: (h) => models.has(h), model: (h) => models.get(h)?.group });
}
