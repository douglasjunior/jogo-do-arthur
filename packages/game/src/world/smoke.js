// Chunky puffs of tire smoke, like the ones behind the wheel of the logo.
import * as THREE from 'three';
import { scene } from './scene.js';
import { surface } from '../look/look.js';

const MAX = 320, COLORS = [0xffffff, 0xf1edfb, 0xdcd5ee].map((color) => new THREE.Color(color));
const puffs = Array.from({ length: MAX }, () => ({ left: 0, life: 1, size: 0, place: new THREE.Vector3(), speed: new THREE.Vector3() }));
const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 10, 7), surface({ emissive: 0x6f6889 }), MAX);
mesh.frustumCulled = false;
mesh.visible = false;
puffs.forEach((_, i) => mesh.setColorAt(i, COLORS[i % COLORS.length]));
scene.add(mesh);
const SPREAD = 0.7; // Meters around the tire.
const shape = new THREE.Object3D();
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
  mesh.visible = puffs.some((x) => x.left > 0);
  if (!mesh.visible) return;
  puffs.forEach((x, i) => {
    x.left = Math.max(0, x.left - dt);
    x.place.addScaledVector(x.speed, dt);
    const age = 1 - x.left / x.life; // It swells quickly and then shrinks away.
    shape.position.copy(x.place);
    shape.rotation.set(i, i * 2 + age, 0);
    shape.scale.setScalar(x.left ? x.size * Math.min(1, 0.35 + age * 2.2) * Math.min(1, (1 - age) * 2.5) : 0);
    shape.updateMatrix();
    mesh.setMatrixAt(i, shape.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
}
