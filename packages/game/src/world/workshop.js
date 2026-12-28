import * as THREE from 'three';
import { look, surface } from '../look/look.js';

// Scenery tools draw repeated geometry with a single InstancedMesh.
export function createSeededRandom(seed) {
  const luck = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return Object.assign(luck, { between: (a, b) => a + (b - a) * luck(), one: (list) => list[Math.floor(luck() * list.length)] });
}

const o = new THREE.Object3D(), base = new THREE.Matrix4(), cr = new THREE.Color();
// A ball with this many sides, or more when the look asks for rounder shapes.
export const round = (across, down) => new THREE.SphereGeometry(1, across * look.roundness, down * look.roundness);
export const CUBE = new THREE.BoxGeometry(1, 1, 1);
export const BALL = round(11, 7);
export const SMALL_BALL = round(8, 5); // For small or distant geometry.

// Each instance sets x, y, z, width l, height a, depth p, turn, rx, rz, and tint.
export function replay(group, geo, material, list, shadow = false) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, material, list.length);
  list.forEach((b, i) => {
    o.position.set(b.x, b.y, b.z);
    o.rotation.set(b.rx ?? 0, b.steering ?? 0, b.rz ?? 0, 'YXZ');
    o.scale.set(b.l ?? 1, b.a ?? b.l ?? 1, b.p ?? b.l ?? 1);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, cr.setHex(b.tint ?? 0xffffff));
  });
  m.castShadow = shadow;
  m.frustumCulled = false;
  group.add(m);
  return m;
}

// Build one part at a time so a repeated multipart object does not freeze the screen.
// Pieces use { geo, material, tint, x, y, z, l, a, p, steering, rx, rz }. Tint may name a theme color.
// Places use { x, y, z, steering, rx, rz, size, ...colors }.
export function* scatter(group, pieces, places) {
  if (!places.length) return;
  const matrices = places.map((q) => {
    o.position.set(q.x, q.y, q.z);
    o.rotation.set(q.rx ?? 0, q.steering ?? 0, q.rz ?? 0, 'YXZ');
    o.scale.setScalar(q.size ?? 1);
    o.updateMatrix();
    return o.matrix.clone();
  });
  for (const b of pieces) {
    const m = new THREE.InstancedMesh(b.geo ?? CUBE, b.material ?? surface(), places.length);
    o.position.set(b.x ?? 0, b.y ?? 0, b.z ?? 0);
    o.rotation.set(b.rx ?? 0, b.steering ?? 0, b.rz ?? 0, 'YXZ');
    o.scale.set(b.l ?? 1, b.a ?? b.l ?? 1, b.p ?? b.l ?? 1);
    o.updateMatrix();
    base.copy(o.matrix);
    places.forEach((q, i) => {
      m.setMatrixAt(i, matrices[i].clone().multiply(base));
      m.setColorAt(i, cr.setHex(typeof b.tint === 'string' ? q[b.tint] : b.tint ?? 0xffffff));
    });
    m.frustumCulled = false;
    group.add(m);
    yield;
  }
}

// Merge pieces into one shape with per-vertex colors. Use it with repeat and the color-at-points option.
export const vertexColored = () => surface({ vertexColors: true });
export function shape(pieces) {
  const v = [], n = [], c = [];
  for (const b of pieces) {
    o.position.set(b.x ?? 0, b.y ?? 0, b.z ?? 0);
    o.rotation.set(b.rx ?? 0, b.steering ?? 0, b.rz ?? 0, 'YXZ');
    o.scale.set(b.l ?? 1, b.a ?? b.l ?? 1, b.p ?? b.l ?? 1);
    o.updateMatrix();
    const g = (b.geo ?? CUBE).clone().applyMatrix4(o.matrix), t = g.index ? g.toNonIndexed() : g;
    cr.setHex(b.tint ?? 0xffffff);
    v.push(...t.attributes.position.array); n.push(...t.attributes.normal.array);
    for (let i = 0; i < t.attributes.position.count; i++) c.push(cr.r, cr.g, cr.b);
  }
  const mergedGeometry = new THREE.BufferGeometry();
  mergedGeometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  mergedGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  mergedGeometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return mergedGeometry;
}

// Draw a texture on demand for paintwork.
export function paintwork(l, a, draw, { repeats = false, pixels = false } = {}) {
  const screen = document.createElement('canvas');
  screen.width = l; screen.height = a;
  draw(screen.getContext('2d'), l, a);
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeats) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (pixels) t.magFilter = THREE.NearestFilter;
  t.anisotropy = 4;
  return t;
}

// Distance in meters to the nearest barrier wall. Negative means inside the track.
export const distanceToTrack = ({ pos, right, grassWidths }, x, z) => {
  let near = Infinity;
  for (let i = 0; i < pos.length; i += 6) {
    const dx = x - pos[i].x, dz = z - pos[i].z;
    near = Math.min(near, Math.hypot(dx, dz) - grassWidths[dx * right[i].x + dz * right[i].z < 0 ? -1 : 1][i]);
  }
  return near;
};

// Sample positions on both sides of the road at regular intervals, skipping places where another segment passes.
export function roadsidePoints(T, luck, { each, fromOffset, until, clearance = 3, startPoint = 0 }) {
  const q = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() }, places = [];
  for (let s = startPoint; s < T.LENGTH - 4; s += each)
    for (const trackSide of [-1, 1]) {
      const local = s + luck.between(-0.3, 0.3) * each;
      T.frame(local, q);
      const d = T.grassAt(local, trackSide) + luck.between(fromOffset, until), x = q.p.x + q.r.x * d * trackSide, z = q.p.z + q.r.z * d * trackSide;
      if (distanceToTrack(T, x, z) < Math.min(fromOffset, clearance) - 0.5) continue;
      // The toTrack option turns the front of the object toward passing karts.
      places.push({ x, z, trackHeight: q.p.y, trackSide, facingTrack: Math.atan2(-q.t.x, -q.t.z), heading: Math.atan2(q.t.x, q.t.z) });
    }
  return places;
}
// Scattered positions in the world, away from the road.
export function offTrackPoints(T, luck, { howMany, area = 330, clearance }) {
  const places = [];
  for (let attempt = 0; attempt < howMany * 12 && places.length < howMany; attempt++) {
    const x = luck.between(-area, area), z = luck.between(-area, area);
    if (distanceToTrack(T, x, z) > clearance && !places.some((l) => Math.hypot(l.x - x, l.z - z) < clearance)) places.push({ x, z });
  }
  return places;
}
