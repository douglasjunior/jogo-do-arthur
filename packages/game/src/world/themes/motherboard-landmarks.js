import * as THREE from 'three';
import {
  GROUND, BLACK, INK, IVORY, SILVER, STEEL, GOLD, COPPER, BLUE, AQUA, RED, LIME, PINK, BOARD, WHITE,
  METAL, BLINK, WAVE, block, can, hose, part, print, assemble, fanParts, moved,
} from './motherboard-kit.js';

const metal = { finish: METAL }, wave = { finish: WAVE };

function site(group, name, x, z, ry, material, parts) {
  const root = new THREE.Group();
  root.name = name;
  root.position.set(x, GROUND, z);
  root.rotation.y = ry;
  const mesh = new THREE.Mesh(assemble(parts), material);
  mesh.castShadow = true;
  root.add(mesh);
  group.add(root);
  return root;
}

// Add a fan to a landmark. Its blades are a separate mesh that spins.
function fan(root, parts, spinning, material, r, x, y, z, ry = 0) {
  const { frame, blades } = fanParts(r);
  parts.push(...moved(frame, x, y, z, ry));
  const holder = new THREE.Group(), rotor = new THREE.Mesh(assemble(blades), material);
  holder.position.set(x, y, z);
  holder.rotation.y = ry;
  holder.add(rotor);
  root.push(holder);
  spinning.push(rotor);
}

// The processor in its ivory socket under a tower cooler: the skyscraper at the center of the board.
function processor(group, material, spinning) {
  const parts = [
    part(block(66, 2.4, 66, 0.8), IVORY, 0, 1.2, 0), part(block(56, 2, 56, 0.7), 0xe9d6a8, 0, 3, 0),
    part(block(48, 2.4, 48, 0.8), BOARD, 0, 4.6, 0), part(block(40, 3, 40, 1), SILVER, 0, 6.6, 0, metal),
    part(hose([[31, 3, -30], [33, 3.4, 0], [31.5, 3.4, 29], [24, 3.4, 32]], 0.8, 20, 8), SILVER, 0, 0, 0, metal),
    part(block(28, 5, 26, 0.9), COPPER, 0, 10.2, 0, metal), print('karthurDark', 30, 8, 0, 6.8, 20.06),
  ];
  for (let i = 0; i < 13; i++) for (const l of [-1, 1]) {
    parts.push(part(can(0.8, 1.4, 0.3, 8), GOLD, (i - 6) * 4.4, 2.3, l * 30.4, metal), part(can(0.8, 1.4, 0.3, 8), GOLD, l * 30.4, 2.3, (i - 6) * 4.4, metal));
  }
  for (const [x, z] of [[-39, -39], [39, -39], [-39, 39], [39, 39]]) parts.push(part(can(5, 0.6, 0.2, 24), COPPER, x, 0, z, metal), part(can(2.8, 3, 0.6, 18), STEEL, x, 0.4, z, metal), part(block(4, 0.5, 0.8, 0.1), INK, x, 3.4, z));
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 5;
    parts.push(part(hose([[-19.5, 54, z], [-19.5, 24, z], [-16, 13, z], [-8, 10.4, z], [8, 10.4, z], [16, 13, z], [19.5, 24, z], [19.5, 54, z]], 1.35, 44, 10), COPPER, 0, 0, 0, metal));
    for (const l of [-1, 1]) parts.push(part(can(1.7, 2.6, 0.6, 12), SILVER, l * 19.5, 52.6, z, metal));
  }
  for (let i = 0; i < 20; i++) parts.push(part(block(47, 0.75, 21, 0.2), i % 2 ? 0xf3fbff : 0xc9dbe6, 0, 16.5 + i * 1.72, 0, metal));
  parts.push(part(block(49, 3.4, 23, 0.9), BLACK, 0, 51.4, 0), part(block(50, 0.9, 24, 0.3), WHITE, 0, 49.4, 0, wave), print('karthur', 26, 11, 0, 53.14, 0, { rx: -Math.PI / 2 }));
  const fans = [];
  fan(fans, parts, spinning, material, 19, 0, 33, 15);
  fan(fans, parts, spinning, material, 19, 0, 33, -15, Math.PI);
  site(group, 'Processor and cooler', 0, 0, -0.62, material, parts).add(...fans);
}

function graphicsCard(group, material, spinning) {
  const parts = [
    part(block(104, 4.4, 9, 0.8), BLACK, 0, 2.2, 0), part(block(100, 0.6, 3, 0.1), INK, 0, 4.4, 0),
    part(block(98, 28, 1.8, 0.4), BOARD, 0, 19, -5), part(block(102, 27, 2, 0.7), STEEL, 0, 21.5, -7, metal),
    part(block(100, 25, 9, 1.8), BLACK, 0, 21, 0), part(block(3, 38, 13, 0.6), SILVER, -52, 19, 0, metal),
    part(block(98, 2.8, 5.4, 0.8), WHITE, 0, 34.8, 0.4, wave), print('gpu', 40, 7, -20, 34.8, 3.2),
  ];
  for (let i = 0; i < 40; i++) parts.push(part(block(1.5, 3, 2.4, 0.2), GOLD, (i - 19.5) * 2.3, 5.4, -5, metal));
  for (let i = 0; i < 34; i++) parts.push(part(block(0.7, 23, 7, 0.15), SILVER, (i - 16.5) * 2.9, 21, -1.4, metal));
  for (const l of [-1, 1]) {
    parts.push(part(block(15, 3, 3, 0.8), RED, l * 15.6, 33, 4.6, { rz: l * 0.5 }), part(block(15, 3, 3, 0.8), RED, l * 15.6, 9.4, 4.6, { rz: -l * 0.5 }));
    parts.push(part(block(2.4, 22, 3, 0.8), RED, l * 47.5, 21, 4.4));
  }
  const fans = [];
  for (const x of [-31, 0, 31]) fan(fans, parts, spinning, material, 11.6, x, 21, 5);
  site(group, 'Graphics card', -150, 212, 1.8, material, parts).add(...fans);
}

export function memoryModule(tint, wide) {
  const label = Math.min(26, wide * 0.42);
  const parts = [
    part(block(wide + 12, 4, 7, 0.7), tint, 0, 2, 0), part(block(wide, 8, 1.6, 0.3), BOARD, 0, 7, 0),
    part(block(wide, 17, 4.6, 0.9), BLACK, 0, 17, 0), part(block(wide * 0.96, 3, 4, 0.9), WHITE, 0, 27, 0, wave),
    print('memory', label, label * 0.3, 0, 16.5, 2.72), print('memory', label, label * 0.3, 0, 16.5, -2.72, { ry: Math.PI }),
  ];
  for (const l of [-1, 1]) {
    parts.push(part(block(4, 14, 5, 0.9), IVORY, l * (wide / 2 + 3), 7, 0, { rz: l * 0.05 }));
    for (const z of [-2.5, 2.5]) for (let i = 0; i < 3; i++) parts.push(part(block(3.2, 15.5, 1.2, 0.4), [tint, SILVER, tint][i], l * (wide * 0.27 + i * 5), 17, z, { rz: -l * 0.42, ...(i === 1 ? metal : {}) }));
  }
  const count = Math.floor(wide / 2.6);
  for (let i = 0; i < count; i++) parts.push(part(block(1.5, 2.6, 2, 0.15), GOLD, (i - (count - 1) / 2) * 2.5, 5.4, 0, metal));
  return parts;
}

function memoryBank(group, material) {
  const parts = [];
  [AQUA, BLUE, AQUA, BLUE].forEach((tint, i) => parts.push(...moved(memoryModule(tint, 68), i * 6 - 9, 0, i * 13 - 19.5)));
  site(group, 'Memory bank', 135, 205, 0, material, parts);
}

function backPanel(group, material) {
  const parts = [part(block(190, 3, 34, 0.8), BLACK, 0, 1.5, 0)];
  const shell = (x, w, h, tint, more) => parts.push(part(block(w, h, 24, 1), tint, x, h / 2 + 3, 0, more));
  const mouth = (x, y, w, h, tongue) => {
    parts.push(part(block(w, h, 0.8, 0.3), INK, x, y, 12));
    if (tongue) parts.push(part(block(w * 0.84, h * 0.36, 2.4, 0.3), tongue, x, y + h * 0.14, 12.4), ...[-1.5, -0.5, 0.5, 1.5].map((i) => part(block(w * 0.1, 0.4, 2.2, 0.1), GOLD, x + i * w * 0.19, y - h * 0.07, 12.6, metal)));
  };
  for (const x of [-78, -50]) { shell(x, 25, 31, SILVER, metal); mouth(x, 12, 20, 9, BLUE); mouth(x, 26, 20, 9, BLUE); }
  shell(-18, 30, 34, SILVER, metal); mouth(-18, 18, 22, 17);
  for (let i = 0; i < 8; i++) parts.push(part(block(1.3, 4.6, 1, 0.2), GOLD, -25.7 + i * 2.2, 24, 12.6, metal));
  for (const [x, tint] of [[-27, 0x63ff7d], [-9, 0xffb52e]]) parts.push(part(block(3.6, 2.4, 0.8, 0.3), tint, x, 33.5, 12.2, { finish: BLINK }));
  shell(24, 44, 24, AQUA); parts.push(part(block(46, 26, 2, 1), SILVER, 24, 15.4, 11.4, metal), part(block(29, 13, 3.6, 2.4), AQUA, 24, 15.4, 13));
  for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) parts.push(part(can(0.75, 0.6, 0.1, 10), INK, 24 + (i - 2) * 4.6 + (row % 2) * 1.6 - 0.8, 11.6 + row * 3.8, 14.7, { rx: Math.PI / 2 }));
  for (const l of [-1, 1]) parts.push(part(new THREE.CylinderGeometry(2.6, 2.6, 5, 6), STEEL, 24 + l * 18.6, 15.4, 14, { rx: Math.PI / 2, ...metal }));
  [LIME, PINK, 0x3aa0ff].forEach((tint, i) => {
    const y = 7.4 + i * 11;
    parts.push(part(block(16, 10.4, 24, 0.9), tint, 66, y, 0), part(can(4, 3, 0.5, 24), tint, 66, y, 11.6, { rx: Math.PI / 2 }), part(can(2.1, 0.3, 0.1, 18), INK, 66, y, 14.5, { rx: Math.PI / 2 }));
  });
  parts.push(part(block(192, 2.2, 3, 0.6), WHITE, 0, 39.4, 0, wave), part(block(192, 1.6, 26, 0.5), BLACK, 0, 37.6, 0));
  site(group, 'Back panel ports', 8, -398, 0, material, parts);
}

function battery(group, material) {
  const coin = [part(can(23, 5.6, 1.1, 40), SILVER, 0, 0, 0, metal), part(can(20.6, 0.5, 0.2, 40), 0xdce7ee, 0, 5.6, 0, metal), print('battery', 28, 14, 0, 6.14, 1, { rx: -Math.PI / 2 })];
  const parts = [part(can(27, 4, 1, 32), BLACK, 0, 0, 0), ...moved(coin, 0, 8, 0, 0, 0.42),
    part(block(12, 9, 5, 1), BLACK, 0, 4.5, 24), part(block(5, 22, 3, 0.7), GOLD, 0, 13, -22, { rx: 0.35, ...metal }), part(block(9, 3, 9, 0.7), GOLD, 0, 23, -18, metal)];
  site(group, 'Battery', -150, -178, 0.5, material, parts);
}

// Two memory modules stand on end as the columns of the start gate.
export function gateColumn(material, side) {
  const parts = [part(block(7.4, 3.2, 7.4, 0.7), side < 0 ? BLUE : AQUA, 0, 1.2, 0), part(block(1.2, 13.4, 5.2, 0.2), BOARD, side * 1.2, 8.4, 0),
    part(block(2.4, 13.2, 5.6, 0.6), BLACK, 0, 8.9, 0), part(block(1.6, 13.6, 1.5, 0.5), WHITE, 0, 9, 3.3, wave), part(block(1.6, 13.6, 1.5, 0.5), WHITE, 0, 9, -3.3, wave),
    part(block(4, 2, 7.4, 0.6), IVORY, 0, 16, 0)];
  for (let i = 0; i < 4; i++) for (const l of [-1, 1]) parts.push(part(block(0.5, 1.9, 3.6, 0.2), i % 2 ? SILVER : GOLD, l * 1.35, 4.6 + i * 2.9, 0, { rx: 0.5, ...metal }));
  return new THREE.Mesh(assemble(parts), material);
}

export function* buildLandmarks(group, material) {
  const spinning = [];
  for (const build of [processor, graphicsCard, memoryBank, backPanel, battery]) {
    build(group, material, spinning);
    yield;
  }
  return (t) => spinning.forEach((rotor, i) => { rotor.rotation.z = -t * (2.2 + (i % 3) * 0.3); rotor.updateMatrix(); });
}
