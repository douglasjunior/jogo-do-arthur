import * as THREE from 'three';
import { cacheModel } from './merge.js';
import { box, sphere, addMesh, limb, bodyProportions } from './parts.js';
import { buildDriver } from './driver.js';
import { sailOnBack } from './driver-spino.js';
import { shihTzuTail } from './driver-shih-tzu.js';
import { freeArm } from './arm.js';
import { raptorTail, raptorFoot, applyScaleTexture } from './driver-raptor.js';
import { pteroFoot } from './driver-ptero.js';
import { lifePack } from './driver-astronaut.js';

// The driver stands outside the kart with feet at y = 0 and arms pivoting at the shoulders.
export const createStandingDriver = cacheModel((h) => {
  const group = new THREE.Group(), p = new THREE.Group(), head = new THREE.Group(), c = h.colors;
  p.position.y = 0.95;
  const { high, wide, thick, head: size } = bodyProportions(h), leg = 0.28 + wide * 0.4;
  head.position.y = 1.7 + high;
  head.scale.setScalar(size);
  p.add(head);
  group.add(p);
  buildDriver(p, head, h);
  if (h.astronaut) lifePack(p, h);
  if (h.spino) {
    sailOnBack(p, h, 0.1);
    // The sail is edge-on from the front, so the driver turns slightly sideways while still looking ahead.
    p.rotation.y = -0.6;
    head.rotation.y = 0.35;
  }
  if (h.raptor || h.spino) raptorTail(p, h, [[0, 0.4, -0.25], [-0.1, 0.25, -0.8], [-0.45, 0.25, -1.15], [-0.95, 0.45, -1.15], [-1.3, 0.85, -1], [-1.3, 1.35, -0.95], [-1.05, 1.65, -1]]);
  if (h.shihtzu) shihTzuTail(p, h, [[0, 0.25, -0.4], [0.05, 0.7, -0.85], [0.15, 1.2, -0.95], [0.35, 1.45, -0.7]]);
  const pants = c.pants ?? (h.antennas ? c.accentDetail : c.clothing);
  const arms = [-1, 1].map((x) => {
    limb(p, h, pants, [x * (leg - 0.02), 0.2, 0], [x * leg, -0.6, 0], 0.21 * thick);
    if (c.boot) limb(p, h, c.boot, [x * leg, -0.42, 0], [x * leg, -0.68, 0], 0.23 * thick);
    if (h.raptor) raptorFoot(p, h, x * 0.28, -0.79, 0.1);
    else if (h.ptero || h.spino) pteroFoot(p, h, x * leg, -0.82, 0.1, thick);
    else if (h.round) addMesh(p, sphere, c.boot ?? c.accentDetail, x * leg, -0.77, 0.1).scale.set(0.24, 0.18, 0.34);
    else addMesh(p, box(0.44, 0.3, 0.62), 0x2c3048, x * 0.28, -0.8, 0.08);
    return freeArm(p, h, x);
  });
  if (h.raptor || h.spino) applyScaleTexture(group, h);
  return { group, head, arms };
});
