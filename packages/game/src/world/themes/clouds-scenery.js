import * as THREE from 'three';
import { distanceToTrack, replay, round } from '../workshop.js';
import { newFrame } from '../track.js';
import { surface } from '../../look/look.js';

const CANOPIES = [0xff7eb5, 0x48c99e, 0xffc658, 0xa694ff, 0x47bdea];
const TREE_SHAPES = [
  [[0, 0, 1, 0.86, 0.95], [-0.6, -0.16, 0.55, 0.52, 0.63], [0.57, -0.08, 0.62, 0.59, 0.66]],
  [[0, -0.2, 0.84, 0.68, 0.82], [0.16, 0.57, 0.68, 0.7, 0.67], [-0.06, 1.15, 0.43, 0.48, 0.44]],
  [[0, 0.04, 1.24, 0.52, 0.92], [-0.81, -0.12, 0.72, 0.44, 0.65], [0.75, -0.09, 0.72, 0.44, 0.68]],
];

export const cloudMaterial = () => surface({ finish: 'cotton', emissive: 0xffdfce, emissiveIntensity: 0.17 });

export function puff(list, x, y, z, l, a, p, steering) {
  const dx = Math.cos(steering) * l, dz = -Math.sin(steering) * l;
  list.push(
    { x, y, z, l: l * 0.73, a, p, steering },
    { x: x - 0.52 * dx, y: y - a * 0.19, z: z - 0.52 * dz, l: l * 0.52, a: a * 0.73, p: p * 0.76, steering },
    { x: x + 0.52 * dx, y: y - a * 0.25, z: z + 0.52 * dz, l: l * 0.58, a: a * 0.76, p: p * 0.83, steering },
  );
}

// Keep smooth silhouettes near the kart and submit less geometry farther down the lap.
export const NEAR_PUFF = round(14, 9);
const FAR_PUFF = round(7, 5);
const CELL_LENGTH = 130;
const TREE_TRUNK = new THREE.CylinderGeometry(0.78, 1.25, 1, 7);

export function* placeCloudBatches(group, batches, material, distance, near = NEAR_PUFF, far = FAR_PUFF) {
  for (const places of batches) {
    if (!places.length) continue;
    const lod = new THREE.LOD();
    const { x, y, z } = places[Math.floor(places.length / 2)];
    lod.position.set(x, y, z);
    const local = places.map((p) => ({ ...p, x: p.x - x, y: p.y - y, z: p.z - z }));
    for (const [geo, threshold] of [[near, 0], [far, distance]]) {
      const mesh = replay(lod, geo, material, local);
      mesh.computeBoundingSphere();
      mesh.frustumCulled = true;
      lod.addLevel(mesh, threshold);
    }
    group.add(lod);
    yield;
  }
}

// Put the foreground groups just ahead of the kart so they stay visible on approach.
const FOREGROUNDS = [
  { s: 100, side: 1, count: 4, size: 2.58, color: 0, shape: 0, height: 2.5 },
  { s: 253, side: 1, count: 3, size: 2.9, color: 3, shape: 1, height: 3.4 },
  { s: 235, side: -1, count: 2, size: 2.5, color: 4, shape: 2, height: 0.5, balls: true },
  { s: 718, side: -1, count: 4, size: 2.68, color: 1, shape: 2, height: 3.2 },
  { s: 689, side: 1, count: 2, size: 2.46, color: 2, shape: 0, height: 0.4, balls: true },
  { s: 827, side: -1, count: 3, size: 2.72, color: 2, shape: 0, height: 3.9 },
  { s: 910, side: -1, count: 4, size: 2.61, color: 4, shape: 1, height: 2.8 },
  { s: 1364, side: 1, count: 3, size: 2.8, color: 1, shape: 2, height: 2.4 },
  { s: 1468, side: 1, count: 4, size: 2.64, color: 0, shape: 1, height: 3.1 },
];

function plant(trunks, treetops, x, ground, z, size, style, turn, tint, low) {
  const h = (low ? 1.48 : style === 1 ? 2.78 : 2.35) * size;
  const vertical = size * (low ? 0.66 : 1);
  const highlight = new THREE.Color(tint).lerp(new THREE.Color(0xffffff), 0.2).getHex();
  trunks.push({ x, y: ground + h / 2 - 0.32, z, l: 0.38 * size, a: h + 1.05, tint: 0xc38484 });
  TREE_SHAPES[style].forEach(([d, dy, l, a, p], i) => treetops.push({
    x: x + Math.cos(turn) * d * size, y: ground + h + dy * vertical, z: z - Math.sin(turn) * d * size,
    l: l * size * 1.13, a: a * vertical, p: p * size, steering: turn, tint: i === 0 ? tint : highlight,
  }));
}

export function* buildCloudside(group, T, luck, reserved) {
  const f = newFrame(), islandSites = [];
  const cells = Array.from({ length: Math.ceil(T.LENGTH / CELL_LENGTH) }, () => ({ islands: [], trunks: [], treetops: [] }));
  const tufts = [];
  const rows = Math.round(T.LENGTH / 27);
  const sites = [...FOREGROUNDS];
  for (let n = 0; n < rows; n++) {
    for (const side of [-1, 1]) sites.push({
      s: n * T.LENGTH / rows + luck.between(1, 6),
      side, count: luck() < 0.78 ? 2 : 3, size: luck.between(1.86, 2.56),
      color: Math.floor(luck() * CANOPIES.length), shape: Math.floor(luck() * 3), height: luck.between(0.35, 2.7),
    });
  }
  for (const [index, site] of sites.entries()) {
    const { s, side, count, size, color, shape, height } = site;
    T.frame(s, f);
    const low = f.k * side > 0.0028;
    const entry = index < FOREGROUNDS.length;
    const cell = cells[Math.floor(s / CELL_LENGTH)];
    const width = T.grassAt(s, side);
    const tx = f.t.x, tz = f.t.z;
    const steering = Math.atan2(f.t.x, f.t.z) + Math.PI / 2;
    for (const offset of entry ? [9.6, 8, 6.5] : [luck.between(6.2, 9.2), 9.9, 4.8]) {
      const d = side * (width + offset);
      const x = f.p.x + f.r.x * d, z = f.p.z + f.r.z * d;
      const depth = Math.min(offset - 1.3, entry ? 7.0 : luck.between(4.4, 6.8));
      const length = entry ? 10.7 : luck.between(6.8, low ? 8.4 : 9.5);
      // Test the middle and ends of the narrow cloud bank against both road levels.
      if ([-0.72, 0, 0.72].some((u) => {
        const px = x + u * length * tx, pz = z + u * length * tz;
        const reach = (u ? 0.7 : 1) * depth + 1.5;
        return distanceToTrack(T, px, pz) < reach || reserved(px, pz, reach);
      })) continue;
      if (islandSites.some((p) => Math.hypot(x - p.x, z - p.z) < (length + p.length) * 0.79)) continue;
      islandSites.push({ x, z, length });
      const rise = low ? 2 : entry ? 4.1 : 3.0;
      const top = f.p.y + (low ? Math.min(height, 0.6) : height);
      puff(cell.islands, x, top - rise, z, length, rise, depth, steering);
      cell.islands.push({ x, y: top - rise * 1.58, z, l: length * 0.57, a: rise * 0.79, p: depth * 0.83, steering, tint: 0xffeddf });

      const first = count === 4 ? -0.64 : count === 3 ? -0.51 : -0.31;
      for (let j = 0; j < count; j++) {
        const along = (first + j * (-first * 2 / (count - 1))) * length;
        const across = (j % 2 ? 0.36 : -0.18) * side * depth;
        const px = x + along * tx + f.r.x * across, pz = z + along * tz + f.r.z * across;
        const treeSize = size * (low ? 0.53 : 1) * [0.74, 1.12, 0.89, 0.62][(j + shape) % 4];
        if (distanceToTrack(T, px, pz) < treeSize * 1.8 + 1) continue;
        const ground = top - rise * (0.17 + 0.72 * (along / length) ** 2);
        plant(cell.trunks, cell.treetops, px, ground, pz, treeSize, (shape + j) % 3,
          steering + luck.between(-0.8, 0.8), CANOPIES[(color + j * 2) % CANOPIES.length], low);
      }
      if (site.balls) {
        for (let j = 0; j < 3; j++) {
          const along = (j - 1) * 2.35, across = -side * depth * 0.53;
          const px = x + along * tx + f.r.x * across, pz = z + along * tz + f.r.z * across;
          cell.treetops.push({ x: px, y: top - 0.28, z: pz, l: 0.85 + j * 0.18, tint: CANOPIES[(color + j) % CANOPIES.length] });
        }
      }
      break;
    }
    if (!entry && width - T.ROAD_HALF_WIDTH > 4 && luck() < 0.72) {
      const d = side * (width - 1.75);
      puff(tufts, f.p.x + f.r.x * d, f.p.y + 0.05, f.p.z + f.r.z * d,
        luck.between(1.15, 1.85), luck.between(0.31, 0.54), 0.68, steering);
    }
    if (index % 8 === 7) yield;
  }
  replay(group, FAR_PUFF, cloudMaterial(), tufts);
  yield;
  yield* placeCloudBatches(group, cells.map((cell) => cell.islands), cloudMaterial(), 106);
  yield* placeCloudBatches(group, cells.map((cell) => cell.treetops), surface({ finish: 'felt' }), 107);
  replay(group, TREE_TRUNK, surface({ finish: 'felt' }), cells.flatMap((cell) => cell.trunks));
}
