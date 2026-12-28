import * as pc from 'playcanvas';
import { smooth } from '../../util.js';
import { flagColor } from '../../kart/flag.js';
import { resize, turn } from '../../draw/turns.js';
import { hasOrbit, MULTI_USE } from '../types.js';
import { createBoomerang, spinBoomerang } from './boomerang.js';
import { createMissile } from './missile.js';

const TURN = 2 * Math.PI;
const build = { boomerang: createBoomerang, missile: createMissile };

const RADIUS = 3.3, SIZE = { boomerang: 0.5, missile: 0.8 };

export function createOrbitEffects() {
  const orbits = new Map();

  function remove(k) {
    orbits.get(k)?.group.destroy();
    orbits.delete(k);
  }

  function update(k, time, dt) {
    if (!hasOrbit(k)) { remove(k); return; }
    let orbit = orbits.get(k);
    if (orbit?.started !== k.orbitStartedAt || orbit?.power !== k.power) {
      remove(k);
      const group = new pc.Entity('orbit');
      // Parenting to the kart gives the orbit the same scale, tilt and visibility.
      k.m.group.addChild(group);
      orbit = { group, started: k.orbitStartedAt, power: k.power, items: [] };
      orbits.set(k, orbit);
    }
    const { group, items } = orbit;
    while (items.length > k.uses) items.pop().mesh.destroy();
    while (items.length < k.uses) {
      const item = build[MULTI_USE[k.power]](flagColor(k.hero), group);
      item.offset = TURN * items.length / k.uses;
      resize(item.mesh, SIZE[MULTI_USE[k.power]]);
      items.push(item);
    }
    const phase = (time - orbit.started) * TURN;
    items.forEach((item, i) => {
      item.offset += (TURN * i / items.length - item.offset) * smooth(12, dt);
      const a = phase + item.offset;
      item.mesh.setLocalPosition(RADIUS * Math.cos(a), 1.2, RADIUS * Math.sin(a));
      turn(item.mesh, 0, -a);
      if (item.spins) spinBoomerang(item, time);
    });
  }

  return { update, remove, reset: () => { for (const k of orbits.keys()) remove(k); } };
}
