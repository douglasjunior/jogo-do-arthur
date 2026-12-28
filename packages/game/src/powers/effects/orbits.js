import * as THREE from 'three';
import { smooth } from '../../util.js';
import { flagColor } from '../../kart/flag.js';
import { hasOrbit, MULTI_USE } from '../types.js';
import { createBoomerang } from './boomerang.js';
import { createMissile } from './missile.js';

const TURN = 2 * Math.PI;
const build = { boomerang: createBoomerang, missile: createMissile };

const RADIUS = 3.3, SIZE = { boomerang: 0.5, missile: 0.8 };

export function createOrbitEffects(ctx) {
  const orbits = new Map();

  function remove(k) {
    orbits.get(k)?.group.removeFromParent();
    orbits.delete(k);
  }

  function update(k, time, dt) {
    if (!hasOrbit(k)) { remove(k); return; }
    let orbit = orbits.get(k);
    if (orbit?.started !== k.orbitStartedAt || orbit?.power !== k.power) {
      remove(k);
      const group = new THREE.Group();
      // Parenting to the kart gives the orbit the same scale, tilt and visibility.
      k.m.group.add(group);
      orbit = { group, started: k.orbitStartedAt, power: k.power, items: [] };
      orbits.set(k, orbit);
    }
    const { group, items } = orbit;
    while (items.length > k.uses) group.remove(items.pop().mesh);
    while (items.length < k.uses) {
      const item = build[MULTI_USE[k.power]](ctx, flagColor(k.hero));
      item.offset = TURN * items.length / k.uses;
      item.mesh.scale.setScalar(SIZE[MULTI_USE[k.power]]);
      group.add(item.mesh);
      items.push(item);
    }
    const phase = (time - orbit.started) * TURN;
    items.forEach((item, i) => {
      item.offset += (TURN * i / items.length - item.offset) * smooth(12, dt);
      const a = phase + item.offset;
      item.mesh.position.set(RADIUS * Math.cos(a), 1.2, RADIUS * Math.sin(a));
      item.mesh.rotation.y = -a;
      if (item.spins) item.spins.rotation.y = -time * 17;
    });
  }

  return { update, remove, reset: () => { for (const k of orbits.keys()) remove(k); } };
}
