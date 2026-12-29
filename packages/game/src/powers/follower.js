import { followStatus, applyInventory } from './status.js';

export function createFollower(karts, lists, clock, advance, simulated) {
  const burst = new Set(), hits = karts.map(() => ({ tumble: 0, squashed: 0 }));
  let offset, latest;

  function remove(n) {
    burst.add(n);
    for (const list of [lists.missiles, lists.boomerangs]) {
      const index = list.findIndex((item) => item.n === n);
      if (index >= 0) list.splice(index, 1);
    }
  }

  function sync() {
    if (!latest) return simulated;
    // Clock corrections and the first substep after a packet can move the estimate backwards.
    const time = Math.max(simulated, clock() + offset);
    for (const k of karts) followStatus(k, latest.karts[k.id], time, hits[k.id]);
    return time;
  }

  function step(dt, from = simulated) {
    if (!latest) { simulated += dt; return simulated; }
    const time = sync();
    // A sleeping tab can wake up long after every item in the sample has expired.
    for (let left = Math.min(31, time - from); left > 1e-9; left -= 1 / 60) {
      if (!lists.missiles.length && !lists.boomerangs.length && !lists.webs.length && !lists.traps.length) break;
      const stride = Math.min(left, 1 / 60);
      advance(stride, time - left + stride);
    }
    simulated = time;
    return time;
  }

  function accept(packet, pending, hidden) {
    offset = packet.powersTime - packet.time / 1000;
    simulated = latest ? Math.max(simulated, packet.powersTime) : packet.powersTime;
    latest = packet;
    for (const k of karts) {
      const status = packet.karts[k.id];
      if (!pending(k.id, status.seq)) applyInventory(k, status);
      for (const key of ['useDeadline', 'jump', 'tumbleStartHeight', 'giantStartScale', 'squashedBy', 'protectedUntil', 'rocketStartedAt', 'shieldStartedAt'])
        k[key] = status[key];
    }
    lists.boxes.forEach((box, i) => { box.hiddenUntil = Math.max(packet.boxes[i], hidden[i]); });
    for (const [name, items] of Object.entries(packet.items)) {
      const list = lists[name], previous = new Map(list.map((item) => [item.n, item]));
      list.length = 0;
      for (const item of items) if (!burst.has(item.n)) list.push(Object.assign(previous.get(item.n) ?? {}, item));
    }
    return step(0, packet.powersTime);
  }

  return { step, sync, accept, remove };
}
