import { BOX_ROWS } from './box-layout.js';
import { DEFAULT_KARTS } from '../race/grid.js';
import * as P from '../world/track.js';
import { knockDown, HOP } from './transformations.js';

export function createBoxSystem(ctx) {
  const boxes = [], traps = [];

  function prepareReset(size) {
    const add = (s, side) => boxes.push({ s, d: side * P.ROAD_HALF_WIDTH * 0.31, hiddenUntil: 0 });
    for (const fraction of BOX_ROWS) {
      const s = fraction * P.LENGTH;
      for (let i = 0; i < DEFAULT_KARTS; i++) add(s, i - (DEFAULT_KARTS - 1) / 2);
      if (size > DEFAULT_KARTS) {
        for (const side of [-2, -1, 1, 2]) add(s - 9, side);
      }
    }
  }

  function pick(k, c, time) {
    c.hiddenUntil = time + 5;
    ctx.notify({ kind: 'picked', who: k.id, s: c.s, d: c.d, h: 0 });
    if (!k.power && !k.drawUntil) k.drawUntil = time + 0.8;
  }

  function dropTrap(k, exit) {
    const c = { n: ctx.nextNumber(), owner: k.id, ...exit, dodges: {} };
    if (traps.length === 8) traps.shift();
    traps.push(c);
    return c;
  }

  function flipKart(k, c, time) {
    knockDown(k, time, HOP, ctx);
    ctx.notify({ kind: 'hit', who: k.id, owner: c.owner, withPower: 'trap', s: c.s, d: c.d, h: c.h });
  }

  function reset() {
    boxes.length = traps.length = 0;
  }

  return { boxes, traps, prepareReset, pick, dropTrap, flipKart, reset };
}
