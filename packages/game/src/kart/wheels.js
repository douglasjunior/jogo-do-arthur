// Each kart has its own wheels. They all fill the same radius and width, so every kart sits and rolls alike.
import * as THREE from 'three';
import { madeOf } from '../look/look.js';
import { box, cylinder, sphere, wheelRim, addMesh } from './parts.js';

const RUBBER = 0x2a2d3e, TREAD = 0x646b85, WIDTH = 0.6;
const cone = new THREE.ConeGeometry(1, 1, 8);

const disc = (wheel, color, radius, width) => addMesh(wheel, cylinder, color, 0, 0, 0).scale.set(width, radius, radius);
// Crosses the wheel, so one bar makes two spokes or two treads.
const bar = (wheel, color, angle, length, thickness, width) => { addMesh(wheel, box(width, length, thickness), color, 0, 0, 0).rotation.x = angle; };
const bars = (wheel, color, count, ...measures) => { for (let i = 0; i < count; i++) bar(wheel, color, (i * Math.PI) / count, ...measures); };
const hoop = (wheel, color, radius, x) => { for (const side of [-1, 1]) { const m = addMesh(wheel, wheelRim, color, side * x, 0, 0); m.rotation.y = Math.PI / 2; m.scale.setScalar(radius); } };
// A detail on both faces of the wheel, placed at an angle and a distance from the center.
function onFaces(wheel, geo, color, angle, distance, x, scale, turn = 0) {
  for (const side of [-1, 1]) {
    const m = addMesh(wheel, geo, color, side * x, Math.cos(angle) * distance, Math.sin(angle) * distance);
    m.scale.set(...scale);
    m.rotation.x = angle + turn;
  }
}
// Treads make rotation visible from behind.
function tire(wheel, r, { color = RUBBER, tread = TREAD, count = 3 } = {}) {
  madeOf('rubber', () => {
    disc(wheel, color, r, WIDTH);
    for (let i = 0; i < count; i++) bar(wheel, tread, ((i + 0.5) * Math.PI) / count, r * 2 + 0.07, 0.15, 0.5);
  });
}

const STYLES = {
  spokes(wheel, r, c) {
    const hub = c.hub ?? RUBBER;
    tire(wheel, r);
    disc(wheel, c.wheel, r * 0.66, 0.64);
    bars(wheel, hub, 3, r * 1.16, 0.11, 0.67);
    disc(wheel, hub, r * 0.24, 0.7);
  },
  // Spiderweb strands over a colored disc.
  web(wheel, r, c) {
    tire(wheel, r);
    disc(wheel, c.wheel, r * 0.72, 0.62);
    disc(wheel, c.hub, r * 0.6, 0.65);
    bars(wheel, 0xffffff, 4, r * 1.2, 0.035, 0.68);
    for (const size of [0.26, 0.46]) hoop(wheel, 0xffffff, r * size, 0.33);
    disc(wheel, c.bumper, r * 0.14, 0.72);
  },
  // Crossed cubes keep the block look, and their corners reach the same radius as a round tire.
  blocks(wheel, r, c) {
    const side = r * 1.44;
    for (const angle of [0, Math.PI / 4]) bar(wheel, RUBBER, angle, side, side, WIDTH);
    for (let i = 0; i < 4; i++) bar(wheel, TREAD, (i * Math.PI) / 4 + Math.PI / 8, r * 1.9, 0.15, 0.5);
    bar(wheel, c.wheel, 0, r * 0.98, r * 0.98, 0.65);
    bar(wheel, c.hub, 0, r * 0.62, r * 0.62, 0.7);
    bar(wheel, c.wheel, 0, r * 0.26, r * 0.26, 0.75);
  },
  // A three-toed footprint inside an ivory rim.
  footprint(wheel, r, c) {
    tire(wheel, r, { tread: 0x5f8f5a });
    disc(wheel, c.wheel, r * 0.7, 0.64);
    onFaces(wheel, sphere, c.hub, Math.PI, r * 0.18, 0.31, [0.05, r * 0.28, r * 0.28]);
    for (const angle of [-0.75, 0, 0.75]) onFaces(wheel, sphere, c.hub, angle, r * 0.36, 0.31, [0.05, r * 0.22, r * 0.1]);
  },
  // Claws point outward from the hub.
  claws(wheel, r, c) {
    tire(wheel, r, { count: 5 });
    disc(wheel, c.wheel, r * 0.68, 0.63);
    for (let i = 0; i < 5; i++) onFaces(wheel, cone, c.claw, (i * Math.PI * 2) / 5, r * 0.36, 0.3, [0.07, r * 0.5, r * 0.15]);
    disc(wheel, c.claw, r * 0.24, 0.68);
    disc(wheel, c.wheel, r * 0.12, 0.72);
  },
  // Swept blades like a propeller.
  propeller(wheel, r, c) {
    tire(wheel, r);
    disc(wheel, c.hub, r * 0.7, 0.62);
    hoop(wheel, c.wheel, r * 0.66, 0.29);
    for (let i = 0; i < 5; i++) onFaces(wheel, sphere, c.wheel, (i * Math.PI * 2) / 5, r * 0.34, 0.3, [0.05, r * 0.3, r * 0.13], 0.7);
    disc(wheel, c.wheel, r * 0.2, 0.72);
  },
  // Round studs like the back of a swimming reptile.
  studs(wheel, r, c) {
    tire(wheel, r, { tread: c.hub });
    disc(wheel, c.wheel, r * 0.7, 0.63);
    for (let i = 0; i < 6; i++) onFaces(wheel, sphere, c.sail, (i * Math.PI) / 3, r * 0.46, 0.31, [0.06, r * 0.13, r * 0.13]);
    disc(wheel, c.hub, r * 0.3, 0.67);
  },
  // A paw print with one large pad and four toes.
  paw(wheel, r, c) {
    tire(wheel, r, { tread: 0xb97a97 });
    disc(wheel, c.wheel, r * 0.72, 0.64);
    onFaces(wheel, sphere, c.hub, Math.PI, r * 0.18, 0.31, [0.05, r * 0.23, r * 0.3]);
    for (const angle of [-1.05, -0.36, 0.36, 1.05]) onFaces(wheel, sphere, c.hub, angle, r * 0.4, 0.31, [0.05, r * 0.15, r * 0.11]);
  },
  // A tied belt crossing a white wheel.
  belt(wheel, r, c) {
    tire(wheel, r);
    disc(wheel, c.wheel, r * 0.72, 0.63);
    hoop(wheel, c.hub, r * 0.62, 0.3);
    bars(wheel, c.hub, 2, r * 1.2, 0.13, 0.66);
    bar(wheel, c.hub, Math.PI / 4, r * 0.4, r * 0.4, 0.74);
  },
  // A vinyl record with shiny grooves and a colored label.
  record(wheel, r, c) {
    tire(wheel, r);
    disc(wheel, 0x111116, r * 0.86, 0.63);
    for (const size of [0.8, 0.62, 0.46]) hoop(wheel, size === 0.8 ? c.wheel : 0x565a6b, r * size, 0.3);
    disc(wheel, c.hub, r * 0.36, 0.66);
    // The mark on the label shows the record turning.
    onFaces(wheel, sphere, 0xffd23f, 0, r * 0.22, 0.32, [0.03, r * 0.07, r * 0.07]);
    disc(wheel, c.wheel, r * 0.09, 0.72);
  },
  // A metal rover wheel with raised colored grips.
  rover(wheel, r, c) {
    tire(wheel, r, { color: 0x5f7090, tread: c.joint, count: 5 });
    disc(wheel, 0x2a3350, r * 0.74, 0.62);
    bars(wheel, c.wheel, 3, r * 1.36, 0.13, 0.65);
    disc(wheel, c.hub, r * 0.34, 0.69);
    disc(wheel, c.wheel, r * 0.16, 0.74);
  },
};

export const addWheel = (wheel, h, r) => STYLES[h.wheels ?? 'spokes'](wheel, r, h.colors);
