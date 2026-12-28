import { createItem } from '../../draw/models.js';
import { createFlame } from './flame.js';

export function createMissile(missileColor, parent) {
  const mesh = createItem('missile', { ink: missileColor, parent }), flame = createFlame(mesh, 0.24, -0.84);
  flame(1);
  return { mesh, flame };
}

export function moveMissile(ctx, effect, m, time) {
  ctx.place(effect.mesh, m, 1, m.heading < 0 ? Math.PI : 0);
  effect.flame(1 + Math.sin(time * 47) * 0.27);
}
