import * as THREE from 'three';
import { createSeededRandom, replay, scatter, paintwork, roadsidePoints, offTrackPoints, distanceToTrack, CUBE, lambert } from '../workshop.js';
import { createRoad, createStartGate, barrierWallPositions } from '../road.js';

// A block world made of cubes with square-patterned textures.
export const sky = { backgroundColor: 0x7cc4ff, fogColor: 0xb4deff, fogNear: 150, fogFar: 460, high: 0xffffff, low: 0x9db48a };
const GROUND = -4, FLANK = 8; // Grass height and the size of each terrain block.

export function* build(group, T) {
  const luck = createSeededRandom(41);
  // A square pattern centered on one color and light enough to tint.
  const dots = (pitch, variation, n = 8, extra) => paintwork(n, n, (x) => {
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 1 + (luck() - 0.5) * variation;
      x.fillStyle = `rgb(${pitch.map((c) => Math.min(255, Math.round(c * v))).join()})`;
      x.fillRect(i, j, 1, 1);
    }
    extra?.(x, n);
  }, { pixels: true, repeats: true });
  const material = (...a) => lambert({ map: dots(...a) });

  const mutedColors = [0x8b8f99, 0x838791, 0x92969f, 0x7c808a], tile = Array.from({ length: 997 }, () => luck.one(mutedColors));
  yield* createRoad(group, T, {
    tiles: 12,
    edge: (i) => ((i >> 1) % 3 ? 0x6fbf4b : 0x64b242),
    road: (i, x) => tile[((i >> 1) * 12 + x) % 997],
    curb: (i) => ((i >> 1) % 2 ? 0xf4f4f4 : 0xe0503c),
    risk: 0xf6d743, start: [0xffffff, 0x2b2d36],
    walls: (stripe, l, barrierWall) => {
      stripe(barrierWall(l), -0.06, barrierWall(l), -0.9, (i) => ((i >> 1) % 3 ? 0x5da63d : 0x559a37));
      stripe(barrierWall(l), -0.9, barrierWall(l), { ground: GROUND }, (i) => ((i >> 1) % 2 ? 0x94663f : 0x875b37));
    },
  });
  yield;

  // Grass stretches to the horizon.
  const turf = dots([112, 188, 74], 0.16, 16);
  turf.repeat.set(75, 75);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), lambert({ map: turf }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = GROUND;
  group.add(ground);

  // Stepped hills and small pools in the low spots.
  const height = (x, z) => Math.sin(x * 0.021 + 1.3) * 1.6 + Math.sin(z * 0.026 - x * 0.011) * 1.7 + Math.sin((x + z) * 0.047) * 0.8;
  const tops = [], landBlocks = [], waterBlocks = [], sandBlocks = [];
  for (let x = -312; x <= 312; x += FLANK) {
    for (let z = -312; z <= 312; z += FLANK) {
      const distant = distanceToTrack(T, x, z);
      if (distant < 9) continue;
      const h = height(x, z), n = Math.min(Math.floor(h + (distant > 70 ? 1.5 : 0)), Math.floor((distant - 9) / 9) + 1, 5);
      if (n >= 1) {
        const y = GROUND + n * 3;
        tops.push({ x, y: y - 0.5, z, l: FLANK, a: 1, tint: luck.one([0xffffff, 0xf0f6e8, 0xe4eed8]) });
        landBlocks.push({ x, y: (GROUND + y - 1) / 2, z, l: FLANK, a: n * 3 - 1, tint: n > 3 ? 0xa9adb8 : 0x9a6b44 });
      } else if (h < -2.3) waterBlocks.push({ x, y: GROUND + 0.06, z, l: FLANK, a: 0.1, tint: luck.one([0x3f9fe8, 0x4aa8ee, 0x3896e0]) });
      else if (h < -1.9) sandBlocks.push({ x, y: GROUND + 0.06, z, l: FLANK, a: 0.2, tint: 0xecd99a });
    }
    if (x % 16 === 0) yield;
  }
  replay(group, CUBE, material([112, 188, 74], 0.16), tops);
  yield;
  replay(group, CUBE, material([255, 255, 255], 0.14), landBlocks);
  yield;
  replay(group, CUBE, lambert(), [...waterBlocks, ...sandBlocks]);
  yield;
  // Ground height for placing objects on the terrain.
  const minimap = new Map(tops.map((b) => [`${b.x},${b.z}`, b.y + 0.5]));
  const house = (v) => Math.round((v + 312) / FLANK) * FLANK - 312;
  const wet = new Set(waterBlocks.map((b) => `${b.x},${b.z}`));
  const groundAt = (x, z) => minimap.get(`${house(x)},${house(z)}`) ?? GROUND;
  const dry = (l) => !wet.has(`${house(l.x)},${house(l.z)}`);
  // Use the middle of each block so nothing hangs off its edge.
  const snapToTile = (l) => { const y = groundAt(l.x, l.z); return y > GROUND ? { ...l, x: house(l.x), z: house(l.z), y } : { ...l, y }; };
  yield;

  // Small wooden fence.
  const wood = material([255, 255, 255], 0.2);
  yield* scatter(group, [
    { material: wood, tint: 0xa9743f, y: 0.55, l: 0.45, a: 1.3 },
    { material: wood, tint: 0xc08a50, y: 0.85, z: 2, l: 0.22, a: 0.24, p: 4.05 },
    { material: wood, tint: 0xc08a50, y: 0.35, z: 2, l: 0.22, a: 0.24, p: 4.05 },
  ], barrierWallPositions(T, 4, 0));

  // Blocky trees.
  const leaves = material([255, 255, 255], 0.34, 8, (x, n) => { x.fillStyle = '#0003'; for (let i = 0; i < 9; i++) x.fillRect(Math.floor(luck() * n), Math.floor(luck() * n), 1, 1); });
  const trees = [
    ...roadsidePoints(T, luck, { each: 15, fromOffset: 5, until: 16, clearance: 5, startPoint: 5 }),
    ...offTrackPoints(T, luck, { howMany: 130, area: 300, clearance: 14 }),
  ].filter(dry).map((l) => ({ ...snapToTile(l), steering: 0, size: luck.between(0.85, 1.35), leaf: luck.one([0x4f9e3a, 0x5cb044, 0x438c35, 0x6fbf4b, 0xf2a0c4, 0xf0a63a]) }));
  yield* scatter(group, [
    { material: wood, tint: 0x7a5230, y: 3, l: 1.4, a: 6 },
    { material: leaves, tint: 'leaf', y: 6.4, l: 6, a: 3 },
    { material: leaves, tint: 'leaf', y: 8.9, l: 4, a: 2.2 },
    { material: leaves, tint: 'leaf', y: 10.4, l: 2, a: 1.2 },
  ], trees);
  yield;

  // Flowers and grass made of small cubes.
  yield* scatter(group, [{ tint: 0x4f9e3a, y: 0.5, l: 0.2, a: 1 }, { tint: 'flower', y: 1.15, l: 0.7, a: 0.5 }, { tint: 0xffe14d, y: 1.42, l: 0.28, a: 0.2 }],
    roadsidePoints(T, luck, { each: 7, fromOffset: 2, until: 8, clearance: 2 }).filter(dry).map((l) => ({ ...snapToTile(l), size: 1.3, flower: luck.one([0xe8483f, 0xffffff, 0xf7c52d, 0x9a6bf0, 0xff8fc0]) })));

  // Blocky sheep, pigs, and chicks.
  const animals = [...roadsidePoints(T, luck, { each: 41, fromOffset: 4, until: 10, clearance: 4, startPoint: 20 }), ...offTrackPoints(T, luck, { howMany: 30, area: 220, clearance: 12 })]
    .filter(dry).map((l) => ({ ...snapToTile(l), steering: Math.floor(luck() * 8) * 0.785, size: luck.between(1.2, 1.6), wool: luck.one([0xffffff, 0xffffff, 0xe9e2d5, 0xffc4dd, 0x6b6470]) }));
  const legs = (tint, a, x, z, l) => [[-x, -z], [x, -z], [-x, z], [x, z]].map(([px, pz]) => ({ tint, x: px, z: pz, y: a / 2, l, a }));
  const eyes = (x, y, z, l) => [-x, x].map((px) => ({ tint: 0x26222e, x: px, y, z, l, a: l, p: 0.06 }));
  const kind = (n) => animals.filter((_, i) => i % 3 === n);
  yield* scatter(group, [...legs(0xd9b79a, 1, 0.5, 0.8, 0.4), { material: leaves, tint: 'wool', y: 1.65, l: 1.8, a: 1.5, p: 2.6 },
    { tint: 0xe6c5a8, y: 2.3, z: 1.6, l: 1, a: 1, p: 0.9 }, { material: leaves, tint: 'wool', y: 2.85, z: 1.5, l: 1.1, a: 0.4, p: 0.9 }, ...eyes(0.32, 2.4, 2.07, 0.2)], kind(0));
  yield* scatter(group, [...legs(0xe58fa0, 0.7, 0.45, 0.75, 0.42), { tint: 0xf7a8b8, y: 1.3, l: 1.5, a: 1.3, p: 2.4 }, { tint: 0xf7a8b8, y: 1.75, z: 1.5, l: 1.25, a: 1.15, p: 1 },
    { tint: 0xe58fa0, y: 1.6, z: 2.08, l: 0.65, a: 0.42, p: 0.25 }, ...eyes(0.42, 1.95, 2.02, 0.2)], kind(1));
  yield* scatter(group, [{ tint: 0xf2952e, x: -0.25, y: 0.25, l: 0.14, a: 0.5 }, { tint: 0xf2952e, x: 0.25, y: 0.25, l: 0.14, a: 0.5 }, { tint: 0xffd940, y: 0.95, l: 1, a: 0.95, p: 1.2 },
    { tint: 0xffd940, y: 1.65, z: 0.5, l: 0.75, a: 0.75 }, { tint: 0xf2952e, y: 1.55, z: 0.98, l: 0.36, a: 0.2, p: 0.3 }, { tint: 0xf3c51f, x: -0.56, y: 1, l: 0.16, a: 0.55, p: 0.7 }, { tint: 0xf3c51f, x: 0.56, y: 1, l: 0.16, a: 0.55, p: 0.7 }, ...eyes(0.22, 1.78, 0.89, 0.14)], kind(2));
  yield;

  // Block houses with stepped roofs.
  const stone = material([255, 255, 255], 0.22);
  const houses = offTrackPoints(T, luck, { howMany: 14, area: 230, clearance: 17 }).filter(dry).map((l) => ({ ...snapToTile(l), steering: Math.floor(luck() * 4) * Math.PI / 2, size: 1.15, roofTile: luck.one([0xb5493a, 0x4a6fb0, 0x8a5aa8]) }));
  yield* scatter(group, [
    { material: stone, tint: 0x9a9da6, y: 0.7, l: 9, a: 1.4 }, { material: wood, tint: 0xd2a066, y: 3.7, l: 8.2, a: 4.8 },
    ...[0, 1, 2, 3].map((n) => ({ material: wood, tint: 'roofTile', y: 6.7 + n * 1.2, l: 10 - n * 2.6, a: 1.2, p: 10 })),
    { tint: 0x6d4526, y: 2.9, z: 4.15, l: 1.8, a: 3.2, p: 0.2 },
    ...[-2.6, 2.6].map((x) => ({ tint: 0xbfe9ff, x, y: 4, z: 4.15, l: 1.5, a: 1.5, p: 0.2 })),
    ...[-1, 1].map((n) => ({ tint: 0xbfe9ff, x: n * 4.15, y: 4, l: 0.2, a: 1.6, p: 1.8 })),
  ], houses);

  // Square clouds and sun.
  const clouds = [];
  for (let i = 0; i < 34; i++) {
    const x = luck.between(-420, 420), z = luck.between(-420, 420), y = luck.between(62, 80), l = luck.between(22, 40);
    clouds.push({ x, y, z, l, a: 5, p: l * 0.6 }, { x: x + l * 0.4, y, z: z + l * 0.3, l: l * 0.6, a: 5.02, p: l * 0.5 });
  }
  replay(group, CUBE, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, fog: true }), clouds);
  yield;
  const sun = new THREE.Mesh(CUBE, new THREE.MeshBasicMaterial({ color: 0xfff3a0, fog: false }));
  sun.scale.set(46, 46, 4); sun.position.set(230, 210, 330); sun.lookAt(0, 0, 0);
  group.add(sun);

  createStartGate(group, T, (gate, x) => {
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(CUBE, i % 2 ? wood.clone() : stone.clone());
      b.material.color.setHex(i % 2 ? 0xb87f48 : 0x9a9da6);
      b.scale.setScalar(2); b.position.set(x, 1 + i * 2, 0); b.castShadow = true;
      gate.add(b);
    }
  }, [0xffffff, 0x2b2d36]);
}
