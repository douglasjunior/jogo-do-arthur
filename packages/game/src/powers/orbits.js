import { hasOrbit, MULTI_USE } from './types.js';
import { clearHeldPower, immune, knockDown, HOP, BIG_JUMP } from './transformations.js';

const REACH_S = 4.4, REACH_D = 3.8, REACH_H = 2.7;

export function createOrbits(ctx) {
  function spend(k, withPower, who = -1) {
    const position = { n: ctx.nextNumber(), owner: k.id, s: k.s, d: k.d };
    if (--k.uses === 0) clearHeldPower(k);
    ctx.notify(withPower === 'missile'
      ? { kind: 'burst', withPower, ...position, who, h: 1 }
      : { kind: 'burst', withPower, ...position, collided: true, h: 1.5 });
  }

  function hitKarts(active, vulnerable, time) {
    if (!active.some(hasOrbit)) return;
    const hits = [], victims = new Set();
    // Reserve contacts before any hit can remove the other kart's orbit.
    const ordered = [...active].sort((a, b) => a.id - b.id);
    for (const k of ordered) {
      if (!hasOrbit(k)) continue;
      let remaining = k.uses;
      for (const target of ordered) {
        if (target === k || victims.has(target) || immune(target) || target.tumble || !vulnerable(target) ||
          !ctx.overlaps(k, target, REACH_S, REACH_D, REACH_H)) continue;
        victims.add(target);
        hits.push({ k, target, withPower: MULTI_USE[k.power] });
        if (--remaining === 0) break;
      }
    }
    for (const { k, target, withPower } of hits) spend(k, withPower, target.id);
    for (const { k, target, withPower } of hits) {
      if (ctx.block(target)) continue;
      knockDown(target, time, withPower === 'missile' ? BIG_JUMP : HOP, ctx);
      ctx.hit(k.id, target);
    }
  }

  function intercept(item, active) {
    const k = active.find((r) => r.id !== item.owner && hasOrbit(r) && ctx.overlaps(item, r, REACH_S, REACH_D, REACH_H));
    if (!k) return false;
    spend(k, MULTI_USE[k.power]);
    return true;
  }

  return { hitKarts, intercept };
}
