import * as THREE from 'three';
import { surface } from '../../look/look.js';

// A flat V with round white tips.
function arm(fromOffset, until) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.05);
  shape.quadraticCurveTo(0.32, 0.95, 0.5, 0.6);
  shape.lineTo(1.62, -1.05);
  shape.quadraticCurveTo(1.72, -1.5, 1.28, -1.42);
  shape.lineTo(0, 0.22);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 2 });
  return geo.translate(0, 0.2, -0.1).scale(fromOffset, 1, until).rotateX(-Math.PI / 2);
}
const right = arm(1, 1), left = arm(-1, 1);
const tip = new THREE.SphereGeometry(0.33, 14, 10).scale(1, 0.62, 1);
const white = surface({ color: 0xfffcf1, emissive: 0x555046 });
const inks = new Map();
function ink(boomerangColor) {
  if (!inks.has(boomerangColor)) inks.set(boomerangColor, surface({ color: boomerangColor, emissive: boomerangColor, emissiveIntensity: 0.3, side: THREE.DoubleSide }));
  return inks.get(boomerangColor);
}

export function createBoomerang(ctx, boomerangColor) {
  const mesh = new THREE.Group(), tilt = new THREE.Group(), spins = new THREE.Group();
  // Tilt it backward so the spinning V is visible from the kart.
  tilt.rotation.x = -0.75;
  tilt.scale.setScalar(1.2);
  mesh.add(tilt.add(spins));
  ctx.addMesh(spins, right, ink(boomerangColor));
  ctx.addMesh(spins, left, ink(boomerangColor));
  for (const x of [-1.42, 1.42]) ctx.addMesh(spins, tip, white, x, 0, 1.02);
  return { mesh, spins };
}

export function moveBoomerang(ctx, effect, b, time) {
  ctx.place(effect.mesh, b, 1.5);
  effect.spins.rotation.y = -time * 17;
}
