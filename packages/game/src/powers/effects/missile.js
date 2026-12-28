import * as THREE from 'three';
import { surface } from '../../look/look.js';

const sphere = new THREE.SphereGeometry(1, 16, 10);
const body = new THREE.CapsuleGeometry(0.39, 0.84, 5, 16).rotateX(Math.PI / 2);
const beak = new THREE.ConeGeometry(0.37, 0.6, 16).rotateX(Math.PI / 2);
const fin = new THREE.ExtrudeGeometry(new THREE.Shape([
  new THREE.Vector2(0.25, -0.75), new THREE.Vector2(0.71, -0.77), new THREE.Vector2(0.36, -0.13),
]), { depth: 0.08, bevelEnabled: false }).rotateX(Math.PI / 2);
const white = surface({ color: 0xfffcf1 });
const fire = new THREE.MeshBasicMaterial({ color: 0xffae43 });
const inks = new Map();

export function createMissile(ctx, missileColor) {
  if (!inks.has(missileColor)) inks.set(missileColor, surface({ color: missileColor, emissive: missileColor, emissiveIntensity: 0.25 }));
  const ink = inks.get(missileColor), mesh = new THREE.Group();
  ctx.addMesh(mesh, body, white);
  ctx.addMesh(mesh, beak, ink, 0, 0, 0.66);
  for (let i = 0; i < 4; i++) ctx.addMesh(mesh, fin, ink).rotation.z = i * Math.PI / 2;
  const flame = ctx.addMesh(mesh, sphere, fire, 0, 0, -0.9);
  flame.scale.set(0.18, 0.18, 0.5);
  return { mesh, flame };
}

export function moveMissile(ctx, effect, m, time) {
  ctx.place(effect.mesh, m, 1);
  if (m.heading < 0) effect.mesh.rotateY(Math.PI);
  effect.flame.scale.z = 0.47 + Math.sin(time * 47) * 0.13;
}
