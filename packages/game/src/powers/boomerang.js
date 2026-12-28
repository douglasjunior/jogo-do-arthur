// Boomerangs fly straight, bounce off the track edges, and knock down karts in their path.
import * as P from '../world/track.js';
import { immune, knockDown, HOP } from './transformations.js';

const VELOCITY = 64, DURATION = 12, BOUNCES = 10;
const OWNER_GRACE_PERIOD = 1.2; // Seconds before a boomerang can disappear on contact with its owner.
const SCRAPE = Math.sin(Math.PI / 18); // Hitting the wall at less than 10 degrees is a scrape, not a bounce.
const edgeLip = (b) => P.limitAt(b.s, b.d) - 0.6;

export function createBoomerangSystem(ctx) {
  const boomerangs = [];

  // Use 1 for forward and -1 for backward.
  function launch(k, direction, time) {
    const a = k.a + (direction < 0 ? Math.PI : 0);
    const b = { n: ctx.nextNumber(), owner: k.id, a, s: k.s + 3 * Math.cos(a), d: ctx.clampToSide(k.s, k.d + 3 * Math.sin(a)), spawned: time, bounces: 0 };
    boomerangs.push(b);
    ctx.notify({ kind: 'launched', withPower: 'boomerang', owner: k.id });
  }

  // Where the wall points, relative to the track. It is not parallel to the road, because the grass changes width.
  function wallAngle(b, side) {
    const widening = (P.limitAt(b.s + 1, b.d) - P.limitAt(b.s - 1, b.d)) / 2;
    return Math.atan2(side * widening, Math.max(0.4, 1 - ctx.q.k * b.d));
  }

  // The angle a is relative to the track. Subtract curvature to keep it flying straight.
  function fly(b, dt, predict = false) {
    P.frame(b.s, ctx.q);
    const advance = VELOCITY * Math.cos(b.a) * dt / Math.max(0.4, 1 - ctx.q.k * b.d);
    b.d += VELOCITY * Math.sin(b.a) * dt;
    b.s += advance;
    b.a -= ctx.q.k * advance;
    if (Math.abs(b.d) < edgeLip(b)) return;
    const side = Math.sign(b.d), wall = wallAngle(b, side), impact = Math.sin(b.a - wall) * side;
    b.d = side * edgeLip(b);
    if (impact <= 0) return;
    b.a = 2 * wall - b.a;
    // Outside a curve, a boomerang can slide along the wall in many tiny hits. They would use up its bounces.
    if (impact < SCRAPE) return;
    b.bounces++;
    if (!predict) ctx.notify({ kind: 'bounced', s: b.s, d: b.d, h: 1.5 });
  }

  const expired = (b, time) => time - b.spawned > DURATION || b.bounces > BOUNCES;

  function move(dt, activeKarts, time, canHit, barriers, intercept) {
    for (let i = boomerangs.length - 1; i >= 0; i--) {
      const b = boomerangs[i], age = time - b.spawned;
      fly(b, dt);
      if (intercept(b)) {
        ctx.notify({ kind: 'burst', withPower: 'boomerang', n: b.n, owner: b.owner, collided: true, s: b.s, d: b.d, h: 1.5 });
        boomerangs.splice(i, 1);
        continue;
      }
      const hitKart = activeKarts.find((k) => (k.id === b.owner ? age > OWNER_GRACE_PERIOD : canHit(k)) && !k.tumble && ctx.overlaps(b, k, 2.5, 2.1, 1.7));
      const barrier = !hitKart && barriers.targetInPath(b);
      // Contact with the owner removes the boomerang without knocking them down.
      if (hitKart && hitKart.id !== b.owner && !immune(hitKart) && !ctx.block(hitKart)) {
        knockDown(hitKart, time, HOP, ctx);
        ctx.hit(b.owner, hitKart);
      }
      if (barrier) barriers.take(barrier);
      if (hitKart || barrier || expired(b, time)) {
        ctx.notify({ kind: 'burst', withPower: 'boomerang', n: b.n, owner: b.owner, collided: !!(hitKart || barrier), s: b.s, d: b.d, h: 1.5 });
        boomerangs.splice(i, 1);
      }
    }
  }

  // A rival throws backward when the only nearby karts are behind them.
  function rivalAim(k, karts) {
    const someone = (fromOffset, until) => karts.some((r) => { const f = P.signedTrackDistance(r.s, k.s); return r !== k && !r.finished && f > fromOffset && f < until; });
    return !someone(0, 50) && someone(-40, 0) ? -1 : 1;
  }

  const reset = () => { boomerangs.length = 0; };
  return { boomerangs, launch, fly, expired, move, rivalAim, reset };
}

// The closest boomerang coming up behind the kart and heading toward it.
export function comingFromBehind(k, boomerangs) {
  let best = null, smaller = Infinity;
  for (const b of boomerangs) {
    const behind = P.signedTrackDistance(k.s, b.s);
    if (b.owner === k.id || behind <= 0 || behind >= smaller || Math.cos(b.a) < 0.3 || Math.abs(b.d - k.d) > 5) continue;
    best = b; smaller = behind;
  }
  return best;
}
