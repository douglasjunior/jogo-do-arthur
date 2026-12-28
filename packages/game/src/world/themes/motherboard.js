import * as THREE from 'three';
import { createSeededRandom, paintwork } from '../workshop.js';
import { createRoad, createStartGate } from '../road.js';
import { indexQuads, pack } from './stars-kit.js';
import { FAN, buildSky, sky } from './motherboard-sky.js';
import { buildParts } from './motherboard-parts.js';
import { buildLandmarks, gateColumn } from './motherboard-landmarks.js';
import { GROUND, BLACK, INK, IVORY, GOLD, BLUE, AQUA, WHITE, METAL, WAVE, block, hose, part, assemble, computerMaterial } from './motherboard-kit.js';
import { surface } from '../../look/look.js';

export { sky };

// Each wall is a row of memory slots: blue and turquoise in turns, joined by ivory clips.
const SLOT = 44, CLIP = 3;
const slotColor = (light) => (i) => {
  const place = i % SLOT;
  if (place < CLIP) return light ? IVORY : 0xe3cf9f;
  return Math.floor(i / SLOT) % 2 ? (light ? 0x3d86ff : BLUE) : (light ? 0x3fe0d2 : AQUA);
};

function* buildRoad(group, T, material) {
  const pavement = new THREE.Group();
  pavement.name = 'Pavement and barrier';
  group.add(pavement);
  const tiles = [0x35506a, 0x324c66, 0x38536d, 0x344e68];
  yield* createRoad(pavement, T, {
    tiles: 3,
    road: (i, x) => tiles[((i >> 4) * 3 + x * 5) % tiles.length],
    edge: (i) => ((i >> 3) % 2 ? 0x22b873 : 0x1fb06d),
    curb: (i) => (i % 5 < 4 ? GOLD : 0x0f7a4c),
    start: [WHITE, 0x1d2b3a], risk: WHITE,
    walls: (stripe, l, wall) => {
      stripe(wall(l), -0.06, wall(l), 1.35, slotColor(false));
      stripe(wall(l), 1.35, wall(l, 0.5), 1.62, slotColor(true));
      stripe(wall(l, 0.5), 1.62, wall(l, 0.95), 1.62, (i) => (i % SLOT < CLIP ? IVORY : i % 2 ? GOLD : INK));
      stripe(wall(l, 1.75), 1.4, wall(l, 1.95), { ground: GROUND }, slotColor(false));
    },
  });
  for (const mesh of pavement.children) {
    indexQuads(mesh.geometry);
    pack(mesh.geometry);
    yield;
  }

  // A light bar sits on the outer lip of both walls, and the rainbow runs along it.
  const n = T.pos.length, positions = [], normals = [], index = [], section = [[0.95, 1.6], [1.0, 2.15], [1.7, 2.15], [1.78, 1.38]];
  for (const l of [-1, 1]) {
    const base = positions.length / 3;
    for (let i = 0; i < n; i++) for (const [out, y] of section) {
      const p = T.pos[i], r = T.right[i], d = (T.grassWidths[l][i] + out) * l;
      positions.push(p.x + r.x * d, p.y + y, p.z + r.z * d);
      normals.push(0, 1, 0);
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const a = base + i * 4 + k, b = base + ((i + 1) % n) * 4 + k;
      index.push(...(l > 0 ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
    }
    yield;
  }
  const count = positions.length / 3, bar = new THREE.BufferGeometry();
  bar.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bar.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  bar.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3));
  bar.setAttribute('finish', new THREE.Float32BufferAttribute(new Float32Array(count).fill(WAVE), 1));
  bar.setAttribute('print', new THREE.Float32BufferAttribute(new Float32Array(count * 2).fill(0.99).map((v, i) => (i % 2 ? v : 0.02)), 2));
  bar.setIndex(index);
  pavement.add(new THREE.Mesh(bar, material));
}

// Gold traces painted along both edges of the road. They run in threes, change lanes at 45 degrees and carry pulses of light.
// They stay faint, so that nobody mistakes them for lane markings.
// The starting grid stays clear of them. Paler traces follow the walls on the green board.
const TRACE = { wide: 0.3, gap: 0.8, shift: 2.4, from: 14, clear: 58 };
function* buildTraces(group, T, time) {
  const n = T.pos.length, positions = [], colors = [], along = [], index = [], pads = [], step = T.LENGTH / n, tint = new THREE.Color();
  // A slope of 1 makes the 45 degree turns of a real board.
  const lane = (s) => {
    const u = ((s % 150) + 150) % 150, clamp = (v) => Math.min(TRACE.shift, Math.max(0, v));
    return clamp(u - 40) - clamp(u - 112);
  };
  function line(from, to, wide, height, hex, phase, offset) {
    const start = positions.length / 3;
    tint.setHex(hex);
    for (let i = from; i <= to; i++) {
      const k = i % n, p = T.pos[k], r = T.right[k], d = offset(i * step, k);
      for (const e of [-1, 1]) {
        positions.push(p.x + r.x * (d + e * wide / 2), p.y + height, p.z + r.z * (d + e * wide / 2));
        colors.push(tint.r, tint.g, tint.b);
        along.push(phase === null ? -1 : i * step / 50 + phase);
      }
      if (i < to) { const a = start + (i - from) * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
  }
  for (const l of [-1, 1]) {
    for (let k = -1; k <= 1; k++) {
      const offset = (s) => l * (T.ROAD_HALF_WIDTH * 0.86 + k * TRACE.gap - lane(s + k * 0.33 + (l > 0 ? 75 : 0)));
      line(Math.ceil(TRACE.from / step), Math.floor((T.LENGTH - TRACE.clear) / step), TRACE.wide, 0.035, GOLD, k * 0.09 + (l > 0 ? 0.5 : 0), offset);
      for (let i = 40 + k * 4; i < n - 60; i += 104) {
        const p = T.pos[i], r = T.right[i], d = offset(i * step);
        pads.push([p.x + r.x * d, p.y + 0.055, p.z + r.z * d]);
      }
    }
    yield;
    for (const share of [0.34, 0.42, 0.5]) line(0, n, 0.34, 0.0, 0x57e3a2, null, (s, k) => l * (T.ROAD_HALF_WIDTH + 1.4 + (T.grassWidths[l][k] - T.ROAD_HALF_WIDTH - 1.4) * share));
    yield;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  geometry.setIndex(index);
  const copper = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false });
  copper.onBeforeCompile = (program) => {
    program.uniforms.time = time;
    program.vertexShader = `attribute float along;\nvarying float vAlong;\n${program.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong = along;')}`;
    program.fragmentShader = `uniform float time;\nvarying float vAlong;\n${program.fragmentShader.replace('#include <opaque_fragment>', `
      float beat = fract(vAlong - time * .55), tail = smoothstep(.72, 1., beat) * (1. - smoothstep(.992, 1., beat));
      outgoingLight = mix(outgoingLight * .86, vec3(1., .98, .78), tail * step(0., vAlong + .5));
      #include <opaque_fragment>`)}`;
  };
  group.add(new THREE.Mesh(geometry, copper));
  const ring = new THREE.InstancedMesh(new THREE.RingGeometry(0.24, 0.62, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd766, transparent: true, opacity: 0.32, depthWrite: false }), pads.length), m = new THREE.Matrix4();
  pads.forEach((p, i) => ring.setMatrixAt(i, m.makeTranslation(...p)));
  ring.frustumCulled = false;
  group.add(ring);
}

// Lit power cables arch over the road, held side by side by black combs.
function buildCables(group, T, material, s) {
  const f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() };
  T.frame(s, f);
  const left = -(T.grassAt(s, -1) + 13), right = T.grassAt(s, 1) + 13, top = 33, parts = [], cables = 7, gap = 2.5;
  const path = [[left, 0], [left, 12], [left * 0.86, 25], [left * 0.45, top - 1], [(left + right) / 2, top], [right * 0.45, top - 1], [right * 0.86, 25], [right, 12], [right, 0]];
  for (let i = 0; i < cables; i++) {
    const z = (i - (cables - 1) / 2) * gap;
    parts.push(part(hose(path.map(([x, y]) => [x, y, z]), 1.02, 64, 9), i % 2 ? WHITE : BLACK, 0, 0, 0, i % 2 ? { finish: WAVE } : {}));
  }
  for (const x of [left, right]) parts.push(part(block(9, 7, cables * gap + 4, 1), BLACK, x, 3.5, 0), part(block(9.4, 1.2, cables * gap + 4.4, 0.4), GOLD, x, 7, 0, { finish: METAL }));
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  for (const u of [0.24, 0.38, 0.5, 0.62, 0.76]) {
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    parts.push(part(block(1.5, 3.4, cables * gap + 1.4, 0.4), IVORY, p.x, p.y, 0, { rz: Math.atan2(t.y, t.x) }));
  }
  const root = new THREE.Group(), arch = new THREE.Mesh(assemble(parts), material);
  root.name = `Cable arch at ${s}`;
  root.position.set(f.p.x, GROUND, f.p.z);
  root.rotation.y = Math.atan2(-f.r.z, f.r.x);
  arch.castShadow = true;
  root.add(arch);
  group.add(root);
  return [left, right].map((d) => {
    const x = f.p.x + f.r.x * d, z = f.p.z + f.r.z * d;
    return { minX: x - 11, maxX: x + 11, minZ: z - 11, maxZ: z + 11 };
  });
}

// The circuit board itself: buses of parallel traces that turn at 45 degrees and end in gold vias.
function boardTexture(luck) {
  const size = 1024;
  return paintwork(size, size, (ctx) => {
    ctx.fillStyle = '#17a366'; ctx.fillRect(0, 0, size, size);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // Draw across the borders too, so the pattern repeats without a seam.
    const everywhere = (draw) => { for (const x of [-size, 0, size]) for (const y of [-size, 0, size]) { ctx.save(); ctx.translate(x, y); draw(); ctx.restore(); } };
    for (let bus = 0; bus < 13; bus++) {
      const x = luck.between(0, size), y = (bus / 13) * size, lines = 4 + Math.floor(luck() * 4), run = luck.between(120, 260), drop = luck.between(50, 120) * (luck() < 0.5 ? -1 : 1), tail = luck.between(90, 240);
      const upright = bus % 2, tint = ['#25bd7a', '#0f8d56', '#2cc985'][bus % 3];
      everywhere(() => {
        ctx.translate(x, y);
        if (upright) ctx.rotate(Math.PI / 2);
        for (let k = 0; k < lines; k++) {
          const v = k * 13, bend = run - Math.sign(drop) * k * 5.4;
          ctx.strokeStyle = tint; ctx.lineWidth = 5.5;
          ctx.beginPath(); ctx.moveTo(0, v); ctx.lineTo(bend, v); ctx.lineTo(bend + Math.abs(drop), v + drop); ctx.lineTo(bend + Math.abs(drop) + tail, v + drop); ctx.stroke();
          for (const [a, b] of [[0, v], [bend + Math.abs(drop) + tail, v + drop]]) {
            ctx.fillStyle = '#ffd257'; ctx.beginPath(); ctx.arc(a, b, 6.6, 0, 7); ctx.fill();
            ctx.fillStyle = '#0c6b43'; ctx.beginPath(); ctx.arc(a, b, 2.8, 0, 7); ctx.fill();
          }
        }
      });
    }
    ctx.strokeStyle = ctx.fillStyle = '#d8f7e8'; ctx.lineWidth = 3.5;
    ['C12', 'R47', 'U3', 'L8', 'Q5', 'J1'].forEach((code, i) => {
      const x = 60 + ((i * 337) % 860), y = 90 + ((i * 211) % 820);
      ctx.strokeRect(x, y, 78, 46); ctx.font = '900 26px Arial, sans-serif'; ctx.fillText(code, x + 4, y - 8);
    });
  }, { repeats: true });
}

export function* build(group, T) {
  const time = { value: 0 }, luck = createSeededRandom(4150), material = computerMaterial(time, FAN);
  buildSky(group, time);
  yield;
  yield* buildRoad(group, T, material);
  const paint = new THREE.Group();
  paint.name = 'Road traces';
  group.add(paint);
  yield* buildTraces(paint, T, time);
  yield;
  createStartGate(group, T, (gate, x, l) => {
    const column = gateColumn(material, l);
    column.position.x = x;
    gate.add(column);
  }, [WHITE, 0x1d2b3a]);
  group.children.at(-1).name = 'Memory start gate';
  yield;
  const map = boardTexture(luck);
  map.repeat.set(17, 17);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), surface({ map }));
  board.name = 'Solder mask';
  board.position.y = GROUND;
  board.receiveShadow = true;
  group.add(board);
  yield;

  const landmarks = new THREE.Group();
  group.add(landmarks);
  const spin = yield* buildLandmarks(landmarks, material);
  const footprints = landmarks.children.map((root) => {
    const { min, max } = new THREE.Box3().setFromObject(root);
    return { minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z };
  });
  for (const s of [395, 1300]) {
    footprints.push(...buildCables(group, T, material, s));
    yield;
  }
  const parts = new THREE.Group();
  parts.name = 'Board components';
  group.add(parts);
  yield* buildParts(parts, T, luck, material, footprints);
  group.userData.animate = (t) => {
    time.value = t;
    spin(t);
  };
  group.userData.animate(0);
}
