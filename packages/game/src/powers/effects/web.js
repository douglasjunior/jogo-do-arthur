import * as THREE from 'three';
// Irregular spokes and rings of concave arcs share one mesh.
function webGeometry() {
  const lightRays = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 + 0.09 * Math.sin(i * 2.4), r = 2.05 + 0.18 * Math.sin(i * 3.1);
    return new THREE.Vector3(r * Math.cos(a), 0, r * Math.sin(a));
  });
  const positions = [], normals = [], indices = [];
  function strand(bend, steps, radius) {
    const tube = new THREE.TubeGeometry(bend, steps, radius, 5);
    const base = positions.length / 3;
    positions.push(...tube.attributes.position.array);
    normals.push(...tube.attributes.normal.array);
    for (const i of tube.index.array) indices.push(i + base);
    tube.dispose();
  }
  lightRays.forEach((p, i) => {
    strand(new THREE.LineCurve3(new THREE.Vector3(), p), 1, 0.039);
    const following = lightRays[(i + 1) % lightRays.length];
    for (const r of [0.26, 0.49, 0.73, 0.97]) {
      const a = p.clone().multiplyScalar(r), b = following.clone().multiplyScalar(r);
      const middle = a.clone().lerp(b, 0.5).multiplyScalar(0.76);
      strand(new THREE.QuadraticBezierCurve3(a, middle, b), 8, 0.033);
    }
  });
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    .setIndex(indices);
}

const webMeshGeometry = webGeometry();
const webColor = new THREE.MeshBasicMaterial({ color: 0xfffcf4 });
const strandGeometry = new THREE.CylinderGeometry(0.042, 0.075, 1, 6);

export const createWeb = () => new THREE.Mesh(webMeshGeometry, webColor);

export function createWebStrands(ctx) {
  const strands = new Map();
  const point = new THREE.Vector3(), tip = new THREE.Vector3(), direction = new THREE.Vector3();
  const top = new THREE.Vector3(0, 1, 0);

  function removeEffect(k) {
    if (strands.has(k)) ctx.group.remove(strands.get(k));
    strands.delete(k);
  }

  function updateWebStrands(k) {
    if (!k.stuck || k.finished) return removeEffect(k);
    if (!strands.has(k)) {
      const g = new THREE.Group();
      k.m.wheels.forEach(() => ctx.addMesh(g, strandGeometry, webColor));
      strands.set(k, g);
      ctx.group.add(g);
    }
    const sine = Math.sin(k.a), cos = Math.cos(k.a);
    strands.get(k).children.forEach((strand, i) => {
      const { x, y, z } = k.m.wheels[i].parent.position;
      const s = k.s + z * cos + x * sine, d = k.d + z * sine - x * cos;
      ctx.trackToWorld(s, d, y * 0.72 + k.h, point);
      ctx.trackToWorld(s - Math.max(0, k.v) * 0.09 - 0.25, d + Math.sign(x) * 0.32, 0.035, tip);
      direction.subVectors(point, tip);
      strand.position.copy(tip).lerp(point, 0.5);
      strand.scale.y = direction.length();
      strand.quaternion.setFromUnitVectors(top, direction.normalize());
    });
  }

  function reset() {
    for (const strand of strands.values()) ctx.group.remove(strand);
    strands.clear();
  }

  return { updateWebStrands, removeEffect, reset };
}
