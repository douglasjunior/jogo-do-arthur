import * as THREE from 'three';
import * as P from '../../world/track.js';
import { sounds, playFrom } from '../../sound/sound.js';
import { THROW_FLIGHT_TIME } from '../powers.js';
import { flagColor } from '../../kart/flag.js';
import { app } from '../../draw/screen.js';
import { face, moveTo, resize } from '../../draw/turns.js';
import { createBox, createBoxes } from './boxes.js';
import { createWeb, createWebStrands } from './web.js';
import { createMissile, moveMissile } from './missile.js';
import { createBoomerang, moveBoomerang } from './boomerang.js';
import { createCometGlow } from './transformations.js';
import { createRockets } from './rocket.js';
import { createBubbles } from './shield.js';
import { isOrbitPower } from '../types.js';
import { createOrbitEffects } from './orbits.js';
import { createHud } from './hud.js';

export function createEffects(karts, powers, release, button, reverseLaunchButton) {
  const point = new THREE.Vector3(), q = P.newFrame();

  function trackToWorld(s, d, h, destination) {
    P.frame(s, q);
    destination.copy(q.p).addScaledVector(q.r, d);
    destination.y += h;
  }
  // Puts an item on the track, facing along it and then turned to the side by `yaw`.
  function place(entity, item, h, yaw = 0) {
    trackToWorld(item.s, item.d, h, point);
    moveTo(entity, point);
    face(entity, q.t, yaw);
  }

  // Players hear what happens to them and to what they threw in full, and everything else when it is close.
  const hear = (name, where, own, ...details) => (own ? sounds[name](...details) : playFrom(karts().filter((k) => k.local), where, name, ...details));
  const ctx = { trackToWorld, place, release, point, hear };
  const boxes = createBoxes(ctx), strands = createWebStrands(ctx), sparkles = createCometGlow(ctx);
  const rockets = createRockets(ctx), bubbles = createBubbles(ctx), orbits = createOrbitEffects();
  const hud = createHud(ctx, button, reverseLaunchButton, karts, powers);
  const items = new Map(), audibleMissiles = new Set(), losses = new Set(), flightFins = new Map();
  const trails = new Map();
  let activeVisuals = [], lastEffectTime = 0;

  const kart = (id) => karts().find((k) => k.id === id);
  const local = (id) => kart(id)?.local;
  const ownerColor = (owner) => (kart(owner) ? flagColor(kart(owner).hero) : 0xffe878);

  function getOrCreate(item, withPower) {
    const previous = items.get(item.n);
    if (previous && previous.withPower === withPower && previous.owner === item.owner) return previous;
    if (previous) removeEffect(item.n);

    let effect;
    if (withPower === 'missile') effect = createMissile(ownerColor(item.owner), app.root);
    else if (withPower === 'boomerang') effect = createBoomerang(ownerColor(item.owner), app.root);
    else effect = { mesh: withPower === 'web' ? createWeb() : createBox(true) };
    effect.owner = item.owner;
    effect.withPower = withPower;
    items.set(item.n, effect);
    return effect;
  }

  function removeEffect(n) {
    items.get(n)?.mesh.destroy();
    items.delete(n);
    audibleMissiles.delete(n);
    trails.delete(n);
  }

  function moveWeb(mesh, item) {
    place(mesh, item, 0.09 + item.h, item.airborne === undefined ? 0 : (1 - item.airborne / THROW_FLIGHT_TIME) * Math.PI * 2);
  }

  function drawProjectile(effect, item, withPower, time, emitTrail) {
    if (withPower === 'missile') moveMissile(ctx, effect, item, time);
    else moveBoomerang(ctx, effect, item, time);
    const justLaunched = withPower === 'missile' ? item.life === 10 : item.spawned === time;
    if (!emitTrail || justLaunched || trails.get(item.n) > time) return;

    // The item was just placed, so `point` is where it is.
    const color = ownerColor(effect.owner);
    if (withPower === 'missile') {
      trails.set(item.n, time + 0.03);
      release(point.addScaledVector(q.t, -1.1 * item.heading), color, 2, 3, 0.34);
    } else {
      trails.set(item.n, time + 0.05);
      release(point, color, 1, 2, 0.3);
    }
  }

  function drawBoxes(state, time) {
    boxes.readyItems.forEach((mesh, i) => {
      const c = state.boxes[i];
      mesh.enabled = !!c && c.hiddenUntil <= time;
      if (mesh.enabled) boxes.animate(c, mesh, time);
    });
  }

  function launch(e) {
    const own = local(e.owner) || (e.withPower === 'missile' && local(e.target));
    if (own && e.withPower === 'missile') audibleMissiles.add(e.n);
    hear({ missile: 'launchMissile', boomerang: 'boomerang', web: 'dropWeb', trap: 'dropTrap' }[e.withPower], kart(e.owner), own);
  }

  function barrierPosition(e) {
    trackToWorld(e.s, e.d, (e.withPower === 'trap' ? 2 : 0.09) + e.h, point);
    return point;
  }

  function burst(e) {
    const p = point, wasAudible = audibleMissiles.has(e.n) || local(e.owner);
    trackToWorld(e.s, e.d, e.h, p);
    if (e.barrier !== undefined) {
      release(p, 0xfffcf4, 22, 22);
      release(p, 0xff7a2b, 18, 28);
      hear('explosion', e, wasAudible || local(e.barrier));
      return;
    }

    const color = ownerColor(e.owner);
    if (e.air && (e.other >= 0 || e.boomerangOwner >= 0)) {
      hear('explosion', e, wasAudible || audibleMissiles.has(e.other) || local(e.boomerangOwner));
    }
    if (e.withPower === 'missile' || e.air) {
      release(p, color, 16, 24);
      release(p, 0xffba62, 14, 20);
      if (!e.air) hear('explosion', e, wasAudible || local(e.who));
    } else {
      release(p, color, 14, 18);
      release(p, 0xfffcf4, 8, 14);
      if (e.collided) hear('trap', e);
    }
  }

  function show(e) {
    const k = kart(e.who);
    if (e.who >= 0 && !k) return;
    if (e.kind === 'launched' && !kart(e.owner)) return;
    switch (e.kind) {
      case 'launched':
        launch(e);
        break;
      case 'targeted':
        if (k?.local) audibleMissiles.add(e.n);
        break;
      case 'bounced':
        trackToWorld(e.s, e.d, e.h, point);
        release(point, 0xfffcf4, 7, 12, 0.35);
        hear('bounce', e);
        break;
      case 'burst':
        burst(e);
        break;
      case 'landed':
      case 'recovered':
        release(barrierPosition(e), 0xfffcf4, 8, 9);
        break;
      case 'picked':
        boxes.pick(k, e, powers().time);
        break;
      case 'hit':
        if (e.withPower === 'web') {
          hear('web', e, k?.local || local(e.owner));
          release(barrierPosition(e), 0xfffcf4, 10, 8);
        } else {
          hear('trap', k, k?.local || local(e.owner));
          boxes.sparks(e.withPower === 'rocket' || e.withPower === 'comet' ? k.m.position : barrierPosition(e));
        }
        break;
      case 'struck': {
        const owner = kart(e.owner);
        hear('voice', k, k.local, k, 'hurt');
        if (owner && owner !== k) hear('voice', owner, owner.local, owner, 'win');
        break;
      }
      case 'blocked':
        bubbles.burst(k, e);
        break;
      case 'activated':
        if (e.withPower === 'rocket') {
          rockets.burst(e);
          hear('rocket', k);
        } else if (isOrbitPower(e.withPower)) hear('deployOrbit', k, k.local);
        else hear(e.withPower, k);
        break;
      case 'ended':
        if (e.withPower === 'rocket') flightFins.set(e.who, e);
        else hear('unsquash', k, k?.local || local(e.owner));
        break;
      case 'lost':
        losses.add(e.who);
        break;
    }
  }

  function draw(state, dt = 0, inMotion = true) {
    const { time, missiles, boomerangs, webs, traps } = state;
    lastEffectTime = time;
    drawBoxes(state, time);

    // The state is enough to build the scene even without this frame's events.
    const liveIds = new Set();
    for (const [withPower, list] of [['web', webs], ['trap', traps], ['missile', missiles], ['boomerang', boomerangs]]) {
      for (const item of list) {
        liveIds.add(item.n);
        const effect = getOrCreate(item, withPower);
        if (withPower === 'web') moveWeb(effect.mesh, item);
        else if (withPower === 'trap') boxes.animate(item, effect.mesh, time);
        else drawProjectile(effect, item, withPower, time, inMotion && dt > 0);
        if (withPower === 'missile' && (local(item.owner) || local(item.target))) audibleMissiles.add(item.n);
      }
    }
    for (const n of items.keys()) if (!liveIds.has(n)) removeEffect(n);
    for (const n of audibleMissiles) if (!liveIds.has(n)) audibleMissiles.delete(n);
    for (const n of trails.keys()) if (!liveIds.has(n)) trails.delete(n);

    if (!inMotion) return;
    const racers = karts();
    for (const k of activeVisuals) {
      if (racers.includes(k)) continue;
      sparkles.restoreComet(k);
      rockets.removeEffect(k);
      bubbles.removeEffect(k);
      strands.removeEffect(k);
      orbits.remove(k);
      hud.removeEffect(k);
      k.m.group.enabled = true;
      resize(k.m.group, 1);
    }
    activeVisuals = [...racers];
    for (const k of racers) {
      sparkles.update(k, time, dt > 0);
      rockets.update(k, time, flightFins.get(k.id), dt > 0);
      bubbles.update(k, time);
      const remaining = k.protectedUntil - time;
      k.m.group.enabled = !(k.rocket > 0) && (k.finished || remaining <= 0 || remaining > 2 || remaining % 0.28 > 0.035);
      strands.updateWebStrands(k);
      orbits.update(k, time, dt);
      if (dt > 0 && losses.has(k.id)) hud.showLostPower(k);
      hud.updateHud(k, racers, state, dt);
    }
    losses.clear();
    flightFins.clear();
  }

  function reset(raceOver = false) {
    sparkles.reset(raceOver);
    rockets.reset(raceOver);
    bubbles.reset();
    strands.reset();
    orbits.reset();
    for (const k of new Set([...activeVisuals, ...karts()])) {
      k.m.group.enabled = true;
      resize(k.m.group, 1);
    }
    for (const box of boxes.readyItems) box.enabled = false;
    for (const n of [...items.keys()]) removeEffect(n);
    losses.clear();
    flightFins.clear();
    activeVisuals = [];
    // Rebuilding the same race preserves the timing of its effects.
    if (raceOver) {
      lastEffectTime = 0;
      audibleMissiles.clear();
      trails.clear();
    }
    hud.reset(raceOver);
  }

  function restore(state, inMotion) {
    // Trail timers apply to the current stretch of the race.
    if (state.time < lastEffectTime || !inMotion) reset(true);
    draw(state, 0);
  }

  const showTouch = (k, active) => hud.showTouch(k, active, powers().time);
  return { show, draw, showTouch, reset, restore };
}
