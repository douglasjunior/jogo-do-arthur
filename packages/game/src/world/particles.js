import * as THREE from 'three';
import { scene } from './scene.js';

// Small cubes for turbo, powers, and confetti.
const PMAX = 260, parts = Array.from({ length: PMAX }, () => ({ v: 0, p: new THREE.Vector3(), d: new THREE.Vector3(), t: 1 }));
const partMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshBasicMaterial(), PMAX);
partMesh.frustumCulled = false;
scene.add(partMesh);
let next = 0;
const partColor = new THREE.Color(), obj = new THREE.Object3D();

export function release(p, color, n, force, life = 0.7, power = false) {
  for (let i = 0; i < n; i++) {
    const x = parts[next];
    x.v = x.t = life * (0.6 + Math.random() * 0.6);
    x.power = power;
    x.p.copy(p);
    x.d.set(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).multiplyScalar(force);
    partMesh.setColorAt(next, partColor.setHex(color));
    next = (next + 1) % PMAX;
  }
  partMesh.instanceColor.needsUpdate = true;
}

export function moveParts(dt) {
  parts.forEach((x, i) => {
    if (x.v > 0) { x.v -= dt; x.d.y -= 14 * dt; x.p.addScaledVector(x.d, dt); }
    obj.position.copy(x.p);
    obj.rotation.set(x.v * 6, x.v * 8, 0);
    obj.scale.setScalar(Math.max(0, x.v / x.t));
    obj.updateMatrix();
    partMesh.setMatrixAt(i, obj.matrix);
  });
  partMesh.instanceMatrix.needsUpdate = true;
}

export function clearPowerParticles() {
  parts.forEach((p) => { if (p.power) p.v = 0; });
}
