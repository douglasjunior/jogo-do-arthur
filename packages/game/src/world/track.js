import * as THREE from 'three';
import { TRACKS, LAP, ROAD_HALF_WIDTH } from './tracks.js';

export { ROAD_HALF_WIDTH };

// Two coordinates describe positions along the course.
//   s = distance traveled along the road
//   d = lateral offset, negative to the left and positive to the right
export const N = 1400;
const UP = new THREE.Vector3(0, 1, 0);

// Fit a smooth closed curve through the points.
function closedCurve(points) {
  const bend = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  const Q = 1500, R = 6;
  let list = Array.from({ length: Q }, (_, i) => { const p = bend.getPoint(i / Q); return [p.x, p.z]; });
  // Smooth the joins so tight corners do not come to a point.
  for (let iteration = 0; iteration < 3; iteration++) list = list.map((_, i) => [0, 1].map((e) => { let sum = 0; for (let k = -R; k <= R; k++) sum += list[(i + k + Q) % Q][e]; return sum / (2 * R + 1); }));
  return (u) => { const f = (u % 1) * Q, i = Math.floor(f), a = list[i % Q], b = list[(i + 1) % Q]; return [0, 1].map((e) => a[e] + (b[e] - a[e]) * (f - i)); };
}

// Distance from the road center to the barrier wall on each side at each part of the lap.
export const MIN_GRASS = ROAD_HALF_WIDTH + 1.8;
const NEAR = 68; // Road distance in meters. Anything closer is part of the same curve.
function grassWidth({ pos, right, bend, step }, { base, outside, shortcut, wave }) {
  const NARROW = Math.ceil(NEAR / step), grassWidths = {};
  for (const l of [-1, 1]) {
    const wants = pos.map((p, i) => {
      const u = (i / N) * Math.PI * 2, phase = l > 0 ? 0.6 : 2.9;
      let outsideLimit = 0, insideLimit = 0;
      for (let e = -9; e <= 9; e++) { const k = bend[(i + e * 2 + N) % N] * l; outsideLimit += Math.max(0, -k) / 19; insideLimit = Math.max(insideLimit, k); }
      const waveFactor = 0.5 + 0.32 * Math.sin(u * 5 + phase) + 0.18 * Math.sin(u * 11 + phase * 2);
      let g = ROAD_HALF_WIDTH + base + outside * Math.min(1, outsideLimit * 60) + shortcut * Math.min(1, insideLimit * 70) + wave * waveFactor;
      if (insideLimit > 0) g = Math.min(g, 0.68 / insideLimit); // Grass on the inside ends well before the center of the turn.
      if (Math.min(i, N - i) * step < 34) g = Math.min(g, ROAD_HALF_WIDTH + 5); // The start gate is always the same width.
      // Share space with neighboring road segments. Narrow the grass where they go above or below this one.
      for (let j = i + NARROW; j <= i + N - NARROW; j += 3) {
        const v = pos[j % N], x = v.x - p.x, z = v.z - p.z, d = Math.hypot(x, z);
        if (d > 90) continue;
        if (Math.abs(v.y - p.y) > 3) { if (d < 58) g = MIN_GRASS; }
        else if ((x * right[i].x + z * right[i].z) * l > 0) g = Math.min(g, d / 2 - 0.3);
      }
      return Math.max(MIN_GRASS, g);
    });
    // Smooth the changes in barrier width to avoid abrupt steps.
    const TILT = 0.34 * step;
    for (let iteration = 0; iteration < 2; iteration++) {
      for (let i = 1; i < N * 2; i++) wants[i % N] = Math.min(wants[i % N], wants[(i - 1) % N] + TILT);
      for (let i = N * 2; i > 0; i--) wants[(i - 1) % N] = Math.min(wants[(i - 1) % N], wants[i % N] + TILT);
    }
    grassWidths[l] = wants.map((_, i) => { let sum = 0; for (let e = -8; e <= 8; e++) sum += wants[(i + e + N) % N]; return sum / 17; });
  }
  return grassWidths;
}

// Divide the lap into N equal parts and cache position, direction, and curvature for each.
function buildTrackLayout({ shape, height, start, grass, length = LAP }) {
  const M = 6000, planarPath = typeof shape === 'function' ? shape : closedCurve(shape);
  const b = Array.from({ length: M + 1 }, (_, i) => { const [x, z] = planarPath(i / M); return new THREE.Vector3(x, height(i / M), z); });
  // Scale only the horizontal plane until the lap has the right length.
  const measureArcLengths = () => { const a = [0]; for (let i = 1; i <= M; i++) a.push(a[i - 1] + b[i].distanceTo(b[i - 1])); return a; };
  let accumulated = measureArcLengths();
  for (let iteration = 0; iteration < 4; iteration++) { const e = length / accumulated[M]; for (const p of b) { p.x *= e; p.z *= e; } accumulated = measureArcLengths(); }
  const total = accumulated[M];
  let pos = [];
  for (let i = 0, j = 0; i < N; i++) {
    const target = (i / N) * total;
    while (accumulated[j + 1] < target) j++;
    pos.push(b[j].clone().lerp(b[j + 1], (target - accumulated[j]) / (accumulated[j + 1] - accumulated[j])));
  }
  const computeTangents = () => pos.map((_, i) => pos[(i + 1) % N].clone().sub(pos[(i + N - 1) % N]).normalize());
  const step = total / N;
  const curves = (tan, right) => tan.map((_, i) => tan[(i + 1) % N].clone().sub(tan[(i + N - 1) % N]).dot(right[i]) / (2 * step));
  const sides = (tan) => tan.map((t) => t.clone().cross(UP).normalize());
  let tan = computeTangents(), right = sides(tan), bend = curves(tan, right);
  // With no marked start, use the straightest stretch so the grid fits behind the line.
  if (start === undefined) {
    let best = Infinity, where = 0;
    for (let i = 0; i < N; i++) {
      let sum = 0;
      for (let k = -45; k < 45; k += 3) sum += Math.abs(bend[(i + k + N) % N]);
      if (sum < best) { best = sum; where = i; }
    }
    const turn = (list) => [...list.slice(where), ...list.slice(0, where)];
    pos = turn(pos); tan = turn(tan); right = turn(right); bend = turn(bend);
  }
  const mod = (s) => ((s % total) + total) % total;
  function frame(s, outFrame) {
    const f = (mod(s) / total) * N, i = Math.floor(f) % N, j = (i + 1) % N, k = f - Math.floor(f);
    outFrame.p.copy(pos[i]).lerp(pos[j], k);
    outFrame.t.copy(tan[i]).lerp(tan[j], k).normalize();
    outFrame.r.copy(right[i]).lerp(right[j], k).normalize();
    outFrame.k = bend[i] + (bend[j] - bend[i]) * k; // Positive curvature turns to the right.
    return outFrame;
  }
  const grassWidths = grassWidth({ pos, right, bend, step }, grass);
  // Distance from road center to the wall. Negative side is left and positive is right.
  function grassAt(s, side) {
    const f = (mod(s) / total) * N, i = Math.floor(f) % N, g = grassWidths[side < 0 ? -1 : 1];
    return g[i] + (g[(i + 1) % N] - g[i]) * (f - Math.floor(f));
  }
  return { pos, right, frame, grassWidths, grassAt, LENGTH: total, ROAD_HALF_WIDTH };
}

const trackLayouts = [];
export const trackLayout = (i) => (trackLayouts[i] ??= buildTrackLayout(TRACKS[i]));

// These values follow the selected track.
export let LENGTH = 0, current = 0;
let active;
export function useTrack(i) {
  active = trackLayout(i);
  current = i;
  ({ LENGTH } = active);
}
const saved = TRACKS.findIndex((p) => p.id === localStorage.getItem('track'));
useTrack(Math.max(0, saved));

export const frame = (s, outFrame) => active.frame(s, outFrame);
// Karts can go as far as just before the barrier wall, whose position varies around the track.
export const limitAt = (s, side) => active.grassAt(s, side) - 1.9;
export const onTrack = (s, d) => Math.sign(d) * Math.min(Math.abs(d), limitAt(s, d));
export const newFrame = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), k: 0 });
const mod = (s) => ((s % LENGTH) + LENGTH) % LENGTH;
export const signedTrackDistance = (a, b) => mod(a - b + LENGTH / 2) - LENGTH / 2;
