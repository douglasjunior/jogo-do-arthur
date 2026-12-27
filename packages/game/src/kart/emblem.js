// The astronaut's crest: a blue shield with a yellow star and a small ringed planet.
// It is made of shallow layers so it stays sharp and joins the other smooth parts in one draw call.
import * as THREE from 'three';
import { addMesh } from './parts.js';

const layer = (shape) => new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 6 });

// The shield is one unit wide with rounded shoulders and a soft point at the bottom.
const shield = new THREE.Shape();
shield.moveTo(-0.34, 0.54);
shield.lineTo(0.34, 0.54);
shield.quadraticCurveTo(0.5, 0.54, 0.5, 0.38);
shield.bezierCurveTo(0.5, -0.1, 0.34, -0.36, 0.09, -0.54);
shield.quadraticCurveTo(0, -0.6, -0.09, -0.54);
shield.bezierCurveTo(-0.34, -0.36, -0.5, -0.1, -0.5, 0.38);
shield.quadraticCurveTo(-0.5, 0.54, -0.34, 0.54);
const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 0.13 : 0.3, a = Math.PI / 2 + (i * Math.PI) / 5;
  return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
}));
const disc = new THREE.Shape().absarc(0, 0, 0.13, 0, Math.PI * 2);
const shieldGeometry = layer(shield), starGeometry = layer(star), planetGeometry = layer(disc);
// Only the near half of the ring passes in front of the planet.
const farRing = new THREE.TorusGeometry(0.2, 0.022, 6, 14, Math.PI);
const nearRing = farRing.clone().rotateZ(Math.PI);

// The crest faces +Z and is `size` wide.
export function emblem(parent, size, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(size);
  parent.add(g);
  addMesh(g, shieldGeometry, 0xffffff, 0, 0, -0.03).scale.set(1.14, 1.12, 1);
  addMesh(g, shieldGeometry, 0x1f55d6, 0, 0, 0.01);
  addMesh(g, starGeometry, 0xffd23f, -0.08, 0.1, 0.05);
  const planet = new THREE.Group();
  planet.position.set(0.17, -0.22, 0.08);
  planet.rotation.z = 0.4;
  g.add(planet);
  addMesh(planet, planetGeometry, 0xffffff, 0, 0, -0.02);
  for (const [half, depth] of [[farRing, -0.01], [nearRing, 0.04]]) addMesh(planet, half, 0xffffff, 0, 0, depth).scale.y = 0.36;
  return g;
}
