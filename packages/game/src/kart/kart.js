import * as THREE from 'three';
import { box, materialForColor, cylinder, sphere, wheelRim, addMesh, seatedLimbs, bodyProportions, drawTattoo } from './parts.js';
import { buildDriver } from './driver.js';
import { dinoHand, bumperMouth } from './driver-dino.js';
import { raptorTail, bumperClaws, applyScaleTexture } from './driver-raptor.js';
import { kartWings, flapWings, handOnWheel } from './driver-ptero.js';
import { heroPortrait, flightDrawing, snowflakeDrawing, pawDrawing, sunDrawing, judoLettering, giTexture, swordDrawing, footprintDrawing, scratchTexture, stripeTexture, camouflageTexture, eggshellTexture, applyPrint, webDecal } from './paintwork.js';
import { addHeadlights } from './headlights.js';
import { sailOnBack } from './driver-spino.js';
import { loop, shihTzuTail } from './driver-shih-tzu.js';
import { decorateJudoKart } from './driver-judo-fighter.js';
import { decorateRockKart } from './kart-rock.js';
import { lightningDrawing, flamesOnDoor } from './paintwork-rock.js';
import { decorateRocketKart } from './kart-rocket.js';
import { hullTexture } from './paintwork-rocket.js';
import { lifePack } from './driver-astronaut.js';
import { freeArm } from './arm.js';
import { buildSleigh } from './sleigh.js';
import { createFlag, flagColor } from './flag.js';
import { cacheModel } from './merge.js';

const DECALS = { sword: swordDrawing, footprint: footprintDrawing, flight: flightDrawing, snowflake: snowflakeDrawing, paw: pawDrawing, sun: sunDrawing, lightning: lightningDrawing };

// Kart and driver face +Z.
export const copyKart = cacheModel((h) => {
  const g = new THREE.Group(), c = h.colors;
  const body = new THREE.Group();
  g.add(body);

  // Kart.
  if (!h.sleigh) addMesh(body, box(2.1, 0.5, 3.5), c.kart, 0, 0.62, 0);
  addMesh(body, box(1.5, 0.45, 1.1), c.kart, 0, 0.95, 1.25);
  if (!h.sleigh) addMesh(body, box(2.5, 0.46, 0.45), c.bumper ?? c.accentDetail, 0, 0.56, 1.95);
  addMesh(body, box(1.7, 1.1, 0.35), c.kart, 0, 1.3, -1.15);
  if (!h.sleigh && !h.astronaut) addMesh(body, box(2.6, 0.16, 0.7), c.bumper ?? c.accentDetail, 0, 1.95, -1.7);
  if (!h.sleigh && !h.astronaut) for (const x of [-0.8, 0.8]) addMesh(body, box(0.18, 0.8, 0.3), c.bumper ?? c.accentDetail, x, 1.5, -1.65);
  // Cockpit sides, dashboard, seat, and dark floor.
  for (const x of [-0.9, 0.9]) {
    addMesh(body, box(0.3, 0.52, 1.95), c.kart, x, 1.02, -0.18);
    addMesh(body, box(0.34, 0.1, 1.7), c.bumper ?? c.accentDetail, x, 1.3, -0.2);
  }
  addMesh(body, box(1.6, 0.34, 0.3), 0x2c3048, 0, 1.12, 0.78);
  addMesh(body, box(1.5, 0.08, 1.7), 0x2c3048, 0, 0.86, -0.15);
  addMesh(body, box(1.2, 1.0, 0.24), 0x3c4260, 0, 1.38, -0.95);
  if (!h.sleigh && !h.judoFighter && !h.rocker && !h.astronaut) for (const x of [-0.55, 0.55]) {
    addMesh(body, box(0.4, 0.4, 0.8), 0x37415c, x, 0.75, -1.95);
  }

  if (h.decal) {
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.06).scale(h.decalSize ?? 1, h.decalSize ?? 1, 1), new THREE.MeshLambertMaterial({ map: (DECALS[h.decal] ?? heroPortrait)(h), transparent: true }));
    photo.position.set(0, 1.19, 1.25); // Lies flat on the hood.
    photo.rotation.x = -Math.PI / 2;
    body.add(photo);
  }

  const applyDecal = (mat, l, a, x, y, z, rx, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l, a), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    body.add(m);
  };
  if (h.webs) {
    applyDecal(webDecal(1.46, 1.06, 0.5, 0.5, 0.5), 1.46, 1.06, 0, 1.185, 1.25, -Math.PI / 2, 0); // Hood, around the portrait.
    applyDecal(webDecal(1.64, 1.04, 0.5, 0.52), 1.64, 1.04, 0, 1.32, -1.335, 0, Math.PI);         // Behind the seat.
    for (const l of [-1, 1]) applyDecal(webDecal(1.3, 0.84, 0.5 - l * 0.12, 0.45), 1.3, 0.84, l * 1.06, 0.82, 0.05, 0, (l * Math.PI) / 2); // Doors.
  }

  if (h.scratchColors) {
    const scratchDecal = scratchTexture(h.scratchColors), longScratchDecal = scratchTexture(h.scratchColors, 1.7);
    applyDecal(scratchDecal, 1.25, 1.02, 0, 1.19, 1.25, -Math.PI / 2, 0);      // Hood.
    applyDecal(scratchDecal, 1.3, 1, 0, 1.32, -1.335, 0, Math.PI);             // Behind the seat.
    for (const l of [-1, 1]) {
      applyDecal(longScratchDecal, 1.3, 0.84, l * 1.065, 0.82, 0.12, 0, (l * Math.PI) / 2);
      applyDecal(scratchDecal, 0.5, 0.62, l * 1.068, 0.8, -0.62, 0, (l * Math.PI) / 2);
    }
  }

  if (h.judoFighter) {
    const letters = new THREE.MeshLambertMaterial({ map: judoLettering(), transparent: true });
    for (const l of [-1, 1]) applyDecal(letters, 1.04, 0.52, l * 1.062, 0.985, 0.05, 0, (l * Math.PI) / 2); // On the doors.
  }

  if (h.rocker) for (const l of [-1, 1]) applyDecal(flamesOnDoor(l), 1.5, 0.56, l * 1.066, 0.95, 0.05, 0, (l * Math.PI) / 2);

  if (h.sleigh) buildSleigh(body, h);
  if (h.judoFighter) decorateJudoKart(body, h);
  if (h.rocker) decorateRockKart(body, h);
  if (h.astronaut) decorateRocketKart(body, h);
  if (h.shihtzu) loop(body, h, 0, 0.62, 2.2, 1.15);
  if (h.dino) bumperMouth(body);
  if (h.raptor || h.spino) bumperClaws(body, h);

  const paintwork = h.camouflaged ? camouflageTexture(h.camouflaged) : h.egg ? eggshellTexture(h.egg) : h.striped ? stripeTexture(h.striped) : h.kimono ? giTexture(h.kimono) : h.hull ? hullTexture(h.hull) : null;
  if (paintwork) {
    body.children.forEach((m) => { if (m.material === materialForColor(c.kart)) applyPrint(m, paintwork); });
  }

  addHeadlights(g, body, c.headlight);

  const wheels = [], forward = [];
  for (const [x, z, r] of [[-1.25, 1.15, 0.5], [1.25, 1.15, 0.5], [-1.3, -1.15, 0.6], [1.3, -1.15, 0.6]]) {
    const axis = new THREE.Group();
    axis.position.set(x, r, z);
    const wheel = new THREE.Group();
    axis.add(wheel);
    g.add(axis);
    wheels.push(wheel);
    if (z > 0) forward.push(axis);
    if (h.sleigh) continue; // The sleigh flies, but keeps wheel attachment points for webs to stick to.
    addMesh(wheel, cylinder, 0x2a2d3e, 0, 0, 0).scale.set(0.6, r, r);
    // Treads make rotation visible from behind. Each bar crosses the wheel to form two treads.
    for (let i = 0; i < 3; i++) addMesh(wheel, box(0.5, r * 2 + 0.07, 0.15), 0x646b85, 0, 0, 0).rotation.x = ((i + 0.5) * Math.PI) / 3;
    // Hubcap with one color for the rim and another for the spokes and hub.
    const hub = c.hub ?? 0x2a2d3e;
    addMesh(wheel, cylinder, c.wheel, 0, 0, 0).scale.set(0.64, r * 0.66, r * 0.66);
    for (let i = 0; i < 3; i++) addMesh(wheel, box(0.67, r * 1.16, 0.11), hub, 0, 0, 0).rotation.x = (i * Math.PI) / 3;
    addMesh(wheel, cylinder, hub, 0, 0, 0).scale.set(0.7, r * 0.24, r * 0.24);
  }

  // Driver.
  const p = new THREE.Group();
  p.position.set(0, 0.78, -0.35);
  body.add(p);
  const head = new THREE.Group();
  head.position.y = 1.7 + bodyProportions(h).high;
  head.scale.setScalar(bodyProportions(h).head);
  p.add(head);
  buildDriver(p, head, h);
  const rightArm = seatedLimbs(p, h), rightHand = new THREE.Group();
  // This arm replaces the one on the wheel during celebrations.
  const celebrationArm = freeArm(p, h, -1);
  celebrationArm.visible = false;
  const wings = h.ptero ? kartWings(p, h) : [];
  if (h.astronaut) lifePack(p, h);
  // The tail comes out behind the seat, passes under the spoiler, and curls up.
  if (h.shihtzu) shihTzuTail(p, h, [[0, 0.8, -0.85], [0.02, 1.3, -1.2], [0.1, 1.75, -1.35], [0.26, 2.02, -1.12]]);
  if (h.spino) sailOnBack(p, h);
  if (h.raptor || h.spino) raptorTail(p, h, [[0, 0.55, -0.6], [-0.04, 0.6, -1.3], [-0.28, 0.72, -1.95], [-0.72, 1.05, -2.25], [-0.98, 1.55, -2.2], [-0.88, 2.05, -2.15], [-0.58, 2.35, -2.3]]);

  // Steering wheel with hands attached.
  const support = new THREE.Group();
  support.position.set(0, 1.44, 0.6);
  support.rotation.x = 0.4;
  body.add(support);
  const steeringWheel = new THREE.Group();
  support.add(steeringWheel);
  addMesh(steeringWheel, wheelRim, 0x23263a, 0, 0, 0).scale.setScalar(0.43);
  addMesh(steeringWheel, box(0.78, 0.13, 0.08), 0x3c4260, 0, 0, 0);
  addMesh(steeringWheel, box(0.13, 0.42, 0.08), 0x3c4260, 0, -0.19, 0);
  addMesh(steeringWheel, sphere, c.hub ?? c.wheel, 0, 0, -0.03).scale.set(0.14, 0.14, 0.08);
  steeringWheel.add(rightHand);
  for (const x of [-0.44, 0.44]) {
    const parent = x < 0 ? rightHand : steeringWheel;
    if (h.ptero || h.spino) handOnWheel(parent, h, Math.sign(x), 0.43);
    else if (h.dino || h.raptor) dinoHand(parent, h, x, 0, 0);
    else if (h.round) {
      const hand = drawTattoo(addMesh(parent, sphere, c.accentDetail, x, 0, 0), h);
      hand.scale.set(0.2, 0.22, 0.2);
      if (h.tattoo) hand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sign(x) * 0.35, -0.1, -0.93).normalize()); // Flames rise from the cuff.
    }
    else addMesh(parent, box(0.34, 0.38, 0.34), c.accentDetail, x, 0, 0);
  }
  const column = addMesh(support, cylinder, 0x3c4260, 0, -0.02, 0.24);
  column.scale.set(0.5, 0.07, 0.07);
  column.rotation.y = Math.PI / 2;
  if (h.raptor || h.spino) applyScaleTexture(body, h);
  return { group: g, steeringWheel, body, head, wheels, forward, wings, driver: p, rightArm, rightHand, celebrationArm };
});

export function createKart(h) {
  const m = copyKart(h), fabric = createFlag(h.sleigh ? m.body : m.group, flagColor(h), h.sleigh ? [0.9, 0.95, -1.78] : undefined);
  let time = 0;
  // Animate the flag and any wings. The sleigh gently bobs up and down.
  const flag = (dt, speed, bend, breeze) => {
    time += dt;
    if (h.sleigh) m.body.position.y = 0.16 + Math.sin(time * 2.6) * 0.06;
    fabric(dt, speed, bend, breeze);
    if (m.wings.length) flapWings(m.wings, time);
  };
  return { ...m, flag };
}
