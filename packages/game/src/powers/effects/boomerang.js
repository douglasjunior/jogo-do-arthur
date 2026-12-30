import * as pc from 'playcanvas';
import { createItem } from '../../draw/models.js';
import { resize, turn } from '../../draw/turns.js';

export function createBoomerang(boomerangColor, parent) {
  const mesh = new pc.Entity('boomerang'), tilt = new pc.Entity('tilt');
  parent.addChild(mesh);
  mesh.addChild(tilt);
  // Tilt it backward so the spinning V is visible from the kart.
  turn(tilt, -0.75);
  resize(tilt, 1.2);
  return { mesh, spins: createItem('boomerang', { ink: boomerangColor, parent: tilt }) };
}

export const spinBoomerang = ({ spins }, time) => turn(spins, 0, -time * 17);

export function moveBoomerang(ctx, effect, b, time) {
  ctx.place(effect.mesh, b, 1.5);
  spinBoomerang(effect, time);
}
