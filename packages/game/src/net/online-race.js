// One online race as seen by this device. Each device simulates the karts played on it, and the host also
// simulates the rivals and decides the start, the finishing order, and the end. Times are in host time.

import { takeSnapshot, applySnapshot } from '../race/snapshot.js';
import { FREEZE_MS, createRecovery } from './race-recovery.js';
import { packState } from './race-packet.js';
import { createHostControl, isNewer } from './control.js';
import { createFinishBook, createReadyGate } from './host.js';
import { decodeMotion, encodeClientMotion, encodeHostMotion } from './motion-codec.js';
import { decodeEvent, encodeEvent } from './race-events.js';
import { KIND_POWERS } from './power-codec.js';
import { guestPowers, hostPowers } from './online-powers.js';
import { stepTumble } from '../powers/transformations.js';
import { createAdvanceLimit } from './advance.js';
import { createRemoteMotion } from './remote-motion.js';

export const START_DELAY_MS = 4200; // The countdown plus time for the message to reach everyone.

const DEVICE_INTERVAL = 1 / 30, HOST_INTERVAL = 1 / 20;
const FLAME = 0.1; // Seconds of turbo flames left after the last sample that had them.
const FUTURE_LIMIT_MS = 1000;
const PENALTY_GAP = 8, PENALTY_SHIELD = 2; // Meters behind the last kart, and seconds safe from powers.
const REPEAT_INTERVAL_MS = 1000; // News that decides the race is repeated, because a dropped link loses messages.

// The grid is the one in the start message. Send(device, channel, bytes) and now() come from the session.
// Silence is measured with localNow() because now() shifts as the clocks synchronize.
export function createOnlineRace({ number, grid, cup, me, host, epoch, now: timeOf, localNow, send: transmit, reportMissing, handover, track, estimateTimes, onPenalty, onResults, onCancelled, onLost }) {
  const startedAt = localNow();
  const devices = [...new Set(grid.filter((entry) => !entry.bot).map((entry) => entry.device))];
  const others = devices.filter((device) => device !== me);
  const humans = grid.filter((entry) => !entry.bot).map((entry) => entry.id);
  const mine = (id) => grid[id].device === me;
  const sequences = new Uint8Array(grid.length);
  const newMotion = () => createRemoteMotion(track);
  const slots = grid.map(() => ({ kart: null, control: 0, motion: newMotion(), latest: null, advance: createAdvanceLimit(track) }));
  let control, powerSync, world, checkpoint, lastCheckpoint = -Infinity;
  let greenLightAt = null, order = null, standings = null, repeatedAt = startedAt, paused = false, ended = false, sinceSent = 0;
  let offset = timeOf(host) - startedAt, lastFrame = startedAt;
  const now = () => timeOf(recovery.host);
  // A departing peer may already be gone from the session's clock table. While this device sleeps,
  // the others keep racing only until they notice the silence.
  function remaining() {
    return greenLightAt === null ? null : greenLightAt - Math.min(localNow(), lastFrame + FREEZE_MS) - offset;
  }
  const recovery = createRecovery({
    number, size: grid.length, me, host, epoch, others, localNow, now, send: transmit, reportMissing, handover, remaining,
    onFreeze() {
      for (const slot of slots) slot.justTaken = localNow() - slot.takeoverAt < 750;
    },
    changeHost, acceptAck, save, restore, schedule, acknowledge,
    lose() { ended = true; onLost(); },
  });
  const send = recovery.send;
  const gate = createReadyGate(devices, localNow());
  let book = createFinishBook(humans);
  const broadcast = (channel, bytes) => { for (const device of others) send(device, channel, bytes); };
  const raceTime = (lag = 0) => (greenLightAt === null ? 0 : Math.max(0, (now() - greenLightAt) / 1000 - lag));
  const sayGo = (device) => send(device, 'events', encodeEvent({ type: 'go', race: number, greenLightAt }));

  const sayReady = () => send(recovery.host, 'events', encodeEvent({ type: 'ready', race: number }));
  const sayFinish = (id) => send(recovery.host, 'events', encodeEvent({ type: 'finish', race: number, id, time: slots[id].kart.time, control: slots[id].control }));
  const sayResults = () => broadcast('events', encodeEvent({ type: 'results', race: number, standings }));

  function configureDrivers() {
    control = createHostControl();
    for (const { id, device, bot } of grid) {
      const slot = slots[id];
      slot.motion.reset();
      slot.latest = null;
      slot.advance.reset(slot.kart.s);
      slot.takeoverAt = -Infinity;
      slot.justTaken = false;
      slot.kart.driver = mine(id) ? paused ? 'bot' : 'local' : bot && recovery.isHost ? 'bot' : 'remote';
      if (recovery.isHost && !bot && !mine(id)) control.own(id, device, slot.control);
    }
    const options = { race: number, powers: world.powers, karts: world.karts, now };
    powerSync = recovery.isHost
      ? hostPowers({ ...options, broadcast, control, active: () => !ended && !recovery.frozen })
      : guestPowers({ ...options, localNow, slots, sequences, clock: () => now() / 1000 - online.lag,
        send: (bytes) => send(recovery.host, 'events', bytes) });
  }

  function save(at, left) {
    return packState(takeSnapshot(world), slots.map((slot) => slot.control), at, left);
  }

  function backup() {
    lastCheckpoint = localNow();
    const at = now();
    recovery.checkpoint(save(at, greenLightAt - at));
  }

  // Feed newer backup samples through the same prediction as ordinary packets. The live
  // karts and items are then already at the frozen instant, even if two elections overlap.
  function keepCheckpoint(state) {
    if (checkpoint && state.at < checkpoint.at) return;
    checkpoint = state;
    powerSync.accept(state.sample);
    receiveHost(recovery.host, {
      time: state.at,
      karts: state.snapshot.karts.map((k) => ({ ...k, control: state.controls[k.id],
        turbo: k.turbo > 0, guided: grid[k.id].bot || k.finished > 0 || k.rocket > 0 })),
    });
  }

  function changeHost() {
    offset = now() - localNow();
    if (!world) return;
    powerSync.settle?.();
    book = createFinishBook(humans);
    for (const [id, slot] of slots.entries()) {
      const k = slot.kart, prior = checkpoint?.snapshot.karts[id];
      if (mine(id) && slot.latest && isNewer(slot.latest.control, slot.control)) {
        place(k, slot.latest);
        k.lap = slot.latest.lap;
        k.drift = null;
      }
      const pendingFinish = mine(id) && k.finished && k.time > 0 && !prior?.finished && !isNewer(slot.latest?.control ?? slot.control, slot.control);
      if (prior) {
        for (const key of ['skill', 'phase', 'nextMistakeAt', 'distracted', 'mistakeSide'])
          k[key] = prior[key];
        if (!pendingFinish) {
          k.finished = prior.finished;
          k.time = prior.time;
        }
        k.collisions.clear();
        for (const [other, when] of prior.collisions) k.collisions.set(slots[other].kart, when);
      }
      slot.control = slot.latest?.control ?? slot.control;
      if (k.finished && k.time > 0) book.cross(id, k.time);
    }
    checkpoint = null;
    configureDrivers();
    updatePlaces();
  }

  function clientMotion() {
    return encodeClientMotion({ race: number, time: now(), karts: slots.map(sample).filter(({ id }) => mine(id)) }, grid.length);
  }

  // Include crossings that might still be travelling to the departed host.
  function acknowledge() {
    if (greenLightAt === null) return;
    const motion = clientMotion(), bytes = new Uint8Array(16 + motion.length);
    const view = new DataView(bytes.buffer);
    world.locals.forEach((k, i) => view.setFloat64(8 * i, k.finished ? k.time : 0, true));
    bytes.set(motion, 16);
    return bytes;
  }

  function acceptAck(from, bytes) {
    if (!bytes.length) return true;
    const packet = decodeMotion(bytes.subarray(16), grid.length);
    if (packet?.kind !== 'client' || packet.race !== number || packet.karts.length !== grid.filter((k) => k.device === from).length ||
        packet.karts.some((k) => control.owner(k.id) !== from)) return false;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const times = packet.karts.map((_, i) => view.getFloat64(i * 8, true));
    const elapsed = -recovery.stopped / 1000;
    if (times.some((t) => !(t >= 0 && t <= 36000 && (!t || (elapsed > 0 && t <= elapsed + 1))))) return false;
    for (const [i, k] of packet.karts.entries()) {
      const slot = slots[k.id];
      // A simultaneous outage can trigger a half-second of bot driving before the stop.
      if (k.control !== slot.control && !(slot.justTaken && ((k.control + 1) & 255) === slot.control)) continue;
      place(slot.kart, k);
      slot.kart.lap = k.lap;
      if (times[i]) book.cross(k.id, times[i]);
    }
    updatePlaces();
    return true;
  }

  function schedule(at, left, ready) {
    greenLightAt = at + (left ?? START_DELAY_MS);
    configureDrivers();
    for (const id of ready) control.heard(id, Math.max(at, greenLightAt));
    takeOver(at);
    return greenLightAt - at;
  }

  function restore(state) {
    checkpoint = state;
    greenLightAt = state.at + state.remaining;
    applySnapshot(state.snapshot, world);
    slots.forEach((slot, id) => {
      slot.control = state.controls[id];
      slot.kart.drift = null;
    });
    configureDrivers();
  }

  function takeOver(at) {
    for (const id of control.due(at)) driveSilent(id);
  }

  function driveSilent(id) {
    slots[id].takeoverAt = localNow();
    slots[id].control = control.control(id);
    slots[id].kart.driver = 'bot';
  }

  // Only a place gained by going further than possible costs something. Without it, a bad connection is forgiven.
  const passedSomeone = (id, furthest, s) => slots.some(({ kart }) => kart.id !== id && !kart.finished && kart.s > furthest && kart.s < s);

  // Taking the kart over, as with a silent device, makes its owner continue from the new position.
  function penalize(id) {
    const { kart, motion } = slots[id];
    const s = Math.min(...slots.filter((slot) => slot.kart.id !== id).map((slot) => slot.kart.s)) - PENALTY_GAP;
    Object.assign(kart, { s, d: 0, a: 0, v: 0, steering: 0, turbo: 0, knockback: 0,
      lap: Math.max(1, Math.floor(s / track.length) + 1), protectedUntil: world.powers.time + PENALTY_SHIELD });
    motion.reset();
    control.take(id);
    driveSilent(id);
    broadcast('events', encodeEvent({ type: 'penalty', race: number, id }));
    backup();
  }

  // Each message stops once the other side shows that it arrived, and a repeated one changes nothing.
  function repeatNews() {
    if (localNow() - repeatedAt < REPEAT_INTERVAL_MS) return;
    repeatedAt = localNow();
    if (recovery.isHost) { if (standings) sayResults(); return; }
    if (ended) return;
    if (greenLightAt === null) sayReady();
    slots.forEach(({ kart, latest }, id) => { if (mine(id) && kart.finished && !latest?.finished) sayFinish(id); });
  }

  function place(kart, motion) {
    const { s, d, a, v, steering, h } = motion;
    Object.assign(kart, { s, d, a, v, steering });
    if (!kart.tumble) kart.h = h;
  }

  function recordFinish(id, time) {
    book.cross(id, time);
    updatePlaces();
    backup();
  }

  function updatePlaces() {
    for (const [finisher, position] of book.places()) {
      slots[finisher].kart.finished = position;
      slots[finisher].kart.time = book.time(finisher);
    }
  }

  function applyResults(results) {
    standings = results;
    ended = true;
    order = results.map(({ id, finished, time }) => Object.assign(slots[id].kart, { finished, time }));
    for (const { id } of grid.filter((entry) => mine(entry.id))) slots[id].kart.driver = 'bot';
    onResults();
  }

  function endRace() {
    const ids = book.finalOrder(new Map(slots.map(({ kart }, id) => [id, kart.s])));
    const times = estimateTimes(ids.map((id) => slots[id].kart), raceTime());
    standings = ids.map((id, i) => ({ id, finished: book.has(id) ? i + 1 : 0, time: times[i] }));
    sayResults();
    applyResults(standings);
  }

  function runHost() {
    if (ended) return;
    if (greenLightAt === null) {
      if (!gate.isReady(me) || !gate.due(localNow())) return;
      greenLightAt = now() + START_DELAY_MS;
      for (const device of others) if (gate.isReady(device)) control.heard(device, greenLightAt);
      others.forEach(sayGo);
      backup();
    }
    if (now() < greenLightAt) return;
    takeOver(now());
    if (book.over(raceTime())) endRace();
  }

  // The host drove this kart while this device was silent, so continue from where the host left it.
  function adoptHostDriving(slot) {
    const { kart, latest } = slot;
    slot.control = latest.control;
    const motion = newMotion();
    motion.push(latest, now());
    place(kart, motion.state());
    kart.turbo = kart.knockback = 0;
    kart.drift = null;
    // A finish the host has not confirmed did not happen in the race it was driving.
    kart.lap = latest.lap;
    kart.finished = latest.finished;
    if (!latest.finished) kart.time = 0;
  }

  function runGuest() {
    if (ended) return;
    slots.forEach((slot, id) => { if (mine(id) && slot.latest && isNewer(slot.latest.control, slot.control)) adoptHostDriving(slot); });
  }

  function sample(slot, id) {
    const { lap, finished, driver, rocket } = slot.kart;
    const remote = driver === 'remote' ? slot.motion.target() : null;
    const { s, d, a, v, h, turbo, steering, burnout } = remote ?? slot.kart;
    const { driftLevel, driftBoost } = remote ?? { driftLevel: slot.kart.drift?.level ?? 0, driftBoost: slot.kart.drift?.remaining > 0 };
    const guided = rocket > 0 || (driver === 'remote' ? remote?.guided ?? true : driver === 'bot' || finished > 0);
    return { id, control: recovery.isHost ? control.control(id) : slot.control, s, d, a, v, h: slot.kart.tumble ? 0 : h, turbo: turbo > 0, burnout: !!burnout, driftLevel, driftBoost, steering, guided, lap, finished };
  }

  function receiveDevice(from, { time, karts }) {
    if (!recovery.isHost || !world || time > now() + FUTURE_LIMIT_MS || time < now() - 5000) return;
    if (karts.length !== grid.filter(({ device }) => device === from).length) return;
    for (const received of karts) {
      const action = control.accept(received.id, from, received.control);
      if (control.owner(received.id) === from) { control.heard(from, now()); recovery.hear(); }
      if (action === 'ignore') continue;
      const { kart, motion } = slots[received.id];
      if (action === 'return') {
        // Start from where the kart is on screen so the correction fades instead of jumping.
        kart.driver = 'remote';
        motion.reset();
        motion.push({ ...kart, time: time - 1 });
        slots[received.id].advance.reset(kart.s);
      }
      if (time > (motion.time ?? -Infinity) && !kart.finished && raceTime() > 0) {
        const furthest = slots[received.id].advance.move({ ...received, time }, track.topSpeed(kart, received.turbo, received.driftBoost));
        if (passedSomeone(received.id, furthest, received.s)) { penalize(received.id); continue; }
      }
      if (motion.push({ ...received, time }, now())) kart.lap = received.lap;
    }
  }

  function receiveHost(from, { time, karts }) {
    if (recovery.isHost || from !== recovery.host || !world || time > now() + FUTURE_LIMIT_MS) return;
    for (const received of karts) {
      const slot = slots[received.id], { kart, motion, latest } = slot;
      const isNew = mine(received.id) ? !latest || time > latest.time : motion.push({ ...received, time }, now());
      if (!isNew) continue;
      recovery.hear();
      slot.latest = { ...received, time };
      if (!mine(received.id)) kart.lap = received.lap;
      if (received.finished && !ended) kart.finished = received.finished;
    }
  }

  function receiveFinish({ id, time }) {
    const { kart, advance } = slots[id];
    if (ended || kart.finished) return;
    const furthest = advance.furthestAt(greenLightAt + time * 1000, track.topSpeed(kart, true), kart.d);
    if (furthest < track.finishLine && passedSomeone(id, furthest, track.finishLine)) penalize(id);
    else recordFinish(id, Math.max(time, ((advance.crossedAfter ?? 0) - greenLightAt) / 1000));
  }

  function receiveEvent(from, event) {
    if (recovery.isHost) {
      if (!ended && raceTime() > 0 && (event.type === 'pick' || event.type === 'use')) powerSync?.request(from, event);
      if (event.type === 'ready') {
        recovery.hear();
        gate.ready(from);
        if (greenLightAt !== null && !ended) recovery.catchUp(from);
      }
      if (event.type === 'finish' && world && control.owner(event.id) === from && event.control === control.control(event.id) && event.time > 0 && raceTime() > 0 && event.time <= raceTime() + 1) receiveFinish(event);
    } else if (from === recovery.host) {
      if (!ended && event.type === 'power') powerSync?.effect(event.event);
      if (event.type === 'go' && world && greenLightAt === null && event.greenLightAt <= now() + START_DELAY_MS + FUTURE_LIMIT_MS) {
        greenLightAt = event.greenLightAt;
        recovery.hear();
      }
      if (event.type === 'penalty' && !ended && mine(event.id)) onPenalty();
      if (event.type === 'cancel' && !ended) { ended = true; onCancelled(); }
      if (event.type === 'results' && !ended) {
        if (world) applyResults(event.standings);
        else if (cup) standings = event.standings; // A slow device still needs the order for the next grid.
        else ended = true;
      }
    }
  }

  const online = {
    number,
    get host() { return recovery.host; },
    get isHost() { return recovery.isHost; },
    get frozen() { return !ended && recovery.frozen; },
    room(state) { recovery.room(state, !ended); },
    hide() { if (!ended || cup) recovery.hide(); },
    lag: 0, // Seconds of this frame still to simulate, set before each step.
    get paused() { return paused; },
    get synced() { return !ended && greenLightAt !== null; },
    get ended() { return ended; },
    get results() { return standings; },
    // The elected room host can relay the final order after the race host has left.
    followResults(results) {
      if (ended || !world) return;
      applyResults(results);
    },
    get order() { return order; }, // The final order of the karts once the race ends.
    // Seconds until the green light, negative after it, or null while devices are still getting ready.
    untilGreen() {
      const left = this.frozen ? recovery.stopped : greenLightAt === null ? null : greenLightAt - now();
      return left === null ? null : left / 1000;
    },
    missing: () => gate.missing().length,
    // Some device is still loading, so the race stays behind the loading screen.
    get waiting() { return !ended && this.untilGreen() === null; },

    // The karts exist once this device has built the track.
    attach(scene) {
      recovery.hear();
      world = scene;
      world.karts.forEach((kart) => { slots[kart.id].kart = kart; });
      configureDrivers();
      if (standings) applyResults(standings);
      else if (recovery.isHost) gate.ready(me);
      else sayReady();
    },

    receive(from, channel, bytes) {
      gate.heard(from, localNow());
      const message = recovery.receive(from, channel, bytes, !!world && !ended);
      if (!message) return;
      if (message.snapshot) {
        keepCheckpoint(message);
        return;
      }
      const body = message.body;
      if (channel === 'events') {
        const event = decodeEvent(body, grid.length);
        if (event?.race === number) receiveEvent(from, event);
        return;
      }
      if (channel !== 'state') return;
      if (body[0] === KIND_POWERS) {
        if (!recovery.isHost && !ended && powerSync?.state(body)) recovery.hear();
        return;
      }
      const packet = decodeMotion(body, grid.length);
      if (packet?.race !== number) return;
      if (packet.kind === 'client') receiveDevice(from, packet);
      else receiveHost(from, packet);
    },

    update() {
      if (!world) {
        if (!ended && localNow() - repeatedAt >= 500) {
          repeatedAt = localNow();
          recovery.loading();
        }
        return;
      }
      if (!ended) recovery.update(greenLightAt === null && recovery.isHost);
      lastFrame = localNow();
      offset = now() - lastFrame;
      if (this.frozen) return;
      if (recovery.isHost) runHost();
      else runGuest();
      repeatNews();
    },

    moveRemote(kart, dt) {
      kart.knockback *= Math.exp(-4 * dt);
      const motion = slots[kart.id].motion.step(dt);
      if (motion) place(kart, motion);
      if (kart.tumble > 0 && recovery.isHost) stepTumble(kart, dt);
      if (!motion) return;
      kart.turbo = motion.turbo ? FLAME : Math.max(0, kart.turbo - dt);
      const { driftLevel: level, driftBoost } = motion;
      kart.drift = level ? { reported: true, level, remaining: driftBoost ? FLAME : 0 } : null;
    },

    // Whether the wheels of a kart from another device spin in place before the green light.
    burnsOut: (kart) => !!slots[kart.id].motion.target()?.burnout,

    // A kart simulated here crossed the finish line some time ago.
    crossed(kart, ago) {
      if (ended || this.frozen) return;
      const time = raceTime(this.lag + ago);
      if (recovery.isHost) { recordFinish(kart.id, time); return; }
      kart.finished = 1 + slots.filter((slot) => slot.kart.finished).length; // Until the host confirms the place.
      kart.time = time;
      sayFinish(kart.id);
    },

    powerInput() {
      if (world && !this.frozen && !recovery.isHost && !ended) powerSync.input();
    },

    // Runs once per frame, after the steps.
    share(dt) {
      if (!world || this.frozen) return;
      if (recovery.isHost && !ended) {
        powerSync.share(dt);
        if (greenLightAt !== null && localNow() - lastCheckpoint >= 1000) backup();
      }
      sinceSent += dt;
      const interval = recovery.isHost ? HOST_INTERVAL : DEVICE_INTERVAL;
      if (sinceSent < interval) return;
      sinceSent %= interval;
      if (recovery.isHost) broadcast('state', encodeHostMotion({ race: number, time: now(), karts: slots.map(sample) }));
      else if (greenLightAt !== null) send(recovery.host, 'state', clientMotion());
    },

    // The host ends the race for everyone, with no results.
    cancel() {
      if (!recovery.isHost || ended || this.frozen) return;
      ended = true;
      broadcast('events', encodeEvent({ type: 'cancel', race: number }));
    },

    // The world goes on during a pause, so a bot drives this device's karts.
    pause(on) {
      paused = on;
      if (ended) return;
      slots.forEach(({ kart }, id) => { if (mine(id)) kart.driver = on ? 'bot' : 'local'; });
    },
  };
  return online;
}
