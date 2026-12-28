import * as THREE from 'three';
import { BALL, CUBE, replay, shape } from '../workshop.js';
import { newFrame } from '../track.js';
import { cloudMaterial, puff } from './clouds-scenery.js';
import { surface } from '../../look/look.js';

const TOY = surface({ vertexColors: true, emissive: 0xffeeee, emissiveIntensity: 0.07 });
const POST = new THREE.CylinderGeometry(1, 1, 1, 12);
const ROOF = new THREE.LatheGeometry([
  new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(0.98, 0.13),
  new THREE.Vector2(0.62, 0.48), new THREE.Vector2(0.27, 0.76), new THREE.Vector2(0.06, 1),
  new THREE.Vector2(0, 1),
], 16);
const RAINBOW = [0x9b6aeb, 0x489cf5, 0x4ed593, 0xffdf63, 0xffa54b, 0xff638a];

function pack(parts) {
  const geo = new THREE.BufferGeometry();
  for (const attribute of ['position', 'normal', 'color']) {
    const length = parts.reduce((total, tower) => total + tower.attributes[attribute].array.length, 0);
    const data = new Float32Array(length);
    let offset = 0;
    for (const tower of parts) {
      const section = tower.attributes[attribute].array;
      data.set(section, offset);
      offset += section.length;
    }
    geo.setAttribute(attribute, new THREE.BufferAttribute(data, 3));
  }
  return geo;
}

function archBand(radius) {
  const path = new THREE.Shape(), segments = 40, width = 1.2, rise = 0.91;
  path.moveTo(radius + width, 0);
  for (let i = 1; i <= segments; i++) {
    const angle = i * Math.PI / segments;
    path.lineTo((radius + width) * Math.cos(angle), (radius + width) * rise * Math.sin(angle));
  }
  for (let i = segments; i >= 0; i--) {
    const angle = i * Math.PI / segments;
    path.lineTo(radius * Math.cos(angle), radius * rise * Math.sin(angle));
  }
  path.closePath();
  return new THREE.ExtrudeGeometry(path, { depth: 1.6, bevelSize: 0.09, bevelThickness: 0.14, bevelSegments: 2, steps: 1 });
}

function* rainbow(group, T, sites) {
  const f = T.frame(1198, newFrame()), radius = 28.5, center = radius + RAINBOW.length * 0.6;
  const arch = new THREE.Group();
  arch.position.copy(f.p);
  arch.position.y -= 0.55;
  arch.rotation.y = Math.atan2(f.t.x, f.t.z);
  group.add(arch);

  const bands = [];
  for (const [i, tint] of RAINBOW.entries()) {
    bands.push(shape([{ geo: archBand(radius + 1.2 * i), z: -0.8, tint }]));
    yield;
  }
  arch.add(new THREE.Mesh(pack(bands), TOY));
  const feet = [];
  for (const side of [-1, 1]) {
    const x = center * side;
    sites.push({ x: f.p.x + f.r.x * x, z: f.p.z + f.r.z * x, radius: 9.5 });
    puff(feet, x, -1.8, 0, 7.1, 3.1, 5.8, 0.4 * side);
    puff(feet, x, -3.2, 0, 4.9, 2.6, 4.6, 1.15 * side);
  }
  replay(arch, BALL, cloudMaterial(), feet);
}

function* castle(group, sites) {
  const x = 20, y = 11.5, z = -120;
  sites.push({ x, z, radius: 29 });
  const island = new THREE.Group();
  island.position.set(x, y, z);
  group.add(island);

  const cloud = [];
  puff(cloud, 0, -5.6, 0, 22, 6.2, 19, 0.4);
  puff(cloud, 0, -10.1, 1, 14.2, 5.4, 12.5, -0.2);
  puff(cloud, -4, -4.2, 10, 14, 4.2, 9, -0.45);
  puff(cloud, 5, -4.5, -10, 15, 4.1, 9, 0.32);
  replay(island, BALL, cloudMaterial(), cloud);

  const walls = [
    { geo: CUBE, y: 3.5, l: 22, a: 9, p: 16, tint: 0xffeee1 },
    { geo: CUBE, y: 8, l: 22.8, a: 1.25, p: 16.8, tint: 0xffc2cf },
  ];
  for (const side of [-1, 1]) {
    for (let d = -8; d <= 8; d += 4) {
      walls.push({ geo: BALL, x: d, y: 9, z: side * 7.8, l: 1.3, a: 1.12, p: 0.85, tint: 0xfff5ea });
    }
    walls.push({ geo: BALL, y: 2.1, z: side * 8, l: 2.25, a: 3.6, p: 0.45, tint: 0x8260b0 });
    walls.push({ geo: BALL, y: 2, z: side * 8.24, l: 1.68, a: 2.85, p: 0.32, tint: 0xf2aa75 });
  }

  const towerShapes = [];
  const flags = [];
  const towers = [
    [0, 0, 4.7, 19, 0x8881f4, 0xffcf5f],
    [-10, -7, 3.3, 12.4, 0x55b8ec, 0xff7f9e], [10, -7, 3.3, 14, 0xff83a6, 0xffd25e],
    [-10, 7, 3.3, 13.1, 0xff83a6, 0x65cfe9], [10, 7, 3.3, 11.6, 0x55b8ec, 0xff7f9e],
  ];
  for (const [tx, tz, radius, h, roof, flagTint] of towers) {
    const roofHeight = radius * 2;
    const pieces = [
      { geo: POST, x: tx, y: h / 2 - 1.4, z: tz, l: radius, a: h + 2.8, p: radius, tint: 0xfff2e9 },
      { geo: BALL, x: tx, y: h - 0.4, z: tz, l: radius * 1.09, a: 1.24, p: radius * 1.09, tint: 0xffc7da },
      { geo: BALL, x: tx, y: 0.2, z: tz, l: radius * 1.13, a: 1.6, p: radius * 1.13, tint: 0xf4ecff },
      { geo: ROOF, x: tx, y: h, z: tz, l: radius * 1.15, a: roofHeight, p: radius * 1.15, tint: roof },
      { geo: BALL, x: tx, y: h + roofHeight, z: tz, l: 0.5, tint: 0xffd05b },
      { geo: POST, x: tx, y: h + roofHeight + 1.36, z: tz, l: 0.095, a: 2.85, p: 0.095, tint: 0xc78859 },
    ];
    for (let j = 0; j < 4; j++) {
      const angle = j * Math.PI / 2 + 0.12, dx = Math.sin(angle), dz = Math.cos(angle);
      for (const [offset, l, a, tint] of [[-0.04, 0.9, 1.6, 0xf3aec5], [0.16, 0.66, 1.24, 0x6376af]]) {
        pieces.push({ geo: BALL, x: tx + dx * (radius + offset), y: h * 0.65, z: tz + dz * (radius + offset),
          l, a, p: 0.31, steering: angle, tint });
      }
    }
    towerShapes.push(shape(pieces));

    const cloth = new THREE.BufferGeometry();
    cloth.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0, 0, 1.48, 0, 1.68, 1.36, 0.24, 1.73, 0.22, 0.24, 3.4, 1.02, -0.08, 3.16, 0.65, -0.1,
    ], 3));
    cloth.setIndex([0, 2, 1, 0, 3, 2, 2, 3, 5, 2, 5, 4]);
    cloth.computeVertexNormals();
    const flag = new THREE.Mesh(cloth, surface({ finish: 'cloth', color: flagTint, side: THREE.DoubleSide }));
    flag.position.set(tx, h + roofHeight + 1.24, tz);
    flags.push(flag);
    island.add(flag);
    yield;
  }
  towerShapes.push(shape(walls));
  island.add(new THREE.Mesh(pack(towerShapes), TOY));
  return flags;
}

function balloon(pattern) {
  const outline = [
    [0, -3.05], [0.9, -3.0], [1.34, -2.3], [2.12, -1.38],
    [2.91, -0.05], [3.15, 1.2], [2.88, 2.63], [2, 3.56], [0.95, 4.08], [0, 4.19],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const step = Math.PI / 5, panel = new THREE.LatheGeometry(outline, 4, 0, step);
  const parts = Array.from({ length: 10 }, (_, i) => ({ geo: panel, steering: step * i, tint: pattern[i % pattern.length] }));
  parts.push(
    { geo: CUBE, y: -4.55, l: 1.7, a: 0.93, p: 1.3, tint: 0xb77d52 },
    { geo: CUBE, y: -4.1, l: 1.79, a: 0.18, p: 1.39, tint: 0xf0c489 },
    { geo: CUBE, y: -4.92, l: 1.73, a: 0.13, p: 1.33, tint: 0x935933 },
    { geo: POST, y: -2.97, l: 0.98, p: 0.98, a: 0.18, tint: pattern[0] },
  );
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    parts.push({ geo: POST, x: sx * 0.74, y: -3.61, z: sz * 0.54, l: 0.042, a: 1.35, p: 0.042,
      rz: -sx * 0.17, rx: sz * 0.15, tint: 0x825d58 });
  }
  return new THREE.Mesh(shape(parts), TOY);
}

export function* buildLandmarks(group, T, luck) {
  const sites = [];
  yield* rainbow(group, T, sites);
  const flags = yield* castle(group, sites);
  const balloons = [];
  const stations = [
    [184, 1, 64, 32, 2.2], [337, -1, 67, 44, 1.8], [565, -1, 62, 27, 2.1],
    [733, -1, 52, 29, 2.55], [930, -1, 54, 24, 1.75], [1113, -1, 68, 41, 2.35],
    [1393, 1, 70, 28, 2.05], [1494, -1, 58, 39, 1.7],
  ];
  const patterns = [
    [0x438de7, 0xf7f1ff], [0xff648c, 0xffcf68], [0x8663e2, 0xf2beff],
    [0x38bda6, 0xd5f896], [0xffa658, 0xffed9d], [0x6f79e8, 0xa8e8ff],
    [0xff7fb5, 0xffe9a3], [0x43b4ec, 0xb7f6db],
  ];
  const f = newFrame();
  for (const [i, [s, side, offset, height, size]] of stations.entries()) {
    T.frame(s, f);
    const mesh = balloon(patterns[i]);
    mesh.position.copy(f.p).addScaledVector(f.r, side * offset);
    mesh.position.y += height;
    mesh.scale.setScalar(size);
    group.add(mesh);
    balloons.push({ mesh, y: mesh.position.y, phase: luck.between(0, Math.PI * 2), speed: luck.between(24, 43) });
    yield;
  }
  return {
    reserved: (x, z, radius) => sites.some((p) => Math.hypot(x - p.x, z - p.z) < radius + p.radius),
    animate(time) {
      for (let i = 0; i < balloons.length; i++) {
        const { mesh, y, phase, speed } = balloons[i];
        const wave = (time % speed) * Math.PI * 2 / speed + phase;
        mesh.position.y = y + Math.sin(wave) * 2.7;
        mesh.rotation.y = phase + Math.sin(wave) * 0.21;
        mesh.updateMatrix();
      }
      for (let i = 0; i < flags.length; i++) {
        const flag = flags[i];
        flag.rotation.y = 0.35 + Math.sin((time % 4.1) * Math.PI * 2 / 4.1 + i * 0.52) * 0.29;
        flag.updateMatrix();
      }
    },
  };
}
