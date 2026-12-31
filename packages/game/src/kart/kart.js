// Puts a kart together from the parts that Blender models separately (art/hero.py and art/lighten.py), so that they can move.
import * as pc from 'playcanvas';
import * as THREE from 'three';
import { app } from '../draw/screen.js';
import { hue, show } from '../draw/materials.js';
import { loadModel } from '../draw/models.js';
import { turn } from '../draw/turns.js';
import { loadVoice } from '../sound/voices.js';
import { createFlag, flagColor } from './flag.js';
import { addHeadlights } from './headlights.js';

const WHEELS = [[-1.25, 1.15, 0.5], [1.25, 1.15, 0.5], [-1.3, -1.15, 0.6], [1.3, -1.15, 0.6]]; // Side, front and radius.
const WHEEL_RADIUS = 0.6; // Of the model.
const SHOULDER = [-0.47, 1.68, -0.28], RAISED = 2.6; // The arm that celebrates, and its rotation at the top of the swing.

const coming = new Map(), here = new Map(); // The parts of each hero, on the way and already here.
async function bring(hero) {
  loadVoice(hero);
  here.set(hero, await loadModel(`${hero.id}.glb`));
}
// Each hero is downloaded once, the first time that someone asks for it.
export function loadHero(hero) {
  if (!coming.has(hero)) coming.set(hero, bring(hero));
  return coming.get(hero);
}
export const heroIsHere = (hero) => here.has(hero);

// `layers` limits the kart to some of the views. `beams` says whether its headlights reach the ground.
export function createKart(hero, { layers, beams = true } = {}) {
  const group = new pc.Entity(hero.id), body = new pc.Entity('body'), driver = new pc.Entity('driver');
  const parts = here.get(hero), look = parts.kart.material.clone(), own = look.emissiveMap; // Each kart has its own copy, because a comet makes it glow.
  app.root.addChild(group);
  group.addChild(body);
  body.addChild(driver);
  const part = (name, parent) => { const e = show(parts[name].mesh, look, { parent }); e.setLocalPosition(parts[name].place); return e; };
  const kart = part('kart', body), torso = part('body', driver), head = part('head', driver), arm = part('arm', driver), raised = part('raised', driver), steeringWheel = part('steering', body);
  raised.setLocalPosition(...SHOULDER);
  raised.enabled = false;
  const [leftWing, rightWing] = ['leftWing', 'rightWing'].map((name) => parts[name] && part(name, driver)); // Only some heroes fly.

  const wheels = WHEELS.map(([x, z, r]) => {
    const hub = new pc.Entity('hub');
    hub.setLocalPosition(x, r, z);
    group.addChild(hub);
    // The sleigh and the ship have no wheels, but the webs still hold them by the same places.
    const wheel = parts.wheel && show(parts.wheel.mesh, parts.wheel.material, { parent: hub });
    wheel?.setLocalScale(1, r / WHEEL_RADIUS, r / WHEEL_RADIUS);
    return { wheel, hub, x, y: r, z, front: z > 0, turned: 0 };
  });
  let headTurn = 0, headTilt = 0, flying = 0, cheer = 0;
  const { tip, wave } = createFlag(body, flagColor(hero));
  addHeadlights(group, body, hero, beams);
  const solid = (e) => { const { center, halfExtents: half } = e.render.meshInstances[0].mesh.aabb; return { e, center, half }; };
  if (layers) for (const r of group.findComponents('render')) r.layers = layers;

  const made = {
    group, body, position: new THREE.Vector3(),
    wheels: wheels.map(({ x, y, z, front }) => ({ x, y, z, front })),
    // What must stay above the ground in a tumble: each part with its box, and the tip of the flag pole.
    solids: [...[kart, torso, head, ...wheels.flatMap(({ wheel }) => wheel ?? [])], tip].map(solid),
    // What moves in the wind: the flag, and the wings, which flap gently.
    flag(dt, ...wind) {
      wave(dt, ...wind);
      flying += dt;
      const flap = Math.sin(flying * 5) * 0.06;
      if (leftWing) turn(leftWing, 0, 0, flap + cheer);
      if (rightWing) turn(rightWing, 0, 0, -flap);
    },
    // `turns` gives how much each wheel rolled since the last picture, in radians.
    roll(turns) {
      wheels.forEach((w) => { w.turned += turns(w); if (w.wheel) turn(w.wheel, Math.sign(w.x) * w.turned); });
    },
    steer(steering) {
      headTurn = -steering * 0.4;
      turn(head, 0, headTurn, headTilt);
      turn(steeringWheel, 0, 0, steering * 0.55);
      // The left wheels are the right ones turned around.
      for (const { hub, x, front } of wheels) turn(hub, 0, (x < 0 ? Math.PI : 0) - (front ? steering * 0.45 : 0));
    },
    // The driver raises the right hand and bounces in the seat. `rise` goes from 0 to 1.
    celebrate(rise, time) {
      raised.enabled = rise > 0;
      arm.enabled = !raised.enabled;
      if (rightWing) rightWing.enabled = arm.enabled; // The raised arm has a wing of its own.
      cheer = rise * Math.sin(time * 17) * 0.3;
      turn(raised, -1.2 * (1 - rise), 0, -rise * (RAISED - 0.25 + Math.sin(time * 17) * 0.35));
      raised.setLocalScale(1 + rise * 0.4, 1 + rise * 0.4, 1 + rise * 0.4); // Large enough to show beside the head when seen from behind.
      headTilt = rise * Math.sin(time * 10) * 0.17;
      turn(head, 0, headTurn, headTilt);
      driver.setLocalPosition(0, rise * Math.abs(Math.sin(time * 8.5)) * 0.3, 0);
    },
    // The colors of the rainbow, from 0 to 1, or null to stop.
    glow(color) {
      look.emissiveMap = color === null ? own : null;
      look.emissive = color === null ? pc.Color.WHITE : hue(color, 0.48);
      look.emissiveIntensity = color === null ? 1 : 0.5;
      look.update();
    },
    remove() { group.destroy(); look.destroy(); },
  };
  made.steer(0);
  return made;
}
// The head alone, for the cockpit of the rocket and for the portraits.
export const headBox = (hero) => here.get(hero).head.mesh.aabb;
export const createHead = (hero, options) => show(here.get(hero).head.mesh, here.get(hero).head.material, options);
