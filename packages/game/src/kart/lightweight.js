// Each rounded shape gets only as many sides as its size needs. A tiny eye highlight
// needs fewer polygons than a belly. The difference is invisible both near and far.
import * as THREE from 'three';
import { look } from '../look/look.js';
import { sphere, hoodShape, capsule, cylinder, ring, thinRing, wheelRim } from './parts.js';

const ERROR = 0.007 / look.roundness; // How far the edge can deviate from a perfect curve, about one screen pixel.
const segmentCount = (radius, max) => {
  const n = radius > ERROR ? Math.PI / Math.acos(1 - ERROR / radius) : 0;
  return Math.min(max, Math.max(8, 2 * Math.ceil(n / 2)));
};
const torus = (thickness, maxRadialSegments, maxTubeSegments) => [(e) => Math.max(e.x, e.y), maxRadialSegments,
  (n, radius) => new THREE.TorusGeometry(1, thickness, Math.max(6, segmentCount(radius * thickness, maxTubeSegments)), n)];
const largest = (e) => Math.max(e.x, e.y, e.z);

// For each shape, how to measure its radius, how many sides to allow, and how to rebuild it.
const SHAPES = new Map([
  [sphere, [largest, 28, (n) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7))]],
  [hoodShape, [largest, 28, (n) => new THREE.SphereGeometry(1, n, Math.round(n * 0.45), 0, Math.PI * 2, 0, Math.PI / 2)]],
  [capsule, [(e) => Math.max(e.x, e.z), 18, (n) => new THREE.CapsuleGeometry(1, 3, Math.max(3, Math.round(n / 4)), n)]],
  [cylinder, [(e) => Math.max(e.y, e.z), 40, (n) => new THREE.CylinderGeometry(1, 1, 1, n).rotateZ(Math.PI / 2)]],
  [ring, torus(0.3, 32, 12)],
  [thinRing, torus(0.06, 40, 10)],
  [wheelRim, torus(0.15, 36, 12)],
]);
const readyItems = new Map();

// Size is how far the part is stretched along each axis.
export function lowPolyShape(geo, size) {
  if (!SHAPES.has(geo)) return geo;
  const [measureRadius, max, redo] = SHAPES.get(geo), radius = measureRadius(size), n = segmentCount(radius, max);
  const key = `${geo.uuid} ${n} ${geo.type === 'TorusGeometry' ? radius.toFixed(1) : ''}`;
  if (!readyItems.has(key)) readyItems.set(key, redo(n, radius));
  return readyItems.get(key);
}
