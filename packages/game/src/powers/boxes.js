import * as P from '../world/track.js';
import { knockDown, HOP } from './transformations.js';

export function createBoxSystem(ctx) {
  const boxes = [], traps = [];

  // Four rows of six appear at the same lap positions on every track.
  function prepareReset() {
    for (const fraction of [0.115, 0.34, 0.58, 0.765])
      for (const side of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5])
        boxes.push({ s: fraction * P.LENGTH, d: side * P.ROAD_HALF_WIDTH * 0.31, hiddenUntil: 0 });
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
