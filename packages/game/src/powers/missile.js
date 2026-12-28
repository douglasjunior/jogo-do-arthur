import * as P from '../world/track.js';
import { immune, knockDown, BIG_JUMP } from './transformations.js';

const MISSILE_SPEED = 70;
const SEEK_RANGE = 55; // How close the missile has to be before it detects and chases a kart.

export function createMissileSystem(ctx) {
  const missiles = [];
  let lastMissileAgainstHuman = -Infinity;

  // A kart going the wrong way points backward along the track.
  const launchHeading = (k, direction) => (Math.cos(k.a) < 0 ? -direction : direction);

  // Find the closest kart in the path of the missile or the kart about to launch it.
  function closest(fromOffset, heading, karts, range = Infinity) {
    let best = null, smaller = range;
    for (const k of karts) {
      const shortfall = P.signedTrackDistance(k.s, fromOffset.s) * heading;
      if (k === fromOffset || k.id === fromOffset.owner || k.finished || shortfall <= 0 || shortfall >= smaller) continue;
      best = k; smaller = shortfall;
    }
    return best;
  }
  // Find the nearest missile or boomerang from another kart coming the other way.
  function comingToward(fromOffset, owner, heading, range) {
    let best = null, smaller = range;
    const lookTarget = (x, travelHeading) => {
      const shortfall = P.signedTrackDistance(x.s, fromOffset.s) * heading;
      if (x.owner === owner || travelHeading * heading >= 0 || shortfall <= 0 || shortfall >= smaller) return;
      best = x; smaller = shortfall;
    };
    for (const x of missiles) lookTarget(x, x.heading);
    for (const x of ctx.boomerangs) lookTarget(x, Math.cos(x.a));
    return best;
  }
  const findTarget = (k, karts, direction) => closest(k, launchHeading(k, direction), karts);

  function canLaunch(k, target, time) {
    return !(!k.human && target?.human && time - lastMissileAgainstHuman < 15);
  }

  // Use 1 for forward and -1 for backward. The missile starts straight and only gives chase once it gets close to someone.
  function launch(k, next, direction, time) {
    const heading = launchHeading(k, direction), againstHuman = !!next?.human, target = next?.id ?? -1;
    // If something is right next to the kart, spawn the missile closer so it does not skip past it.
    const against = comingToward(k, k.id, heading, 4.2);
    if (against) next = against;
    const exit = next ? Math.max(0, Math.min(3.2, P.signedTrackDistance(next.s, k.s) * heading - 1)) : 3.2;
    const m = { n: ctx.nextNumber(), owner: k.id, target: -1, heading, s: k.s + exit * heading, d: k.d, life: 10 };
    missiles.push(m);
    if (!k.human && againstHuman) lastMissileAgainstHuman = time;
    ctx.notify({ kind: 'launched', withPower: 'missile', owner: k.id, target, n: m.n });
  }

  // A web or trap box stops the missile and makes it explode on the spot.
  // The explosion hits nearby karts except the barrier's owner.
  function explodeAtBarrier(m, barrier, activeKarts, time, canHit) {
    for (const k of activeKarts)
      if (k.id !== barrier.owner && canHit(k) && !immune(k) && !k.tumble && ctx.overlaps(m, k, 5.5, 5.5, 3) && !ctx.block(k)) {
        knockDown(k, time, BIG_JUMP, ctx);
        ctx.hit(m.owner, k);
      }
    ctx.notify({ kind: 'burst', withPower: 'missile', n: m.n, owner: m.owner, barrier: barrier.owner, s: m.s, d: m.d, h: 1 });
  }

  function fly(m, dt, activeKarts, canHit, predict = false) {
    let target = ctx.kart(m.target);
    if (target?.finished) target = null;
    m.s += MISSILE_SPEED * m.heading * dt;
    m.life -= dt;
    target ??= closest(m, m.heading, activeKarts.filter((k) => canHit(k) && !k.tumble), SEEK_RANGE);
    if (target) {
      if (!predict && m.target !== target.id) ctx.notify({ kind: 'targeted', n: m.n, who: target.id });
      const passed = P.signedTrackDistance(m.s, target.s) * m.heading;
      if (passed >= 2.3 && passed < 10) target = null;
    }
    m.target = target?.id ?? -1;
    // A missile launched backward can also defend by intercepting threats before reaching its target.
    const against = m.heading < 0 && comingToward(m, m.owner, m.heading, target ? Math.abs(P.signedTrackDistance(target.s, m.s)) : SEEK_RANGE);
    const aim = against || target;
    // Backward targets close the gap much faster, so the missile needs to turn faster.
    if (aim) m.d += (aim.d - m.d) * (1 - Math.exp((m.heading < 0 ? -20 : -8) * dt));
  }

  function move(dt, activeKarts, time, canHit, barriers, intercept) {
    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i];
      fly(m, dt, activeKarts, canHit);
      if (intercept(m)) {
        ctx.notify({ kind: 'burst', withPower: 'missile', n: m.n, owner: m.owner, who: -1, s: m.s, d: m.d, h: 1 });
        missiles.splice(i, 1);
        continue;
      }
      const hitKart = activeKarts.find((k) => k.id !== m.owner && canHit(k) && !k.tumble && ctx.overlaps(m, k, 2.3, 1.65, 1.5));
      const barrier = !hitKart && barriers.targetInPath(m);
      if (hitKart || barrier || m.life <= 0) {
        if (hitKart && !immune(hitKart) && !ctx.block(hitKart)) {
          knockDown(hitKart, time, BIG_JUMP, ctx);
          ctx.hit(m.owner, hitKart);
        }
        if (barrier) {
          explodeAtBarrier(m, barrier, activeKarts, time, canHit);
          barriers.take(barrier);
        }
        ctx.notify({ kind: 'burst', withPower: 'missile', n: m.n, owner: m.owner, who: hitKart?.id ?? -1, s: m.s, d: m.d, h: 1 });
        missiles.splice(i, 1);
      }
    }
  }

  // Missiles from different karts explode on contact, as do a missile and a boomerang.
  function projectileCollision() {
    const overlapsBarrier = (a, b) => a.owner !== b.owner && Math.abs(P.signedTrackDistance(a.s, b.s)) < 2.6 && Math.abs(a.d - b.d) < 2.4;
    const burst = (x, list, withPower, other, boomerangOwner) => {
      ctx.notify({ kind: 'burst', withPower, n: x.n, owner: x.owner, s: x.s, d: x.d, h: withPower === 'missile' ? 1 : 1.5,
        air: true, other, boomerangOwner });
      list.splice(list.indexOf(x), 1);
    };
    for (const m of [...missiles]) {
      if (!missiles.includes(m)) continue;
      const other = missiles.find((x) => overlapsBarrier(m, x)), b = other ? null : ctx.boomerangs.find((x) => overlapsBarrier(m, x));
      if (!other && !b) continue;
      burst(m, missiles, 'missile', other?.n ?? -1, b?.owner ?? -1);
      burst(other ?? b, other ? missiles : ctx.boomerangs, other ? 'missile' : 'boomerang', -1, -1);
    }
  }

  // The closest missile chasing this kart from behind.
  function homing(k) {
    const distant = (m) => Math.abs(P.signedTrackDistance(k.s, m.s));
    return missiles.filter((m) => m.target === k.id && m.heading > 0).sort((a, b) => distant(a) - distant(b))[0];
  }

  function reset() {
    missiles.length = 0;
    lastMissileAgainstHuman = -Infinity;
  }

  return { missiles, findTarget, canLaunch, launch, fly, move, projectileCollision, homing, reset,
    get lastMissileAgainstHuman() { return lastMissileAgainstHuman; },
    set lastMissileAgainstHuman(value) { lastMissileAgainstHuman = value; } };
}
