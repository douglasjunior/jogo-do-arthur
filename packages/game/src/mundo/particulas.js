import * as THREE from 'three';
import { cena } from './cena.js';

// Cubinhos para turbo, poderes e confete
const PMAX = 260, parts = Array.from({ length: PMAX }, () => ({ v: 0, p: new THREE.Vector3(), d: new THREE.Vector3(), t: 1 }));
const malhaP = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshBasicMaterial(), PMAX);
malhaP.frustumCulled = false;
cena.add(malhaP);
let prox = 0;
const corP = new THREE.Color(), obj = new THREE.Object3D();

export function soltar(p, cor, n, forca, vida = 0.7, dePoder = false) {
  for (let i = 0; i < n; i++) {
    const x = parts[prox];
    x.v = x.t = vida * (0.6 + Math.random() * 0.6);
    x.dePoder = dePoder;
    x.p.copy(p);
    x.d.set(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).multiplyScalar(forca);
    malhaP.setColorAt(prox, corP.setHex(cor));
    prox = (prox + 1) % PMAX;
  }
  malhaP.instanceColor.needsUpdate = true;
}

export function moverParts(dt) {
  parts.forEach((x, i) => {
    if (x.v > 0) { x.v -= dt; x.d.y -= 14 * dt; x.p.addScaledVector(x.d, dt); }
    obj.position.copy(x.p);
    obj.rotation.set(x.v * 6, x.v * 8, 0);
    obj.scale.setScalar(Math.max(0, x.v / x.t));
    obj.updateMatrix();
    malhaP.setMatrixAt(i, obj.matrix);
  });
  malhaP.instanceMatrix.needsUpdate = true;
}

export function limparParticulasPoder() {
  parts.forEach((p) => { if (p.dePoder) p.v = 0; });
}
