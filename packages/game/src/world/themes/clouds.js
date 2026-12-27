import { createSeededRandom, replay, distanceToTrack, BALL, SMALL_BALL, lambert } from '../workshop.js';
import { createRoad, createStartGate, barrierWallPositions } from '../road.js';
import * as THREE from 'three';

// Fluffy cloud islands with pastel-colored trees.
const PASTELS = [0xffc4dd, 0xc9f0d6, 0xd9ccff, 0xffe3b8, 0xbfe6ff];
export const sky = { backgroundColor: 0x8fd3ff, fogColor: 0xb9e4ff, fogNear: 150, fogFar: 480, high: 0xffffff, low: 0xb4b8e0 };

export function* build(group, T) {
  const luck = createSeededRandom(7);
  yield* createRoad(group, T, {
    edge: (i) => ((i >> 3) % 2 ? 0xffffff : 0xeef3ff),
    road: (i) => ((i >> 3) % 2 ? 0x8088bd : 0x7982b6),
    curb: (i) => ((i >> 2) % 2 ? 0xffffff : 0xff9cc4),
    risk: 0xffffff, start: [0xffffff, 0x3b3a66],
    walls: (stripe, l, barrierWall) => {
      stripe(barrierWall(l), -0.06, barrierWall(l), -1.4, () => 0xf1f4ff);
      stripe(barrierWall(l), -1.4, barrierWall(l, -5), -3.6, () => 0xdfe4fb);
      if (l > 0) stripe(barrierWall(-1, -5), -3.6, barrierWall(1, -5), -3.6, () => 0xccd3f3);
    },
  });
  yield;
  // Colored cloud balls form the barrier, with a cloud roll below the edge.
  replay(group, SMALL_BALL, lambert(), barrierWallPositions(T, 5, 0.45).map((m) => ({ ...m, l: 0.75, a: 0.8, p: 1.5, tint: PASTELS[m.number % 5] })));
  yield;
  const fluffy = lambert({ emissive: 0x7f8fc4, emissiveIntensity: 0.55 });
  replay(group, SMALL_BALL, fluffy, barrierWallPositions(T, 7, -1.7).map((m) => ({ ...m, l: 2 + luck() * 1.1, a: 1.35 + luck() * 0.5, p: 4.4 + luck(), tint: 0xffffff })));
  yield;
  const treetops = [], trunks = [], islands = [];
  const cloud = (list, x, y, z, r, cloudPuffs, tint = 0xffffff) => {
    for (let n = 0; n < cloudPuffs; n++) {
      const a = (n / cloudPuffs) * 6.28 + luck() * 0.5, d = n ? r * (0.45 + luck() * 0.3) : 0, t = n ? r * (0.38 + luck() * 0.2) : r * 0.78;
      list.push({ x: x + Math.cos(a) * d, y: y - (n ? 0.2 + luck() * 0.8 : 0), z: z + Math.sin(a) * d, l: t, a: t * 0.55, steering: a, tint });
    }
  };
  for (let attempt = 0, made = 0; attempt < 1200 && made < 38; attempt++) {
    const x = (luck() - 0.5) * 700, z = (luck() - 0.5) * 560, r = 10 + luck() * 13, y = -14 + luck() * 22;
    if (distanceToTrack(T, x, z) < r * 1.5 + 4) continue;
    made++;
    cloud(islands, x, y, z, r * 1.25, 9);
    cloud(islands, x, y - r * 0.4, z, r * 0.8, 4, 0xe6e9ff);
    for (let n = 0; n < 4; n++) {
      const ax = x + (luck() - 0.5) * r * 1.1, az = z + (luck() - 0.5) * r * 1.1, h = 3 + luck() * 3, ground = y + r * 0.36, tint = luck.one(PASTELS);
      trunks.push({ x: ax, y: ground + h / 2, z: az, l: 0.5, a: h + 2, tint: 0xe9d3cb });
      for (const [dx, dy, dz, t] of [[0, 0, 0, 2.6], [1.6, -0.6, 0.5, 1.7], [-1.5, -0.4, -0.6, 1.8], [0.2, 1.7, 0.2, 1.7]]) treetops.push({ x: ax + dx, y: ground + h + 1.8 + dy, z: az + dz, l: t, tint });
    }
  }
  replay(group, BALL, fluffy, islands);
  yield;
  replay(group, new THREE.CylinderGeometry(1, 1.25, 1, 7), lambert(), trunks);
  yield;
  replay(group, SMALL_BALL, lambert({ emissive: 0xffffff, emissiveIntensity: 0.06 }), treetops);
  yield;
  // A sea of clouds below and a few up high.
  const loose = [];
  for (let i = 0; i < 74; i++) {
    const a = luck() * 6.28, r = 60 + luck() * 350, y = i < 48 ? -46 - luck() * 15 : 45 + luck() * 40;
    cloud(loose, Math.cos(a) * r, y, Math.sin(a) * r, 18 + luck() * 14, 5);
  }
  replay(group, BALL, fluffy, loose);
  yield;
  createStartGate(group, T, (gate, x, l) => {
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(BALL, lambert({ color: PASTELS[(i + (l > 0 ? 2 : 0)) % 5] }));
      b.scale.set(1.45, 1.2, 1.45);
      b.position.set(x, 1 + i * 2, 0);
      b.castShadow = true;
      gate.add(b);
    }
  }, [0xffffff, 0x3b3a66]);
}
