import { encodeEvent } from './race-events.js';
import { decodePowers, encodePowers } from './power-codec.js';
import { isOrbitPower } from '../powers/types.js';
import { heldPower } from '../powers/status.js';
import { isNewer } from './control.js';

const INTERVAL = 0.1, USE_TIMEOUT_MS = 2000;

export function hostPowers({ race, karts, powers, now, broadcast, active, control }) {
  const sequences = new Uint8Array(karts.length);
  let dirty = false, elapsed = 0;
  const pick = powers.host((event) => {
    if (!active()) return;
    dirty = true;
    broadcast('events', encodeEvent({ type: 'power', race, event }));
  });

  return {
    request(from, message) {
      const { id, seq } = message, k = karts[id];
      if (control.owner(id) !== from || control.control(id) !== message.control || k.driver !== 'remote') return;
      if (message.type === 'pick') return pick(k, message.box);
      if (sequences[id] && !isNewer(seq, sequences[id])) return;
      sequences[id] = seq;
      dirty = true;
      powers.use(k, message.aim);
    },
    share(dt) {
      elapsed += dt;
      if (!dirty && elapsed < INTERVAL) return;
      elapsed = dirty ? 0 : elapsed % INTERVAL;
      dirty = false;
      broadcast('state', encodePowers({ race, time: now(), powers, karts, sequences }));
    },
  };
}

export function guestPowers({ race, karts, powers, now, localNow, slots, send, clock, sequences }) {
  const follower = powers.follow(clock);
  const waiting = new Map();
  const hidden = powers.boxes.map(() => 0), touching = new Set();
  const predictedPicks = new Set(), predictedBoosts = karts.map(() => 0);
  // Track lengths can differ by a rounding error across browsers.
  const pickKey = (id, box) => [id, Math.round(box.s), Math.round(box.d)].join();
  let latest;

  function pending(id, seq) {
    const use = waiting.get(id);
    if (!use) return false;
    if (seq !== use.seq && localNow() < use.until && slots[id].control === use.control) return true;
    waiting.delete(id);
    return false;
  }

  function request(k, fields) {
    send(encodeEvent({ race, id: k.id, control: slots[k.id].control, ...fields }));
  }

  function accept(packet) {
    if (packet.time > now() + 1000 || packet.time <= latest?.time) return;
    latest = packet;
    // After reloading the game, go on from the last use the host heard, or it would take new ones for repeats.
    slots.forEach(({ kart }, id) => { if (kart.local) sequences[id] ||= packet.karts[id].seq; });
    follower.accept(packet, pending, hidden);
    return true;
  }

  function input() {
    for (const k of karts) {
      if (!k.local || k.finished) continue;
      const id = k.id;
      if (waiting.has(id) && !pending(id, latest?.karts[id].seq) && latest) heldPower(k, latest.karts[id]);
      const orbitBlocked = k.squashed > 0 && isOrbitPower(k.power);
      if (k.driver === 'local' && !orbitBlocked && k.powerPressed && k.power && !k.drawUntil && !k.tumble && !k.rocket && !waiting.has(id)) {
        const seq = sequences[id] = sequences[id] % 255 + 1;
        waiting.set(id, { seq, control: slots[id].control, until: localNow() + USE_TIMEOUT_MS });
        if (['turbo', 'turbo3', 'goldenTurbo'].includes(k.power) && follower.boost(k)) predictedBoosts[id]++;
        request(k, { type: 'use', seq, aim: k.aim });
      }
      powers.boxes.forEach((box, i) => {
        const key = id * powers.boxes.length + i;
        if (!follower.overlapsBonus(box, k)) { touching.delete(key); return; }
        if (box.hiddenUntil > hidden[i]) touching.delete(key);
        if (!powers.isBoxAvailable(box) || touching.has(key)) return;
        touching.add(key);
        predictedPicks.add(pickKey(id, box));
        hidden[i] = box.hiddenUntil = powers.time + 1;
        follower.show({ kind: 'picked', who: id, s: box.s, d: box.d, h: 0 });
        request(k, { type: 'pick', box: i });
      });
    }
  }

  return {
    input,
    accept,
    settle() {
      if (!latest) return;
      for (const id of waiting.keys()) heldPower(karts[id], latest.karts[id]);
      powers.boxes.forEach((box, i) => { box.hiddenUntil = latest.boxes[i]; });
    },
    state(bytes) {
      const packet = decodePowers(bytes, karts.length);
      if (packet?.race === race) return accept(packet);
    },
    effect(event) {
      if (event.kind === 'burst') follower.remove(event.n);
      // A bot can also pick or boost for this player during a handover.
      if (event.kind === 'picked' && predictedPicks.delete(pickKey(event.who, event))) return;
      if (event.kind === 'activated' && event.withPower === 'turbo' && predictedBoosts[event.who]) {
        predictedBoosts[event.who]--;
        return;
      }
      follower.show(event);
    },
  };
}
