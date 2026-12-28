import * as THREE from 'three';
import { createSeededRandom, replay, BALL, CUBE } from '../workshop.js';
import { createRoad, createStartGate, barrierWallPositions } from '../road.js';
import { buildCloudside, cloudMaterial, puff, placeCloudBatches } from './clouds-scenery.js';
import { buildLandmarks } from './clouds-landmarks.js';
import { buildCloudSky, HORIZON } from './clouds-sky.js';
import { surface } from '../../look/look.js';

const BALLOON_COLORS = [0xff7fb5, 0xffc145, 0x5ccb8f, 0x8e7bff, 0x3fb4f0];
const GATE_BALL = new THREE.SphereGeometry(1, 24, 14);
const ASPHALT = [0x6a6fb0, 0x5f64a4, 0x656aac, 0x696eae];
export const sky = {
  backgroundColor: HORIZON, fogColor: HORIZON, fogNear: 135, fogFar: 475,
  high: 0xffffff, low: 0xf0f4ff, light: 2.1, sunIntensity: 2.25, sunColor: 0xfff5e5,
  sunOffset: [-38, 64, -27],
};

// Wrap each profile around the lap so the rail and bridge have no joints at the finish line.
function* sweep(group, T, stride, profile, material) {
  const vertices = [], indices = [], colors = [];
  const rows = Math.ceil(T.pos.length / stride);
  let width;
  for (let row = 0; row < rows; row++) {
    const i = row * stride, p = T.pos[i], r = T.right[i], section = profile(i);
    width = section.length;
    for (const [d, y, light = 1] of section) {
      vertices.push(p.x + r.x * d, p.y + y, p.z + r.z * d);
      if (material.vertexColors) colors.push(light, light, light);
    }
    if (row % 120 === 119) yield;
  }
  for (let row = 0; row < rows; row++) {
    const start = row * width, next = ((row + 1) % rows) * width;
    for (let a = 0; a < width; a++) {
      const b = (a + 1) % width;
      indices.push(start + a, next + a, start + b, start + b, next + a, next + b);
    }
    if (row % 120 === 119) yield;
  }
  yield;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  if (material.vertexColors) geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, material));
}

function* cloudRail(group, T) {
  const material = surface({ finish: 'cotton', color: 0xfffaf8, emissive: 0xfff4ee, emissiveIntensity: 0.18 });
  const section = Array.from({ length: 8 }, (_, n) => {
    const angle = n * Math.PI / 4;
    return [Math.cos(angle), Math.sin(angle)];
  });
  for (const side of [-1, 1]) {
    yield* sweep(group, T, 2, (i) => {
      const wave = 0.5 + 0.5 * Math.cos(i * 2 * Math.PI * 195 / T.pos.length);
      const wall = side * (T.grassWidths[side][i] - 0.15);
      return section.map(([d, y]) => [wall + d * (0.72 + 0.31 * wave), 0.28 + y * (0.47 + 0.17 * wave)]);
    }, material);
    yield;
  }
  const stations = barrierWallPositions(T, 10, 0.66);
  const batches = [];
  for (const side of [-1, 1]) {
    const balls = stations.filter((point) => point.roadSide === side);
    for (let i = 0; i < balls.length; i += 15) {
      batches.push(balls.slice(i, i + 15).map((m) => ({
        ...m, l: 0.83, a: 0.72, p: 0.9, tint: BALLOON_COLORS[(m.number + (side > 0 ? 2 : 0)) % 5],
      })));
    }
  }
  yield* placeCloudBatches(group, batches, surface(), 73);
}

function* cloudDeck(group, T) {
  const material = surface({ finish: 'cotton', color: 0xfff1e9, emissive: 0xffe8db, emissiveIntensity: 0.20, vertexColors: true });
  yield* sweep(group, T, 2, (i) => {
    const left = -T.grassWidths[-1][i], right = T.grassWidths[1][i];
    const phase = i * 2 * Math.PI * 184 / T.pos.length;
    const rim = 0.5 + 0.5 * Math.cos(phase);
    const bridge = 1 - THREE.MathUtils.smoothstep(Math.abs(i * T.LENGTH / T.pos.length - 1253), 41, 91);
    const section = [[left + 0.38, -0.09], [right - 0.38, -0.09], [right + 0.2 + 0.32 * rim, -0.66]];
    // Round the bridge as one shell so its crosswise ribs don't intersect the deck.
    for (let j = 0; j <= 10; j++) {
      const u = 1 - j / 5, shoulder = Math.sqrt(Math.max(0, 1 - u * u));
      const rib = 0.5 + 0.5 * Math.cos(phase + 0.85 * u * u + 0.37 * u);
      const d = Math.abs(u) * (u < 0 ? left + 0.46 : right - 0.46);
      const depth = 1.17 + shoulder * (0.4 + 0.2 * rim + bridge * (0.55 + 1.18 * rib));
      section.push([d, -depth, 1 - bridge * (1 - rib) * (0.14 + shoulder * 0.14)]);
    }
    section.push([left - 0.2 - 0.32 * rim, -0.66]);
    return section.reverse();
  }, material);
}

function startGate(group, T) {
  const balls = [], clouds = [];
  createStartGate(group, T, (_gate, x, side) => {
    for (let i = 0; i < 6; i++) balls.push({
      x, y: 1.18 + i * 2.11, z: 0, l: 1.5, a: 1.16, p: 1.36,
      tint: BALLOON_COLORS[(i + (side > 0 ? 2 : 0)) % 5],
    });
    puff(clouds, x, 0.6, 0, 2.4, 0.95, 1.75, side);
    puff(clouds, x + side * 0.42, 12.65, 0, 1.75, 0.84, 1.32, -side);
  }, [0xffffff, 0x343973]);

  // The checkerboard is one instanced row pair, with the same spacing as the shared gate.
  const gate = group.children.at(-1);
  replay(gate, GATE_BALL, surface(), balls, true);
  replay(gate, BALL, cloudMaterial(), clouds);
  const banner = gate.children.filter((part) => part.geometry === CUBE);
  replay(gate, CUBE, surface(), banner.map((part) => ({
    x: part.position.x, y: part.position.y, z: part.position.z,
    l: part.scale.x, a: part.scale.y, p: part.scale.z, tint: part.material.color.getHex(),
  })));
  gate.remove(...banner);
  for (const part of banner) part.material.dispose();
}

export function* build(group, T) {
  yield* createRoad(group, T, {
    tiles: 4,
    edge: (i) => ((i >> 4) % 2 ? 0xdce6fb : 0xcbd8f6),
    road: (i, column) => ASPHALT[(Math.floor((i + 6 * (column % 2)) / 15) + 3 * column) % ASPHALT.length],
    curb: (i) => ((i >> 2) % 2 ? 0xffffff : 0xf0468a),
    risk: 0xffe27a,
    start: [0xffffff, 0x343973],
    walls: (stripe, side) => {
      const edge = side * T.ROAD_HALF_WIDTH;
      stripe(edge - side * 0.72, 0.025, edge - side * 0.91, 0.025, () => 0xd3defb);
    },
  });
  yield;
  yield* cloudDeck(group, T);
  yield* cloudRail(group, T);
  yield;
  const moveSky = yield* buildCloudSky(group, createSeededRandom(7));
  const landmarks = yield* buildLandmarks(group, T, createSeededRandom(29));
  yield* buildCloudside(group, T, createSeededRandom(43), landmarks.reserved);
  startGate(group, T);
  group.userData.animate = (time) => {
    moveSky(time);
    landmarks.animate(time);
  };
}
