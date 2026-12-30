import { createFollower } from './follower.js';
import * as P from '../world/track.js';
import { TYPES, DEFAULT_AIM, MULTI_USE, hasOrbit, isOrbitPower, nextPower, canUse, powerWeight } from './types.js';
import { TRANSFORMATION_DURATION, CELEBRATION_DURATION, giantProgress, giantScale, immune, knockDown, HOP, BIG_JUMP, clearHeldPower, clearOrbit, createTransformations } from './transformations.js';
import { createBoxSystem } from './boxes.js';
import { createWebSystem } from './web.js';
import { createMissileSystem } from './missile.js';
import { createBoomerangSystem, comingFromBehind } from './boomerang.js';
import { createRocketSystem } from './rocket.js';
import { createOrbits } from './orbits.js';
import { createShieldSystem } from './shield.js';

const nextOrbitLaunch = (time) => time + 1.2 + Math.random() * 1.8;

export const GOLDEN_TURBO_DURATION = 7;
export const THROW_FLIGHT_TIME = 0.9;
const BARRIER_LIFETIME = 30;
const THROW_RANGE = 30; // Webs and traps thrown forward.

function overlaps(item, k, ds, dd, h) {
  const extra = giantScale(k) - 1;
  return k.h < h && Math.abs(P.signedTrackDistance(item.s, k.s)) < ds + 1.8 * extra && Math.abs(item.d - k.d) < dd + 1.3 * extra;
}
const clampToSide = P.onTrack;
const overlapsTrap = (item, k) => overlaps(item, k, 2.4, 2.3, 3.2);
const overlapsBonus = (item, k) => overlaps(item, k, 2.7, 2.7, 3.4); // Deliberately a little easier to pick up.

export const powersForPlace = (place, size) => TYPES.filter((kind) => powerWeight(kind, place, size) > 0);
export function draw(place, size) {
  const types = powersForPlace(place, size);
  let number = Math.random() * types.reduce((sum, kind) => sum + powerWeight(kind, place, size), 0);
  return types.find((kind) => (number -= powerWeight(kind, place, size)) < 0);
}

export function createPowers(karts, raceActive, giveTurbo, notify) {
  let time = 0, number = 0, follower, publish;
  const kart = (id) => karts().find((k) => k.id === id);
  const ctx = { notify(event) { notify(event); publish?.(event); }, kart, nextNumber: () => ++number, q: P.newFrame(), clampToSide, overlaps,
    block: (k) => shieldSystem.block(k, time),
    // Every power reports here the kart that it hurt. The driver who used it celebrates, unless it was their own kart.
    hit(owner, k) {
      if (owner !== k.id) kart(owner).celebration = CELEBRATION_DURATION;
      ctx.notify({ kind: 'struck', who: k.id, owner });
    } };
  const boxSystem = createBoxSystem(ctx);
  const webSystem = createWebSystem(ctx);
  const missileSystem = createMissileSystem(ctx);
  const boomerangSystem = createBoomerangSystem(ctx);
  const transformationSystem = createTransformations(ctx);
  const rocketSystem = createRocketSystem(ctx);
  const shieldSystem = createShieldSystem(ctx);
  const orbits = createOrbits(ctx, spendItem);
  const { boxes, traps } = boxSystem;
  const { webs } = webSystem;
  const { missiles } = missileSystem;
  const { boomerangs } = boomerangSystem;
  ctx.boomerangs = boomerangs;

  const vulnerable = (k) => !k.finished && !(k.squashed > 0) && k.protectedUntil <= time;
  const canHit = (k) => !k.finished && (immune(k) || vulnerable(k));
  function squash(owner, k) {
    if (follower) return;
    if (!owner.finished && owner.giant > 0 && !immune(k) && vulnerable(k) && ctx.block(k)) return;
    transformationSystem.squash(owner, k, vulnerable);
  }
  function runOver(owner, k) {
    if (follower || owner.finished || owner.tumble) return;
    const withPower = owner.rocket > 0 ? 'rocket' : owner.comet > 0 ? 'comet' : '';
    if (!withPower || k.comet > 0 || k.rocket > 0 || k.tumble ||
      (withPower === 'rocket' && k.giant > 0) || !vulnerable(k) || ctx.block(k)) return;
    if (withPower === 'comet') k.giant = 0;
    knockDown(k, time, withPower === 'comet' ? HOP : BIG_JUMP, ctx);
    ctx.hit(owner.id, k);
    ctx.notify({ kind: 'hit', who: k.id, owner: owner.id, withPower });
  }
  // Webs and trap boxes stop missiles and boomerangs that pass through them.
  const barriers = {
    targetInPath: (m) => [...webs, ...traps].find((c) => c.h < 2 && Math.abs(P.signedTrackDistance(c.s, m.s)) < 2.4 && Math.abs(c.d - m.d) < 2.8),
    take(c) {
      const list = webs.includes(c) ? webs : traps;
      list.splice(list.indexOf(c), 1);
    },
  };
  // A backward throw drops the barrier just behind the kart. A forward throw sends it through the air before it lands.
  function launchPoint(k, direction) {
    const cos = Math.cos(k.a), sine = Math.sin(k.a), near = direction > 0 ? 3 : -4;
    const exit = { s: k.s + near * cos, d: clampToSide(k.s, k.d + near * sine), h: 0, airborne: 0, spawned: time };
    if (direction < 0) return exit;
    const v = Math.max(0, k.v) + THROW_RANGE / THROW_FLIGHT_TIME;
    return { ...exit, h: 1, airborne: THROW_FLIGHT_TIME, spawned: time + THROW_FLIGHT_TIME, vs: v * cos, vd: v * sine };
  }
  // The velocity is relative to the track, so it turns against the curve to keep the barrier flying straight.
  function flyStraight(c, dt) {
    P.frame(c.s, ctx.q);
    const advance = c.vs * dt / Math.max(0.4, 1 - ctx.q.k * c.d), turn = ctx.q.k * advance;
    const cos = Math.cos(turn), sine = Math.sin(turn), d = c.d + c.vd * dt;
    c.s += advance;
    c.d = clampToSide(c.s, d);
    [c.vs, c.vd] = [c.vs * cos + c.vd * sine, c.vd * cos - c.vs * sine];
    if (c.d !== d) c.vs = c.vd = 0; // The wall stops it, and it falls there.
  }
  function updateThrownBarriers(dt) {
    for (const c of [...webs, ...traps]) {
      if (!(c.airborne > 0)) continue;
      c.airborne = Math.max(0, c.airborne - dt);
      flyStraight(c, dt);
      const t = 1 - c.airborne / THROW_FLIGHT_TIME;
      c.h = 1 - t + 13 * t * (1 - t);
      if (!follower && !c.airborne) emitBarrierEvent('landed', c, webs.includes(c) ? 'web' : 'trap');
    }
  }
  function emitBarrierEvent(kind, c, withPower) {
    ctx.notify({ kind, withPower, s: c.s, d: c.d, h: c.h });
  }
  function dropBarrier(k, direction) {
    const m = missileSystem.homing(k) ?? comingFromBehind(k, boomerangs), distance = m ? P.signedTrackDistance(k.s, m.s) : Infinity;
    const exit = launchPoint(k, direction);
    const c = k.power === 'web' ? webSystem.dropWeb(k, exit) : boxSystem.dropTrap(k, exit);
    ctx.notify({ kind: 'launched', withPower: k.power, owner: k.id });
    // If a missile or boomerang is already right behind the kart, spawn the barrier on it.
    if (direction < 0 && distance > 0 && distance < 7) Object.assign(c, { s: m.s, d: m.d });
  }
  function beforeMove(dt) {
    if (follower) time = follower.sync();
    else transformationSystem.beforeMove(karts(), dt, time);
  }

  function reset() {
    follower = publish = null;
    boxSystem.reset();
    webSystem.reset();
    missileSystem.reset();
    boomerangSystem.reset();
    for (const k of karts()) {
      k.giant = k.comet = k.squashed = k.recoveryTimer = k.rocket = k.shield = 0;
      delete k.rocketStartedAt;
      clearOrbit(k);
    }
    time = number = 0;
  }
  const prepareReset = () => boxSystem.prepareReset();
  const isBoxAvailable = (c) => c.hiddenUntil <= time;

  function grant(k, kind) {
    if (follower) return false;
    if (!karts().includes(k) || k.finished || !TYPES.includes(kind)) return false;
    k.power = kind;
    k.uses = Object.hasOwn(MULTI_USE, kind) ? 3 : 0;
    k.goldenTurboUntil = 0;
    k.drawUntil = 0;
    if (!hasOrbit(k)) schedulePower(k);
    return true;
  }

  function schedulePower(k) {
    k.useDeadline = time + 0.8 + (1 - k.skill) * 3 + Math.random() * 1.5; // Skilled rivals use the power promptly.
    if (k.power === 'shield') k.useDeadline += 3 + Math.random() * 6; // A rival holds the power briefly in case a missile comes.
  }

  function endOrbit(k) {
    clearOrbit(k);
    if (k.power && k.driver === 'bot') schedulePower(k);
  }

  function spendItem(k) {
    if (--k.orbitCount === 0) endOrbit(k);
  }

  // Skilled rivals defend against missiles with a shield, web, or trap.
  function defend(k) {
    if (hasOrbit(k) || !['shield', 'web', 'trap'].includes(k.power)) return false;
    const m = missileSystem.homing(k);
    if (!m) return false;
    m.defensive ??= Math.random() < 0.75 * k.skill;
    return m.defensive && Math.abs(P.signedTrackDistance(k.s, m.s)) < 22;
  }
  function boost(k) {
    if (k.power === 'goldenTurbo' && k.goldenTurboUntil && k.goldenTurboUntil <= time) return false;
    if (!giveTurbo(k, k.power === 'goldenTurbo' ? 0.9 : 1.8)) return false;
    ctx.notify({ kind: 'activated', who: k.id, withPower: 'turbo' });
    return true;
  }

  // Aim with 1 forward and -1 backward. With no aim, the power uses its default direction.
  function use(k, aim = 0) {
    if (follower) return false;
    if (!raceActive() || !karts().includes(k) || !canUse(k)) return false;
    const kind = nextPower(k);
    const direction = aim || DEFAULT_AIM[kind];
    if (isOrbitPower(kind)) {
      k.orbit = MULTI_USE[kind];
      k.orbitCount = k.uses;
      k.orbitStartedAt = time;
      clearHeldPower(k);
      k.useDeadline = nextOrbitLaunch(time);
      ctx.notify({ kind: 'activated', who: k.id, withPower: kind });
      return true;
    }
    if (kind === 'giant' || kind === 'comet') {
      if (kind === 'giant') k.giantStartScale = giantProgress(k);
      else k.knockback = 0;
      k[kind] = TRANSFORMATION_DURATION;
      k.dizzy = k.stuck = k.squashed = k.recoveryTimer = 0;
      ctx.notify({ kind: 'activated', who: k.id, withPower: kind });
    } else if (kind === 'rocket') {
      rocketSystem.launch(k, time);
    } else if (kind === 'missile') {
      const target = missileSystem.findTarget(k, karts(), direction);
      if (!missileSystem.canLaunch(k, target, time)) {
        if (hasOrbit(k) && k.driver === 'bot') k.useDeadline = nextOrbitLaunch(time);
        return false;
      }
      missileSystem.launch(k, target, direction, time);
    } else if (kind === 'web' || kind === 'trap') {
      dropBarrier(k, direction);
    } else if (kind === 'boomerang') {
      boomerangSystem.launch(k, direction, time);
    } else if (kind === 'shield') {
      shieldSystem.enable(k, time);
    } else {
      if (!boost(k)) return false;
      if (kind === 'goldenTurbo') {
        k.goldenTurboUntil ||= time + GOLDEN_TURBO_DURATION;
        k.useDeadline = time + 0.8;
        return true;
      }
      if (kind === 'turbo3' && --k.uses > 0) {
        k.useDeadline = time + 1.5 + Math.random() * 1.5;
        return true;
      }
    }
    if (hasOrbit(k)) {
      spendItem(k);
      if (k.orbitCount) k.useDeadline = nextOrbitLaunch(time);
    } else clearHeldPower(k);
    return true;
  }
  function dodge(k, target) {
    if (immune(k)) return target;
    for (const c of [...webs, ...traps]) {
      if (c.airborne > 0) continue;
      const ds = P.signedTrackDistance(c.s, k.s);
      if (ds <= 0 || ds > 22 || Math.abs(c.d - target) >= 3.2 || (c.owner === k.id && time - c.spawned < 1.5)) continue;
      if (!(k.id in c.dodges)) c.dodges[k.id] = Math.random() < 0.15 + 0.8 * k.skill;
      if (c.dodges[k.id]) target = c.d + (k.d >= c.d ? 3.8 : -3.8);
    }
    return clampToSide(k.s, target);
  }
  function checkBarrierHits(list, activeKarts, overlapsBarrier, applyHit, withPower) {
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i], age = time - c.spawned;
      if (age < BARRIER_LIFETIME && c.h < 2 && orbits.intercept(c, activeKarts)) {
        list.splice(i, 1);
        continue;
      }
      const hitKart = age < BARRIER_LIFETIME && c.h < 2 && activeKarts.find((k) => (k.id === c.owner ? age >= 1.5 : canHit(k)) && overlapsBarrier(c, k));
      // A kart collects its own barrier when crossing it, without taking a hit.
      if (hitKart?.id === c.owner) emitBarrierEvent('recovered', c, withPower);
      else if (hitKart && !immune(hitKart) && !ctx.block(hitKart)) {
        applyHit(hitKart, c, time);
        ctx.hit(c.owner, hitKart);
      }
      if (hitKart || age >= BARRIER_LIFETIME) list.splice(i, 1);
    }
  }

  function step(dt, inMotion) {
    if (follower) time = follower.step(dt);
    for (const k of karts()) {
      if (k.orbitCount && !hasOrbit(k)) endOrbit(k);
    }
    if (follower) return;
    time += dt;
    if (!inMotion) return;
    const activeKarts = karts().filter((k) => !k.finished);
    updateThrownBarriers(dt);
    orbits.hitKarts(activeKarts, vulnerable, time);
    const intercept = (item) => orbits.intercept(item, activeKarts);
    missileSystem.move(dt, activeKarts, time, canHit, barriers, intercept);
    boomerangSystem.move(dt, activeKarts, time, canHit, barriers, intercept);
    missileSystem.projectileCollision();
    checkBarrierHits(webs, activeKarts, (c, k) => overlaps(c, k, 2, 2.15, 0.6), webSystem.ensnare, 'web');
    checkBarrierHits(traps, activeKarts, overlapsTrap, boxSystem.flipKart, 'trap');
    for (const k of activeKarts) {
      if (k.power === 'goldenTurbo' && k.goldenTurboUntil && k.goldenTurboUntil <= time) k.power = '';
      if (k.drawUntil && k.drawUntil <= time) grant(k, draw(k.place, karts().length));
      if (k.driver === 'local') {
        if (k.powerPressed) use(k, k.aim);
      } else if (k.driver === 'bot' && (k.useDeadline <= time || defend(k))) {
        use(k, nextPower(k) === 'boomerang' ? boomerangSystem.rivalAim(k, activeKarts) : 0);
      }
      if (k.driver === 'remote') continue;
      for (const c of boxes)
        if (c.hiddenUntil <= time && overlapsBonus(c, k)) boxSystem.pick(k, c, time);
    }
    for (const k of karts()) {
      // A hit interrupts the driver's celebration.
      k.celebration = k.dizzy > 0 || k.stuck > 0 || k.tumble > 0 || k.squashed > 0 ? 0 : Math.max(0, k.celebration - dt);
      transformationSystem.update(k);
      rocketSystem.update(k, time);
      if (k.finished) k.shield = 0;
    }
  }

  const lists = { boxes, traps, webs, missiles, boomerangs };

  function predict(dt, at) {
    time = at;
    updateThrownBarriers(dt);
    for (const list of [webs, traps])
      for (let i = list.length - 1; i >= 0; i--)
        if (time - list[i].spawned >= BARRIER_LIFETIME) list.splice(i, 1);
    const active = karts().filter((k) => !k.finished);
    for (let i = missiles.length - 1; i >= 0; i--) {
      missileSystem.fly(missiles[i], dt, active, canHit, true);
      if (missiles[i].life <= 0) missiles.splice(i, 1);
    }
    for (let i = boomerangs.length - 1; i >= 0; i--) {
      boomerangSystem.fly(boomerangs[i], dt, true);
      if (boomerangSystem.expired(boomerangs[i], time)) boomerangs.splice(i, 1);
    }
  }

  function follow(clock) {
    publish = null;
    follower = createFollower(karts(), lists, clock, predict, time);
    return {
      accept(packet, pending, hidden) {
        number = packet.number;
        missileSystem.lastMissileAgainstHuman = packet.lastMissileAgainstHuman;
        time = follower.accept(packet, pending, hidden);
      },
      remove: follower.remove,
      overlapsBonus,
      show: notify,
      boost,
    };
  }

  function host(send) {
    follower = null;
    publish = send;
    return (k, index) => {
      const box = boxes[index];
      // Allow about half a second of travel between contact and the host's prediction.
      if (!k.finished && isBoxAvailable(box) && Math.abs(P.signedTrackDistance(box.s, k.s)) <= 35 && Math.abs(box.d - k.d) <= 12)
        boxSystem.pick(k, box, time);
    };
  }

  function copy() {
    return structuredClone({ time, number, lastMissileAgainstHuman: missileSystem.lastMissileAgainstHuman, ...lists });
  }

  function restore(snapshot) {
    const data = structuredClone(snapshot);
    time = data.time;
    number = data.number;
    missileSystem.lastMissileAgainstHuman = data.lastMissileAgainstHuman;
    for (const [name, list] of Object.entries(lists)) {
      list.length = 0;
      for (const item of data[name]) list.push(item);
    }
  }

  return { boxes, missiles, boomerangs, webs, traps, get time() { return time; },
    get number() { return number; }, get lastMissileAgainstHuman() { return missileSystem.lastMissileAgainstHuman; },
    host, follow, squash, runOver, grant, use, reset, prepareReset, isBoxAvailable, beforeMove, dodge, step, copy, restore };
}
