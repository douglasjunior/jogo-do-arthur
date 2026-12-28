import * as THREE from 'three';
import { N } from './track.js';
import { CURB_WIDTH } from './tracks.js';
import { CUBE } from './workshop.js';
import { MAX_KARTS, startPosition } from '../race/grid.js';
import { surface } from '../look/look.js';

// A painted starting slot: a line across the kart's nose and a short one along each side, open at the back.
const SLOT = { front: 3, wide: 4.6, side: 2.4, thick: 0.28 };

// The road is made of long strips. The theme supplies colors as functions of the track segment.
export function* createRoad(group, T, colors) {
  const { pos, right, grassWidths, ROAD_HALF_WIDTH: M } = T, material = surface({ finish: 'road', vertexColors: true, side: THREE.DoubleSide });
  let v = [], c = [];
  const q = [0, 1, 2, 3].map(() => new THREE.Vector3()), cr = new THREE.Color();
  // d is the distance from the center, either constant or a function of the segment.
  // y is height above the road. { ground } extends down to a world height, fixed or computed from the segment.
  const put = (target, i, d, y) => {
    const k = i % N;
    target.copy(pos[k]).addScaledVector(right[k], typeof d === 'function' ? d(k) : d);
    target.y = typeof y === 'object' ? (typeof y.ground === 'function' ? y.ground(k) : y.ground) : pos[k].y + y;
  };
  const stripe = (d0, y0, d1, y1, colorAt) => {
    for (let i = 0; i < N; i++) {
      const hex = colorAt(i);
      if (hex === null) continue;
      put(q[0], i, d0, y0); put(q[1], i, d1, y1); put(q[2], i + 1, d1, y1); put(q[3], i + 1, d0, y0);
      cr.setHex(hex);
      for (const n of [0, 1, 2, 0, 2, 3]) { v.push(q[n].x, q[n].y, q[n].z); c.push(cr.r, cr.g, cr.b); }
    }
  };
  // Merge strips into medium meshes because one giant mesh would freeze the screen while building.
  const close = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    group.add(mesh);
    v = []; c = [];
  };
  // The barrier wall position on one side, plus a few extra meters outward.
  const barrierWall = (l, outside = 0) => (k) => l * (grassWidths[l][k] + outside);
  stripe(barrierWall(-1), -0.06, barrierWall(1), -0.06, colors.edge);
  yield;
  // Tiles also divide the road across its width.
  const columns = colors.tiles ?? 1, width = (2 * M) / columns;
  for (let x = 0; x < columns; x++) {
    stripe(x * width - M, 0, (x + 1) * width - M, 0, (i) => colors.road(i, x));
    if (x % 3 === 2) { yield; close(); }
    yield;
  }
  for (const l of [-1, 1]) {
    stripe(l * M, 0.03, l * (M + CURB_WIDTH), 0.03, colors.curb);
    yield;
    colors.walls(stripe, l, barrierWall);
    yield;
    close();
    yield;
  }
  const [a, b] = colors.start;
  stripe(-0.22, 0.03, 0.22, 0.03, (i) => (i % 8 < 4 && i >= 5 ? colors.risk : null));
  const house = M / 5;
  for (let x = 0; x < 10; x++) stripe(x * house - M, 0.05, (x + 1) * house - M, 0.05, (i) => (i < 4 ? (((i >> 1) + x) % 2 ? a : b) : null));
  // Every place of the largest grid is painted, since the road is built once for all kart counts.
  const f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() };
  const paint = (s0, s1, d0, d1) => {
    [[s0, d0], [s0, d1], [s1, d1], [s1, d0]].forEach(([s, d], n) => { T.frame(s, f); q[n].copy(f.p).addScaledVector(f.r, d).y += 0.05; });
    cr.setHex(a);
    for (const n of [0, 1, 2, 0, 2, 3]) { v.push(q[n].x, q[n].y, q[n].z); c.push(cr.r, cr.g, cr.b); }
  };
  for (let id = 0; id < MAX_KARTS; id++) {
    const { s, d } = startPosition(id, M), front = s + SLOT.front, left = d - SLOT.wide / 2, right = d + SLOT.wide / 2;
    paint(front - SLOT.thick, front, left, right);
    paint(front - SLOT.side, front - SLOT.thick, left, left + SLOT.thick);
    paint(front - SLOT.side, front - SLOT.thick, right - SLOT.thick, right);
  }
  close();
}

// Sample both barrier walls every each meters to keep karts from falling off.
export function barrierWallPositions(T, each, height) {
  const list = [];
  for (const l of [-1, 1]) {
    const line = T.pos.map((p, i) => p.clone().addScaledVector(T.right[i], (T.grassWidths[l][i] - 0.3) * l)), accumulated = [0];
    for (let i = 0; i < N; i++) accumulated.push(accumulated[i] + line[i].distanceTo(line[(i + 1) % N]));
    const total = Math.round(accumulated[N] / each), points = [];
    for (let n = 0, i = 0; n < total; n++) {
      const target = (n / total) * accumulated[N];
      while (accumulated[i + 1] < target) i++;
      points.push(line[i].clone().lerp(line[(i + 1) % N], (target - accumulated[i]) / (accumulated[i + 1] - accumulated[i])));
    }
    points.forEach((p, n) => {
      const q = points[(n + 1) % total];
      list.push({ x: p.x, y: p.y + height, z: p.z, steering: Math.atan2(q.x - p.x, q.z - p.z), number: n, roadSide: l });
    });
  }
  return list;
}

// The theme builds the start gate's columns. All tracks share the checkered banner.
export function createStartGate(group, T, column, [light, dark]) {
  const f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() }, gate = new THREE.Group();
  T.frame(2, f);
  gate.position.copy(f.p);
  gate.rotation.y = Math.atan2(f.t.x, f.t.z);
  const center = Math.min(T.grassAt(2, -1), T.grassAt(2, 1)) - 1.8;
  for (const l of [-1, 1]) column(gate, l * center, l);
  const wide = (center * 2 + 1.7) / 13;
  for (let i = 0; i < 26; i++) {
    const b = new THREE.Mesh(CUBE, surface({ color: (i % 13 + (i > 12)) % 2 ? light : dark }));
    b.scale.set(wide, 1.2, 1.2);
    b.position.set(((i % 13) - 6) * wide, 12 + (i > 12 ? 1.2 : 0), 0);
    gate.add(b);
  }
  group.add(gate);
}
