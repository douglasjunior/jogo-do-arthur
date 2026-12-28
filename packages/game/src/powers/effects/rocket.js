import * as pc from 'playcanvas';
import * as THREE from 'three';
import { app } from '../../draw/screen.js';
import { createItem } from '../../draw/models.js';
import { turn } from '../../draw/turns.js';
import { createHead } from '../../kart/kart.js';
import { ROCKET_WIDTH, ROCKET_SIZE } from '../rocket.js';
import { createFlame } from './flame.js';

const TRANSFORMS = 0.55; // Seconds spent spinning and growing into a rocket.
const BURST_COLORS = [0xfffaf0, 0xffd23f, 0xff6a2b, 0x4cc3ff];

// The open cockpit carries the driver's head during flight.
export function createRocket(hero) {
  const mesh = new pc.Entity('rocket');
  app.root.addChild(mesh);
  const body = createItem('rocket', { ink: hero.colors.kart, accent: hero.colors.bumper ?? hero.colors.accentDetail, parent: mesh });
  createHead(hero, { parent: body }).setLocalPosition(0, 1.05, 0.1);
  return { mesh, body, flame: createFlame(body, 0.55, -2.2) };
}

export function createRockets(ctx) {
  const flying = new Map(), trails = new Map(), point = new THREE.Vector3();

  function burst(e) {
    ctx.trackToWorld(e.s, e.d, e.h, point);
    for (const sparkColor of BURST_COLORS) ctx.release(point, sparkColor, 9, 20);
  }
  function removeEffect(k) {
    flying.get(k)?.mesh.destroy();
    flying.delete(k);
  }
  function update(k, time, finished, emitTrail) {
    if (!(k.rocket > 0)) {
      removeEffect(k);
      trails.delete(k);
      if (finished && emitTrail) {
        burst(finished);
        ctx.hear('unsquash', k);
      }
      return;
    }
    if (!flying.has(k)) flying.set(k, createRocket(k.hero));
    const f = flying.get(k);
    const t = Math.min(1, (time - (k.rocketStartedAt ?? time)) / TRANSFORMS), lap = 1 - t;
    ctx.place(f.mesh, k, 3 + Math.sin(time * 9) * 0.08);
    // Overshoot the final size slightly as the spin comes to a stop.
    const grows = 0.25 + 0.75 * (1 - lap ** 3) + 0.35 * Math.sin(Math.PI * t) * t;
    f.mesh.setLocalScale(ROCKET_WIDTH * grows, ROCKET_WIDTH * grows, ROCKET_SIZE * grows);
    turn(f.body, 0, lap ** 2 * Math.PI * 4, t < 1 ? 0 : Math.sin(time * 5) * 0.07);
    f.flame(1.7 + Math.sin(time * 50) * 0.35);
    if (emitTrail && (trails.get(k) ?? 0) <= time) {
      trails.set(k, time + 0.04);
      ctx.trackToWorld(k.s - 5.8, k.d, 2.8, point);
      ctx.release(point, Math.random() < 0.5 ? 0xffd23f : 0xff6a2b, 2, 6, 0.5);
    }
  }

  function reset(raceOver) {
    if (raceOver) trails.clear();
    for (const k of flying.keys()) removeEffect(k);
  }
  return { burst, update, removeEffect, reset };
}
