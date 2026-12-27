// The shoulder pivots for podium poses and race celebrations. Each character keeps their own hand model.
import * as THREE from 'three';
import { box, sphere, addMesh, limb, bodyProportions, furCuff, drawTattoo, jointRing } from './parts.js';
import { dinoHand } from './driver-dino.js';
import { wingOnArm } from './driver-ptero.js';

export const RAISED = 2.6; // Arm rotation at the top of the swing.

// x is 1 or -1 for the side.
export function freeArm(p, h, x) {
  const c = h.colors, { high, wide, thick } = bodyProportions(h), shoulder = new THREE.Group(), arm = new THREE.Group();
  shoulder.position.set(x * (0.6 + wide), 0.92 + high * 0.7, 0);
  p.add(shoulder);
  arm.scale.setScalar(thick);
  shoulder.add(arm);
  limb(arm, h, c.clothing, [0, 0, 0], [0, -0.36, 0], 0.17);
  drawTattoo(limb(arm, h, h.shortSleeves ? c.skin : c.clothing, [0, -0.36, 0], [0, -0.7, 0], 0.15), h);
  if (c.fur) furCuff(arm, c.fur, 0, -0.64, 0);
  if (c.joint) for (const [y, radius] of [[-0.36, 0.17], [-0.66, 0.16]]) jointRing(arm, c.joint, [0, 0, 0], [0, y, 0], 1, radius);
  if (h.ptero) wingOnArm(arm, h, x);
  if (h.dino || h.raptor || h.ptero || h.spino) dinoHand(arm, h, 0, -0.84, 0);
  else if (h.round) drawTattoo(addMesh(arm, sphere, c.accentDetail, 0, -0.84, 0), h).scale.setScalar(0.2);
  else addMesh(arm, box(0.34, 0.34, 0.34), c.accentDetail, 0, -0.84, 0);
  return shoulder;
}
