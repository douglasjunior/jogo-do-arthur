import * as pc from 'playcanvas';
import * as THREE from 'three';
import { rod, show, toy } from '../../draw/materials.js';
import { createItem } from '../../draw/models.js';
import { moveTo } from '../../draw/turns.js';

const UP = new pc.Vec3(0, 1, 0);

export const createWeb = () => createItem('web');
export const createStrand = () => show(rod(0.055, 1), toy(0xfffaf0));

export function createWebStrands(ctx) {
  const strands = new Map();
  const point = new THREE.Vector3(), tip = new THREE.Vector3(), way = new pc.Vec3(), rotation = new pc.Quat();

  function removeEffect(k) {
    strands.get(k)?.forEach((strand) => strand.destroy());
    strands.delete(k);
  }

  function updateWebStrands(k) {
    if (!k.stuck || k.finished) return removeEffect(k);
    if (!strands.has(k)) strands.set(k, k.m.wheels.map(createStrand));
    const sine = Math.sin(k.a), cos = Math.cos(k.a);
    strands.get(k).forEach((strand, i) => {
      const { x, y, z } = k.m.wheels[i];
      const s = k.s + z * cos + x * sine, d = k.d + z * sine - x * cos;
      ctx.trackToWorld(s, d, y * 0.72 + k.h, point);
      ctx.trackToWorld(s - Math.max(0, k.v) * 0.09 - 0.25, d + Math.sign(x) * 0.32, 0.035, tip);
      const length = point.distanceTo(tip);
      way.set((point.x - tip.x) / length, (point.y - tip.y) / length, (point.z - tip.z) / length);
      moveTo(strand, tip.lerp(point, 0.5));
      strand.setLocalScale(1, length, 1);
      strand.setRotation(rotation.setFromDirections(UP, way));
    });
  }

  function reset() {
    for (const k of strands.keys()) removeEffect(k);
  }

  return { updateWebStrands, removeEffect, reset };
}
