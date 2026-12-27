// One online race as seen by this device. Each device simulates the karts played on it, and the host also
// simulates the rivals and decides the start, the finishing order, and the end. Times are in host time.

import { createHostControl, isNewer } from './control.js';
import { createFinishBook, createReadyGate } from './host.js';
import { decodeMotion, encodeClientMotion, encodeHostMotion } from './motion-codec.js';
import { decodeEvent, encodeEvent } from './race-events.js';
import { KIND_POWERS } from './power-codec.js';
import { guestPowers, hostPowers } from './online-powers.js';
import { stepTumble } from '../powers/transformations.js';
import { createRemoteMotion } from './remote-motion.js';

export const START_DELAY_MS = 4200; // The countdown plus time for the message to reach everyone.
export const HOST_SILENCE_MS = 5000;
export const START_SILENCE_MS = 40_000; // Longer than the host waits for the slowest device.
const DEVICE_INTERVAL = 1 / 30, HOST_INTERVAL = 1 / 20;
const FLAME = 0.1; // Seconds of turbo flames left after the last sample that had them.
const FUTURE_LIMIT_MS = 1000;
const REPEAT_INTERVAL_MS = 1000; // News that decides the race is repeated, because a dropped link loses messages.
export const ASLEEP_MS = 1000; // A longer gap between frames means this device was asleep.

// The grid is the one in the start message. Send(device, channel, bytes) and now() come from the session.
// Silence is measured with localNow() because now() shifts as the clocks synchronize.
export function createOnlineRace({ number, grid, me, host, now, localNow, send, track, estimateTimes, onResults, onCancelled, onLost }) {
  const isHost = me === host, startedAt = localNow();
  const devices = [...new Set(grid.filter((entry) => !entry.bot).map((entry) => entry.device))];
  const others = devices.filter((device) => device !== me);
  const humans = grid.filter((entry) => !entry.bot).map((entry) => entry.id);
  const mine = (id) => grid[id].device === me;
  const newMotion = () => createRemoteMotion(track);
  const slots = grid.map(() => ({ kart: null, control: 0, motion: newMotion(), latest: null }));
  const control = createHostControl(), gate = createReadyGate(devices, now()), book = createFinishBook(humans);
  for (const entry of grid) if (!entry.bot && entry.device !== host) control.own(entry.id, entry.device);
  let greenLightAt = null, order = null, standings = null, heardHostAt = null, silenceFrom = startedAt, updatedAt = startedAt, repeatedAt = startedAt, attached = false, paused = false, ended = false, sinceSent = 0;

  let powerSync;
  const broadcast = (channel, bytes) => { for (const device of others) send(device, channel, bytes); };
  const raceTime = (lag = 0) => (greenLightAt === null ? 0 : Math.max(0, (now() - greenLightAt) / 1000 - lag));
  const sayGo = (device) => send(device, 'events', encodeEvent({ type: 'go', race: number, greenLightAt }));

  const sayReady = () => send(host, 'events', encodeEvent({ type: 'ready', race: number }));
  const sayFinish = (id) => send(host, 'events', encodeEvent({ type: 'finish', race: number, id, time: slots[id].kart.time, control: slots[id].control }));
  const sayResults = () => broadcast('events', encodeEvent({ type: 'results', race: number, standings }));
  const hear = (from) => { if (from === host) heardHostAt = silenceFrom = localNow(); };

  // Each message stops once the other side shows that it arrived, and a repeated one changes nothing.
  function repeatNews() {
    if (localNow() - repeatedAt < REPEAT_INTERVAL_MS) return;
    repeatedAt = localNow();
    if (isHost) { if (standings) sayResults(); return; }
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
    if (ended || !book.cross(id, time)) return;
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
    if (greenLightAt === null) {
      if (!gate.isReady(me) || !gate.due(now())) return;
      greenLightAt = now() + START_DELAY_MS;
      for (const device of others) if (gate.isReady(device)) control.heard(device, greenLightAt);
      others.forEach(sayGo);
    }
    if (ended || now() < greenLightAt) return;
    for (const id of control.due(now())) slots[id].kart.driver = 'bot';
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
    // A finish the host has not confirmed did not happen in the race it was driving.
    kart.finished = latest.finished;
    if (!latest.finished) kart.time = 0;
  }

  function runGuest() {
    if (ended) return;
    if (localNow() - silenceFrom > (heardHostAt === null ? START_SILENCE_MS : HOST_SILENCE_MS)) { ended = true; onLost(); return; }
    slots.forEach((slot, id) => { if (mine(id) && slot.latest && isNewer(slot.latest.control, slot.control)) adoptHostDriving(slot); });
  }

  function sample(slot, id) {
    const { lap, finished, driver, rocket } = slot.kart;
    const remote = driver === 'remote' ? slot.motion.target() : null;
    const { s, d, a, v, h, turbo, steering } = remote ?? slot.kart;
    const guided = rocket > 0 || (driver === 'remote' ? remote?.guided ?? true : driver === 'bot' || finished > 0);
    return { id, control: isHost ? control.control(id) : slot.control, s, d, a, v, h: slot.kart.tumble ? 0 : h, turbo: turbo > 0, steering, guided, lap, finished };
  }

  function receiveDevice(from, { time, karts }) {
    if (!isHost || !attached || time > now() + FUTURE_LIMIT_MS) return;
    for (const received of karts) {
      const action = control.accept(received.id, from, received.control);
      if (control.owner(received.id) === from) control.heard(from, now());
      if (action === 'ignore') continue;
      const { kart, motion } = slots[received.id];
      if (action === 'return') {
        // Start from where the kart is on screen so the correction fades instead of jumping.
        kart.driver = 'remote';
        motion.reset();
        motion.push({ ...kart, time: time - 1 });
      }
      motion.push({ ...received, time }, now());
    }
  }

  function receiveHost(from, { time, karts }) {
    if (isHost || from !== host || !attached) return;
    for (const received of karts) {
      const slot = slots[received.id], { kart, motion, latest } = slot;
      const isNew = mine(received.id) ? !latest || time > latest.time : motion.push({ ...received, time }, now());
      if (!isNew) continue;
      slot.latest = { ...received, time };
      if (!mine(received.id)) kart.lap = received.lap;
      if (received.finished && !ended) kart.finished = received.finished;
    }
  }

  function receiveEvent(from, event) {
    if (isHost) {
      if (!ended && raceTime() > 0 && (event.type === 'pick' || event.type === 'use')) powerSync?.request(from, event);
      if (event.type === 'ready') { gate.ready(from); if (greenLightAt !== null && devices.includes(from)) sayGo(from); }
      if (event.type === 'finish' && attached && control.owner(event.id) === from && event.control === control.control(event.id) && event.time > 0 && raceTime() > 0 && event.time <= raceTime() + 1) recordFinish(event.id, event.time);
    } else if (from === host) {
      if (!ended && event.type === 'power') powerSync?.effect(event.event);
      if (event.type === 'go') greenLightAt = event.greenLightAt;
      if (event.type === 'cancel' && !ended) { ended = true; onCancelled(); }
      if (event.type === 'results' && !ended) {
        if (attached) applyResults(event.standings);
        else ended = true; // The race finished before this device could join it.
      }
    }
  }

  return {
    number, host, isHost,
    lag: 0, // Seconds of this frame still to simulate, set before each step.
    get paused() { return paused; },
    get ended() { return ended; },
    get results() { return standings; },
    // The elected room host can relay the final order after the race host has left.
    followResults(results) {
      if (ended || !attached) return;
      applyResults(results);
    },
    get order() { return order; }, // The final order of the karts once the race ends.
    // Seconds until the green light, negative after it, or null while devices are still getting ready.
    untilGreen: () => (greenLightAt === null ? null : (greenLightAt - now()) / 1000),
    missing: () => gate.missing().length,

    // The karts exist once this device has built the track.
    attach(karts, powers) {
      karts.forEach((kart) => { slots[kart.id].kart = kart; });
      const options = { race: number, powers, karts, now };
      powerSync = isHost
        ? hostPowers({ ...options, broadcast, control, active: () => !ended })
        : guestPowers({ ...options, localNow, slots, clock: () => now() / 1000 - this.lag,
          send: (bytes) => send(host, 'events', bytes) });
      attached = true;
      if (isHost) gate.ready(me);
      else sayReady();
    },

    receive(from, channel, bytes) {
      if (channel === 'events') {
        const event = decodeEvent(bytes);
        if (event?.race !== number) return;
        hear(from);
        receiveEvent(from, event);
        return;
      }
      if (channel !== 'state') return;
      if (bytes?.[0] === KIND_POWERS) {
        if (!isHost && from === host && !ended && powerSync?.state(bytes)) hear(from);
        return;
      }
      const packet = decodeMotion(bytes);
      if (packet?.race !== number) return;
      hear(from);
      if (packet.kind === 'client') receiveDevice(from, packet);
      else receiveHost(from, packet);
    },

    // Runs once per frame, before the steps.
    update() {
      // Messages that arrived during the sleep are still waiting, so that time does not count as silence.
      const gap = localNow() - updatedAt;
      if (gap > ASLEEP_MS) silenceFrom += gap;
      updatedAt = localNow();
      if (!attached) return;
      if (isHost) runHost();
      else runGuest();
      repeatNews();
    },

    moveRemote(kart, dt) {
      kart.knockback *= Math.exp(-4 * dt);
      const motion = slots[kart.id].motion.step(dt);
      if (motion) place(kart, motion);
      if (kart.tumble > 0 && isHost) stepTumble(kart, dt);
      if (!motion) return;
      kart.turbo = motion.turbo ? FLAME : Math.max(0, kart.turbo - dt);
    },

    // A kart simulated here crossed the finish line some time ago.
    crossed(kart, ago) {
      if (ended) return;
      const time = raceTime(this.lag + ago);
      if (isHost) { recordFinish(kart.id, time); return; }
      kart.finished = 1 + slots.filter((slot) => slot.kart.finished).length; // Until the host confirms the place.
      kart.time = time;
      sayFinish(kart.id);
    },

    powerInput() {
      if (attached && !isHost && !ended) powerSync.input();
    },

    // Runs once per frame, after the steps.
    share(dt) {
      if (!attached) return;
      if (isHost && !ended) powerSync.share(dt);
      sinceSent += dt;
      const interval = isHost ? HOST_INTERVAL : DEVICE_INTERVAL;
      if (sinceSent < interval) return;
      sinceSent %= interval;
      const karts = slots.map(sample);
      if (isHost) broadcast('state', encodeHostMotion({ race: number, time: now(), karts }));
      else send(host, 'state', encodeClientMotion({ race: number, time: now(), karts: karts.filter(({ id }) => mine(id)) }));
    },

    // The host ends the race for everyone, with no results.
    cancel() {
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
}
