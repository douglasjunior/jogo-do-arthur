// Chunky puffs of tire smoke, like the ones behind the wheel of the logo.
import * as pc from 'playcanvas';
import * as THREE from 'three';
import { device } from '../draw/screen.js';
import { ball, show, toy } from '../draw/materials.js';

const COLORS = [0xffffff, 0xf1edfb, 0xdcd5ee], EACH = 107, MAX = COLORS.length * EACH;
const puffs = Array.from({ length: MAX }, () => ({ left: 0, life: 1, size: 0, place: new THREE.Vector3(), speed: new THREE.Vector3() }));
// One draw per color.
const groups = COLORS.map((color) => {
  const e = show(ball(0.5, 7), toy(color, 0.1), { solid: false, always: true }), places = new Float32Array(EACH * 16);
  const buffer = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), EACH, { usage: pc.BUFFER_DYNAMIC, data: places.buffer });
  e.render.meshInstances[0].setInstancing(buffer);
  e.enabled = false;
  return { e, places, buffer };
});
const SPREAD = 0.7; // Meters around the tire.
let next = 0;

// `speed` is the velocity of the kart. The smoke follows it a little, and is gone before the camera behind reaches it.
export function puff(place, speed, size) {
  const x = puffs[next];
  next = (next + 1) % MAX;
  x.left = x.life = 0.32 + Math.random() * 0.16;
  x.size = size * (0.5 + Math.random() * 0.9);
  x.place.copy(place);
  x.place.x += (Math.random() - 0.5) * SPREAD;
  x.place.z += (Math.random() - 0.5) * SPREAD;
  x.speed.copy(speed).multiplyScalar(0.5);
  x.speed.x += (Math.random() - 0.5) * 3;
  x.speed.y += 1 + Math.random() * 1.6;
  x.speed.z += (Math.random() - 0.5) * 3;
}

export function moveSmoke(dt) {
  const any = puffs.some((x) => x.left > 0);
  for (const { e } of groups) e.enabled = any;
  if (!any) return;
  puffs.forEach((x, i) => {
    x.left = Math.max(0, x.left - dt);
    x.place.addScaledVector(x.speed, dt);
    const age = 1 - x.left / x.life; // It swells quickly and then shrinks away.
    const size = x.left ? x.size * Math.min(1, 0.35 + age * 2.2) * Math.min(1, (1 - age) * 2.5) : 0;
    groups[i % COLORS.length].places.set([size, 0, 0, 0, 0, size, 0, 0, 0, 0, size, 0, x.place.x, x.place.y, x.place.z, 1], Math.floor(i / COLORS.length) * 16);
  });
  for (const { buffer, places } of groups) buffer.setData(places.buffer);
}
