import * as THREE from 'three';
import { distanceToTrack, replay } from '../workshop.js';
import {
  GROUND, BLACK, INK, IVORY, SILVER, STEEL, GOLD, COPPER, BLUE, AQUA, RED, LIME, PINK, TAN, WHITE,
  METAL, BLINK, WAVE, block, can, hose, part, print, assemble,
} from './motherboard-kit.js';
import { hidesFan, hidesCooler } from './motherboard-sky.js';
import { memoryModule } from './motherboard-landmarks.js';

// The parts soldered along the road. Each one stands on y = 0 with its printed side facing +z.
const metal = { finish: METAL };

function capacitor(r, h, sleeve, top = sleeve) {
  const parts = [
    part(block(r * 2.35, 1.3, r * 2.35, 0.3), BLACK, 0, 0.65, 0),
    part(can(r, h, r * 0.2), sleeve, 0, 1.2, 0, sleeve === SILVER ? metal : {}),
    part(can(r * 0.86, 0.35, 0.12), SILVER, 0, 1.1 + h, 0, metal),
    part(new THREE.TorusGeometry(r * 0.99, r * 0.07, 6, 24).rotateX(Math.PI / 2), STEEL, 0, h * 0.88 + 1.2, 0, metal),
    part(new THREE.TorusGeometry(r * 1.0, r * 0.06, 6, 24).rotateX(Math.PI / 2), STEEL, 0, 2.1, 0, metal),
    print('moon', r * 1.6, r * 1.6, 0, h + 1.5, 0, { rx: -Math.PI / 2 }),
  ];
  // The label wraps a third of the can.
  const label = new THREE.CylinderGeometry(r * 1.012, r * 1.012, h * 0.42, 10, 1, true, -0.62, 1.24);
  parts.push({ geo: label, tint: WHITE, name: 'volts', x: 0, y: h * 0.55 + 1.2, z: 0 });
  if (top !== sleeve) parts.push(part(can(r * 1.02, h * 0.13, r * 0.16), top, 0, 1.25 + h * 0.88, 0));
  for (const x of [-1, 1]) parts.push(part(block(r * 0.7, 0.5, 1.2, 0.12), SILVER, x * r * 0.7, 0.25, r * 1.25, metal));
  return parts;
}

function choke(w, h, name) {
  return [
    part(block(w, h, w, w * 0.12), 0xb9c7d2, 0, h / 2 + 0.7, 0, metal),
    part(block(w * 1.03, h * 0.1, w * 1.03, 0.2), 0x5f7180, 0, h * 0.32 + 0.7, 0),
    print(name, w * 0.72, h * 0.36, 0, h * 0.66 + 0.7, w / 2 + 0.04),
    print(name, w * 0.72, w * 0.36, 0, h + 0.75, 0, { rx: -Math.PI / 2 }),
    ...[-1, 1].map((l) => part(block(w * 0.3, h * 0.36, w * 1.08, 0.25), COPPER, l * w * 0.3, h * 0.16, 0, metal)),
  ];
}

// Legs step down from the body to the board.
function legs(side, count, pitch, out, y, wide) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const along = (i - (count - 1) / 2) * pitch;
    for (const [far, height, deep, tall] of [[out + 0.7, y, 1.8, 0.5], [out + 1.5, y / 2, 0.5, y], [out + 2.2, 0.25, 1.8, 0.5]]) {
      const size = side % 2 ? block(deep, tall, wide, 0.1) : block(wide, tall, deep, 0.1);
      const l = side > 1 ? -1 : 1;
      list.push(part(size, SILVER, side % 2 ? l * far : along, height, side % 2 ? along : l * far, metal));
    }
  }
  return list;
}

function chip(w, d, h, name, quad = false) {
  const lift = 1.4, parts = [
    part(block(w, h, d, 0.5), BLACK, 0, h / 2 + lift, 0),
    part(block(w * 1.012, 0.22, d * 1.012, 0.08), 0x4d6172, 0, h * 0.5 + lift, 0),
    print(name, w * 0.7, h * 0.72, 0, h * 0.5 + lift, d / 2 + 0.1),
    print(name, w * 0.72, w * 0.36, 0, h + lift + 0.04, 0, { rx: -Math.PI / 2 }),
    part(can(w * 0.05, 0.16, 0.05, 12), WHITE, -w * 0.4, h + lift, d * 0.38),
  ];
  for (const side of quad ? [0, 1, 2, 3] : [1, 3]) parts.push(...legs(side, quad ? 6 : 5, (side % 2 ? d : w) / (quad ? 6.6 : 5.6), (side % 2 ? w : d) / 2, h * 0.5 + lift, (side % 2 ? d : w) / 13));
  return parts;
}

function heatSink(tint, glow) {
  const parts = [part(block(19, 1.6, 15, 0.4), BLACK, 0, 0.8, 0), part(block(17, 2, 13, 0.4), tint, 0, 2.6, 0, metal)];
  for (let x = 0; x < 7; x++) parts.push(part(block(1.15, 9.5, 12.6, 0.28), tint, (x - 3) * 2.45, 8.1, 0, metal));
  // The wire clip that holds it down.
  parts.push(part(hose([[-10, 0.4, 5], [-9.4, 8, 3], [-8, 13.6, 0], [0, 13.4, 0], [8, 13.6, 0], [9.4, 8, -3], [10, 0.4, -5]], 0.42, 30, 7), GOLD, 0, 0, 0, metal));
  if (glow) for (let x = 0; x < 6; x++) parts.push(part(block(0.7, 0.7, 12.4, 0.1), WHITE, (x - 2.5) * 2.45, 4, 0, { finish: WAVE }));
  return parts;
}

function sata() {
  const parts = [part(block(17, 1.2, 9, 0.3), BLACK, 0, 0.6, 0)];
  for (const x of [-4.2, 4.2]) {
    parts.push(part(block(7.4, 7.4, 1.4, 0.35), RED, x, 4.6, -3), part(block(7.4, 7.4, 1.4, 0.35), RED, x, 4.6, 3),
      part(block(1.3, 7.4, 7.2, 0.35), RED, x - 3.1, 4.6, 0), part(block(1.3, 7.4, 7.2, 0.35), RED, x + 3.1, 4.6, 0),
      part(block(4.8, 5.6, 1.2, 0.2), INK, x, 4.4, 0.4), part(block(4.2, 0.5, 0.4, 0.1), GOLD, x, 7, 1.1, metal));
  }
  // A cable climbs from the back port and leaves over the board.
  parts.push(part(block(6, 4.6, 4.4, 0.7), INK, 4.2, 9.3, 0), part(hose([[4.2, 10, 0], [4.2, 15, -0.5], [4.6, 17, -5], [5.4, 13, -10], [6, 5, -13], [6, -1, -14]], 1.35, 26, 8), RED));
  return parts;
}

function powerPlug() {
  const parts = [part(block(24, 8.4, 10, 0.7), IVORY, 0, 4.8, 0), part(block(25, 1.4, 11, 0.3), 0xe8d3a4, 0, 0.7, 0), part(block(5, 6.6, 1.5, 0.4), IVORY, 0, 5.4, 5.6), part(block(5.6, 1.3, 2, 0.4), IVORY, 0, 8.4, 5.9)];
  for (let i = 0; i < 6; i++) for (const z of [-2.3, 2.3]) {
    const x = (i - 2.5) * 3.8;
    parts.push(part(block(2.9, 1, 3.3, 0.3), 0x7a6540, x, 8.7, z), part(can(0.62, 1.9, 0.2, 8), GOLD, x, 7.9, z, metal));
  }
  return parts;
}

function pins(tint) {
  const parts = [part(block(17, 2.6, 6, 0.4), tint, 0, 1.3, 0)];
  for (let i = 0; i < 6; i++) for (const z of [-1.4, 1.4]) parts.push(part(block(0.85, 7, 0.85, 0.2), GOLD, (i - 2.5) * 2.7, 5.2, z, metal));
  parts.push(part(block(5, 5, 5.4, 0.7), RED, -4.1, 6, 0), part(block(1.4, 1.6, 0.7, 0.2), WHITE, -4.1, 6.6, 2.7));
  return parts;
}

function ceramics() {
  const parts = [];
  for (const [x, z, h] of [[-5.6, 0, 5.2], [0, -0.6, 6.6], [5.6, 0.2, 4.6]]) {
    parts.push(part(block(3.6, h, 4, 0.4), TAN, x, h / 2 + 0.3, z));
    for (const y of [0.9, h - 0.3]) parts.push(part(block(3.9, 1.3, 4.3, 0.3), SILVER, x, y, z, metal));
  }
  return parts;
}

function resistor(name) {
  return [part(block(9.4, 3.4, 5, 0.4), BLACK, 0, 2, 0), print(name, 6, 3, 0, 2.1, 2.54), print(name, 6.6, 3.3, 0, 3.74, 0, { rx: -Math.PI / 2 }),
    ...[-1, 1].map((l) => part(block(2, 3.7, 5.3, 0.4), SILVER, l * 5, 2, 0, metal))];
}

function crystal() {
  const body = new THREE.Shape();
  body.absarc(-3, 0, 2.6, Math.PI / 2, -Math.PI / 2); body.absarc(3, 0, 2.6, -Math.PI / 2, Math.PI / 2);
  const shell = new THREE.ExtrudeGeometry(body, { depth: 6.4, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.5, bevelSegments: 2, curveSegments: 8 }).rotateX(-Math.PI / 2);
  return [part(block(13, 1, 6.8, 0.3), BLACK, 0, 0.5, 0), part(shell, SILVER, 0, 1.4, 0, metal), print('crystal', 6, 3, 0, 5, 3.02)];
}

function lamp(tint) {
  return [part(block(4, 1.4, 3, 0.3), WHITE, 0, 0.7, 0), part(new THREE.SphereGeometry(1.35, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), tint, 0, 1.35, 0, { finish: BLINK }),
    ...[-1, 1].map((l) => part(block(0.8, 1.6, 3.2, 0.2), GOLD, l * 2, 0.8, 0, metal))];
}

function audioJack(tint) {
  return [part(block(8, 8.6, 9, 0.8), tint, 0, 4.4, -1), part(can(3.1, 2.6, 0.4, 20), tint, 0, 4.7, 3, { rx: Math.PI / 2 }), part(can(1.75, 0.2, 0.05, 18), INK, 0, 4.7, 5.5, { rx: Math.PI / 2 }),
    part(new THREE.TorusGeometry(1.85, 0.32, 6, 20), GOLD, 0, 4.7, 5.6, metal)];
}

function memorySlot(tint) {
  const parts = [part(block(30, 3.6, 5, 0.5), tint, 0, 1.8, 0), part(block(27, 0.4, 1.2, 0.1), INK, 0, 3.6, 0)];
  for (let i = 0; i < 13; i++) parts.push(part(block(1.1, 0.7, 0.5, 0.1), GOLD, (i - 6) * 2, 3.6, 0.9, metal));
  for (const l of [-1, 1]) parts.push(part(block(2.6, 7.6, 4, 0.6), IVORY, l * 15, 3.8, 0, { rz: -l * 0.16 }));
  return parts;
}

// A radiator tower with a lit crown, for the skyline.
function tower(tint) {
  const parts = [part(block(17, 3, 17, 0.6), BLACK, 0, 1.5, 0), part(block(11, 26, 11, 0.6), 0x5f7180, 0, 15, 0)];
  for (let i = 0; i < 9; i++) parts.push(part(block(16 - (i % 2) * 1.6, 1.3, 16 - (i % 2) * 1.6, 0.35), i % 2 ? SILVER : tint, 0, 4.6 + i * 2.7, 0, metal));
  parts.push(part(block(15, 2, 15, 0.6), WHITE, 0, 28.6, 0, { finish: WAVE }), part(block(17, 2.2, 17, 0.7), BLACK, 0, 30.6, 0));
  return parts;
}

// r is the space the part needs around it and h its height.
const MODELS = {
  tallBlue: { parts: () => capacitor(4.1, 15.5, SILVER, BLUE), r: 5.4, h: 17 },
  blue: { parts: () => capacitor(3.6, 10.5, BLUE), r: 4.7, h: 12 },
  aqua: { parts: () => capacitor(3.2, 8.4, AQUA), r: 4.2, h: 10 },
  silver: { parts: () => capacitor(3.4, 9.5, SILVER, BLUE), r: 4.4, h: 11 },
  orange: { parts: () => capacitor(3.8, 12.5, 0xff8a1f), r: 5, h: 14 },
  lime: { parts: () => capacitor(3.2, 9, LIME), r: 4.2, h: 11 },
  tower: { parts: () => tower(AQUA), r: 12, h: 32 },
  redTower: { parts: () => tower(RED), r: 12, h: 32 },
  blueMemory: { parts: () => memoryModule(BLUE, 40), r: 27, h: 29 },
  redMemory: { parts: () => memoryModule(RED, 40), r: 27, h: 29 },
  choke30: { parts: () => choke(8.6, 7.2, 'r30'), r: 6, h: 8 },
  choke47: { parts: () => choke(7.4, 6, 'r47'), r: 5.4, h: 7 },
  chip: { parts: () => chip(13, 10, 3.8, 'chip'), r: 8.6, h: 5.4 },
  brain: { parts: () => chip(17, 17, 3.6, 'brain', true), r: 12, h: 5.2 },
  sink: { parts: () => heatSink(SILVER, true), r: 11.5, h: 14 },
  blueSink: { parts: () => heatSink(0x4b9dff, false), r: 11.5, h: 14 },
  sata: { parts: sata, r: 11, h: 18 },
  plug: { parts: powerPlug, r: 12.6, h: 9.5 },
  yellowPins: { parts: () => pins(0xffd23f), r: 9, h: 9 },
  blackPins: { parts: () => pins(BLACK), r: 9, h: 9 },
  ceramics: { parts: ceramics, r: 7.6, h: 7 },
  r103: { parts: () => resistor('code103'), r: 6.2, h: 4 },
  r472: { parts: () => resistor('code472'), r: 6.2, h: 4 },
  crystal: { parts: crystal, r: 6.8, h: 8.5 },
  greenLamp: { parts: () => lamp(0x63ff7d), r: 2.8, h: 3 },
  amberLamp: { parts: () => lamp(0xffb52e), r: 2.8, h: 3 },
  limeJack: { parts: () => audioJack(LIME), r: 6.4, h: 9 },
  pinkJack: { parts: () => audioJack(PINK), r: 6.4, h: 9 },
  blueSlot: { parts: () => memorySlot(BLUE), r: 13, h: 8 },
  aquaSlot: { parts: () => memorySlot(AQUA), r: 13, h: 8 },
};

// Neighborhoods of the board, each about 34 m of roadside before GIANT enlarges it: [model, meters along, meters behind the wall, size].
const BLOCKS = [
  [['tallBlue', -11, 7, 1], ['orange', 0, 7, 1], ['tallBlue', 11, 7, 1], ['choke30', -6, 18, 1.2], ['choke30', 7, 18, 1.2]],
  [['sink', -4, 13, 1.05], ['greenLamp', 10, 5, 1.2], ['aqua', 13, 11, 1.1], ['choke47', 12, 21, 1.2]],
  [['brain', -3, 14, 1.05], ['ceramics', 13, 9, 1], ['lime', 14, 20, 1.1]],
  [['sata', -5, 11, 1.1], ['amberLamp', 7, 5, 1.2], ['blue', 13, 8, 1], ['orange', 13, 19, 1.1]],
  [['tower', -5, 14, 0.8], ['choke30', 9, 9, 1.1], ['lime', 8, 20, 1.2]],
  [['plug', -2, 13, 1.05], ['greenLamp', 13, 5, 1.2], ['aqua', 15, 14, 1.2]],
  [['blueSink', 3, 13, 1.05], ['orange', -13, 8, 1], ['aqua', -13, 18, 1.1]],
  [['chip', -7, 10, 1.1], ['crystal', 9, 8, 1.1], ['silver', 10, 20, 1.15], ['blue', -3, 23, 1.2]],
  [['limeJack', -11, 9, 1.15], ['pinkJack', 4, 9, 1.15], ['yellowPins', -4, 22, 1.2]],
  [['redMemory', 0, 16, 0.56], ['orange', 13, 19, 1.1]],
];
// Low parts for the inside of the curves, where the road ahead must stay in sight.
const LOW = [
  [['r103', -11, 7, 0.95], ['greenLamp', -2, 5, 1], ['r472', 8, 7, 0.95]],
  [['ceramics', -8, 9, 0.75], ['amberLamp', 2, 5, 1], ['r103', 11, 7, 0.95]],
  [['chip', 0, 10, 0.75], ['greenLamp', 12, 5, 1]],
];
const FAR = ['tower', 'blueMemory', 'orange', 'redTower', 'tallBlue', 'redMemory', 'choke30', 'aqua', 'sata', 'lime', 'brain', 'tower', 'tallBlue'];
// The models above are drawn at a comfortable size. On the board they are giants.
const GIANT = 1.3;

export function* buildParts(group, T, luck, material, footprints) {
  const places = Object.fromEntries(Object.keys(MODELS).map((name) => [name, []])), taken = [];
  const f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() };
  function place(name, x, z, size, steering, clearance = 1.2) {
    const { r, h } = MODELS[name], space = r * size;
    if (distanceToTrack(T, x, z) < space + clearance || hidesFan(x, z, h * size, space) || hidesCooler(x, z, h * size, space)) return;
    if (footprints.some((b) => x + space > b.minX && x - space < b.maxX && z + space > b.minZ && z - space < b.maxZ)) return;
    if (taken.some((q) => Math.hypot(x - q.x, z - q.z) < (space + q.space) * 0.92)) return;
    taken.push({ x, z, space });
    places[name].push({ x, y: GROUND, z, l: size, steering });
  }
  let turn = 0;
  for (let s = 8; s < T.LENGTH - 12; s += 34 * GIANT) {
    for (const side of [-1, 1]) {
      T.frame(s, f);
      const inside = f.k * side > 0.006, list = inside ? LOW[turn % LOW.length] : BLOCKS[(turn * 4 + (side > 0 ? 2 : 0)) % BLOCKS.length];
      for (const [name, along, behind, size] of list) {
        const at = (s + along * GIANT + T.LENGTH) % T.LENGTH;
        T.frame(at, f);
        const d = side * (T.grassAt(at, side) + behind * GIANT);
        place(name, f.p.x + f.r.x * d, f.p.z + f.r.z * d, size * GIANT, Math.atan2(-side * f.r.x, -side * f.r.z));
      }
      turn++;
    }
    yield;
  }
  // Larger parts fill the board behind the first rows, always square to it, up to a skyline in the haze.
  for (let i = 0; i < 760; i++) {
    const x = Math.round(luck.between(-420, 420) / 12) * 12, z = Math.round(luck.between(-520, 520) / 12) * 12, wall = distanceToTrack(T, x, z);
    if (wall > 24) place(luck.one(FAR), x, z, wall < 60 ? luck.between(1.3, 1.8) : luck.between(2.2, 3.6), Math.round(luck() * 3) * (Math.PI / 2), 14);
    if (i % 60 === 59) yield;
  }
  for (const [name, list] of Object.entries(places)) {
    if (list.length) replay(group, assemble(MODELS[name].parts()), material, list, true);
    yield;
  }
}
