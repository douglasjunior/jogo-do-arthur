import * as THREE from 'three';
import { sounds } from '../../sound/sound.js';

const BOX_SIZE = 1.25; // Traps match the box size to blend in.
const BOX_COLORS = [0xb881ff, 0xffd95c, 0x7af8de, 0xff87be];

// The parts share geometry and materials across races.
const cube = new THREE.BoxGeometry(1.8, 1.8, 1.8), edges = new THREE.EdgesGeometry(cube);
const purple = new THREE.MeshLambertMaterial({ color: 0x8d45f2, emissive: 0x4a1a9c, emissiveIntensity: 0.55 });
const glow = new THREE.LineBasicMaterial({ color: 0xf0d3ff });
const star = Array.from({ length: 10 }, (_, i) => {
  const a = i * Math.PI / 5, r = i % 2 ? 0.33 : 0.72;
  return new THREE.Vector2(-Math.sin(a) * r, Math.cos(a) * r);
});
const starGeometry = new THREE.ExtrudeGeometry(new THREE.Shape(star), { depth: 0.14, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 1 });
// A raised star on each side of the box, merged into one piece.
const boxStars = (portrait) => {
  const sides = [0, 1, 2, 3].map((n) => starGeometry.clone().rotateZ(portrait ? 0 : Math.PI).translate(0, 0, 0.86).rotateY(n * Math.PI / 2));
  const geo = new THREE.BufferGeometry();
  for (const name of ['position', 'normal'])
    geo.setAttribute(name, new THREE.Float32BufferAttribute(sides.flatMap((l) => [...l.attributes[name].array]), 3));
  return geo;
};
const uprightStars = boxStars(true), invertedStars = boxStars(false);
const yellow = new THREE.MeshLambertMaterial({ color: 0xffde51, emissive: 0xc46d16, emissiveIntensity: 0.4 });
const sphere = new THREE.SphereGeometry(1, 16, 10);
const darkFace = new THREE.MeshBasicMaterial({ color: 0x502b48 });
const smileCurve = new THREE.QuadraticBezierCurve3(
  new THREE.Vector3(-0.13, -0.055, 0), new THREE.Vector3(0.015, -0.22, 0), new THREE.Vector3(0.14, -0.055, 0));
const smileGeometry = new THREE.TubeGeometry(smileCurve, 12, 0.024, 6);

export function createBoxes(ctx) {
  const point = new THREE.Vector3();
  function createBox(fake) {
    const mesh = new THREE.Group();
    mesh.scale.setScalar(BOX_SIZE);
    ctx.addMesh(mesh, cube, purple);
    mesh.add(new THREE.LineSegments(edges, glow));
    ctx.addMesh(mesh, fake ? invertedStars : uprightStars, yellow);
    // Up close, an upside-down star and a mischievous face give the trap away.
    for (let n = 0; fake && n < 4; n++) {
      const face = new THREE.Group();
      face.rotation.y = n * Math.PI / 2;
      mesh.add(face);
      for (const signal of [-1, 1]) {
        const eye = ctx.addMesh(face, sphere, darkFace, signal * 0.12, 0.08, 1.05);
        eye.scale.set(0.035, 0.075, 0.025);
        eye.rotation.z = signal * 0.67;
      }
      ctx.addMesh(face, smileGeometry, darkFace, 0, 0, 1.055).scale.setScalar(1.25);
    }
    return mesh;
  }

  const readyItems = Array.from({ length: 24 }, () => createBox(false));

  function boxPosition(c, time, destination) {
    ctx.trackToWorld(c.s, c.d, 2 + (c.h ?? 0) + Math.sin(time * 3 + c.d) * 0.28, destination);
    return destination;
  }

  function animate(c, mesh, time) {
    boxPosition(c, time, mesh.position);
    mesh.rotation.set(0.2, time * 1.6 + c.d, 0.2);
  }

  function sparks(p) {
    for (const boxTint of BOX_COLORS) ctx.release(p, boxTint, 5, 14);
  }

  function pick(k, e, time) {
    sparks(boxPosition(e, time, point));
    if (k.local) sounds.box();
  }

  return { readyItems, createBox, animate, sparks, pick };
}
