// Sculpt a human face from each character's measurements.
import * as THREE from 'three';
import { addMesh } from './parts.js';
import { tube } from './driver-raptor.js';

export const bend = (...points) => new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)));
// A rounded forehead, full cheeks, and a narrower chin.
// The taper controls how much the face narrows toward the chin.
// At each height, set the half width and how far the front projects.
export function createFace(FACE) {
  const faceHeight = (y) => Math.max(-1, Math.min(1, y / (y > 0 ? FACE.forehead : FACE.chin)));
  const width = (v) => FACE.wide * Math.sqrt(1 - v * v) * (1 - (v < 0 ? FACE.chinTaper * (-v) ** 1.4 : 0));
  const advance = (v) => FACE.faceDepth * Math.sqrt(1 - Math.abs(v) ** (v < 0 ? 3 : 2.2)); // In profile the chin sits almost directly below the mouth.
  const sideCurve = (side) => Math.sqrt(Math.max(0, 1 - Math.abs(side) ** 2.3)); // The front is flatter than a sphere.
  const forward = (x, y) => { const v = faceHeight(y); return advance(v) * sideCurve(Math.min(1, Math.abs(x) / Math.max(0.001, width(v)))); };

  function headGeometry() {
    const LAP = 36, FLOORS = 26, points = [], faces = [];
    for (let i = 0; i <= FLOORS; i++) {
      const v = Math.cos((i / FLOORS) * Math.PI), y = v * (v > 0 ? FACE.forehead : FACE.chin);
      for (let j = 0; j <= LAP; j++) {
        const a = Math.PI + (j / LAP) * Math.PI * 2, side = Math.sin(a); // The seam starts and ends at the nape under the hair.
        const z = Math.cos(a) > 0 ? advance(v) * sideCurve(side) : FACE.nape * Math.sqrt(1 - v * v) * Math.cos(a);
        points.push(width(v) * side, y, z);
        if (i < FLOORS && j < LAP) { const n = i * (LAP + 1) + j; faces.push(n, n + LAP + 1, n + 1, n + 1, n + LAP + 1, n + LAP + 2); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    return g;
  }

  // The painted band follows the face. Up and low give the heights at each point from -1 to 1.
  function paintOnFace(parent, fillColor, half, top, low, clearance, center = 0) {
    const L = 14, A = 4, points = [], faces = [];
    for (let i = 0; i <= L; i++)
      for (let j = 0; j <= A; j++) {
        const u = (i / L) * 2 - 1, x = center + u * half, y = top(u) + (low(u) - top(u)) * (j / A);
        points.push(x, y, forward(x, y) + clearance);
        if (i < L && j < A) { const n = i * (A + 1) + j; faces.push(n, n + 1, n + A + 1, n + 1, n + A + 2, n + A + 1); }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    return addMesh(parent, g, fillColor, 0, 0, 0);
  }

  // The rounded eye sits flush with the face, with the lid covering a little of the iris.
  function eye(parent, c, side, EYE = { x: 0.232, y: 0.03, wide: 0.122, top: 0.1, low: 0.078 }) {
    const { x, y, wide, top, low } = EYE, center = side * x;
    const corner = (u) => y - side * u * 0.006; // The outer corner is a little lower.
    const high = (u) => corner(u) + top * Math.max(0, 1 - Math.abs(u) ** 2.2) ** 0.62;
    const lowerLid = (u) => corner(u) - low * Math.max(0, 1 - Math.abs(u) ** 2.2) ** 0.68;
    // The eyelids crop the disc. dx and dy give the distance from the center of the eye.
    const disc = (partColor, radius, clearance, dx = 0, dy = 0) => {
      const middle = center + dx, onEye = (u) => (dx + u * radius) / wide, arc = (u) => radius * Math.sqrt(Math.max(0, 1 - u * u));
      paintOnFace(parent, partColor, radius, (u) => Math.min(high(onEye(u)) - 0.004, y + dy + arc(u)), (u) => Math.max(lowerLid(onEye(u)) + 0.002, y + dy - arc(u)), clearance, middle);
    };
    paintOnFace(parent, 0xfaf7f4, wide, high, lowerLid, 0.008, center);
    disc(c.eyes, 0.082, 0.013, 0, 0.012);
    disc(c.iris, 0.07, 0.017, 0, 0.01);
    disc(0x120c0c, 0.038, 0.021, 0, 0.012);
    disc(0xffffff, 0.019, 0.026, 0.026, 0.042);
    // Upper lashes, eyelid crease, and a faint lower line.
    const stroke = (height, clearance, partColor, thickness) => {
      const points = [-1, -0.75, -0.4, 0, 0.4, 0.75, 1].map((u) => [center + u * wide, height(u), forward(center + u * wide, height(u)) + clearance]);
      addMesh(parent, tube(bend(...points), thickness, 0, 1, 12, 6), partColor, 0, 0, 0);
    };
    const outward = (t) => (side > 0 ? t : 1 - t);
    stroke(high, 0.01, c.eyes, (t) => 0.007 + 0.006 * outward(t));
    stroke((u) => high(u) + 0.024, 0, c.fold, () => 0.005);
    stroke(lowerLid, 0.004, c.fold, () => 0.005);
  }

  return { forward, headGeometry, paintOnFace, eye };
}
