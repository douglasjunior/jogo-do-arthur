// What a player feels in their hands. It reads the state of the karts, so it works the same online.
import * as P from './world/track.js';
import { TURBO_SPEED } from './util.js';
import { controllerOf, duo } from './controls.js';
import { groundUnder } from './sound/ground.js';
import { hasOrbit } from './powers/types.js';
import { TRANSFORMATION_DURATION } from './powers/transformations.js';
import { driftOf } from './race/drift.js';
import { burnoutOf } from './race/burnout.js';

// [strength from 0 to 1, milliseconds]. The worse it is for the player, the stronger. Bumps add the force of the impact.
const HITS = {
  tumble: [1, 450], squashed: [1, 350], landing: [0.8, 200], rocket: [0.8, 400], giant: [0.65, 300], comet: [0.9, 400],
  strike: [0.7, 250], orbit: [0.35, 120],
  stuck: [0.6, 250], turbo: [0.55, 250], blocked: [0.5, 150], bump: [0.45, 220], wall: [0.4, 220],
};
// Lasting strengths stay below the hits. The heartbeat uses separate pulses.
const LASTING = { curb: 0.4, air: 0.35, skid: 0.3, rocket: 0.3, comet: 0.3, grass: 0.22, turbo: 0.2 };

const HOLD = 140, REPEAT = 90; // Milliseconds. A lasting vibration is made of short ones that overlap.
const TICK = 110; // Milliseconds at full strength. A phone has only one strength, so a weaker vibration there is a shorter one.
const WALL_FORCE = 8, WALL_PAUSE = 600; // Meters per second into the wall, and milliseconds, so that scraping along it is not a bump.
const SLOW = 5; // Meters per second. Below this the ground is not felt.

const felt = new WeakMap(); // By kart: its state in the previous frame.
const playing = new Map(); // By player: how strong the current vibration is, and until when.

const play = (pad, strength, duration) => pad.vibrationActuator?.playEffect?.('dual-rumble', {
  startDelay: 0, duration, strongMagnitude: strength, weakMagnitude: Math.min(1, strength * 1.2),
})?.catch(() => {});

// The controller in use vibrates. Without one, the device does, unless two players share it.
function vibrate(slot, strength, duration, lasting) {
  const now = performance.now(), current = playing.get(slot);
  if (now < current?.until && (lasting || (!current.lasting && strength < current.strength))) return;
  playing.set(slot, { strength, lasting, until: now + (lasting ? REPEAT : duration) });
  const pad = controllerOf(slot);
  if (pad) play(pad, strength, duration);
  else if (!duo.owners && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(Math.round((lasting ? TICK : duration) * strength));
  return true;
}

const POWERS = ['squashed', 'stuck', 'rocket', 'giant', 'comet'];
function currentState(k) {
  const intoWall = Math.abs(k.d) >= P.limitAt(k.s, k.d) - 0.01 ? Math.sin(k.a) * k.v * Math.sign(k.d) : 0;
  const state = { tumble: k.tumble > 0, shove: Math.abs(k.knockback || 0), turbo: k.turbo || 0, shield: k.shield || 0, intoWall };
  state.orbit = hasOrbit(k);
  state.celebration = k.celebration;
  for (const power of POWERS) state[power] = k[power] > 0;
  return state;
}

// The name of what just happened to the kart and how much force to add to it.
function newHit(now, before, time) {
  if (now.tumble !== before.tumble) return [now.tumble ? 'tumble' : 'landing'];
  const power = POWERS.find((name) => now[name] && !before[name]);
  if (power) return [power];
  if (now.orbit && !before.orbit) return ['orbit'];
  if ((now.comet || now.giant || now.rocket || before.orbit || now.orbit) && now.celebration > before.celebration) return ['strike'];
  if (before.shield > 0.5 && !now.shield) return ['blocked']; // It was not about to run out.
  if (now.shove > before.shove + 1) return ['bump', now.shove / 30];
  if (now.intoWall > WALL_FORCE && time > before.wallAt + WALL_PAUSE) return ['wall', now.intoWall / 50];
  if (now.turbo > before.turbo + 0.2) return ['turbo'];
  return null;
}

function lastingStrength(k, now) {
  if (now.tumble) return LASTING.air;
  const ground = groundUnder(k), speed = Math.abs(k.v), moving = speed < SLOW ? 0 : 0.6 + 0.4 * Math.min(1, speed / TURBO_SPEED);
  return Math.max(now.rocket && LASTING.rocket, now.turbo > 0 && LASTING.turbo, Math.max(driftOf(k), burnoutOf(k)) > 0.3 && LASTING.skid,
    moving * (ground.curb && LASTING.curb), moving * (ground.grass > 0 && LASTING.grass));
}

function heartbeat(remaining) {
  if (remaining <= 0) return;
  const fast = remaining <= 2;
  const elapsed = fast ? 2 - remaining : TRANSFORMATION_DURATION - remaining;
  const interval = fast ? 0.55 : 1;
  const phase = elapsed % interval;
  const spacing = fast ? 0.11 : 0.16;
  const beat = phase < 0.07 ? 0 : phase >= spacing && phase < spacing + 0.07 ? 1 : -1;
  if (beat >= 0) return (fast ? 20 : 0) + Math.floor(elapsed / interval) * 2 + beat;
}

function feel(k) {
  const time = performance.now(), before = felt.get(k), now = currentState(k);
  now.wallAt = now.intoWall > 0 ? time : before?.wallAt ?? 0;
  felt.set(k, now);
  const pulse = heartbeat(k.comet);
  now.heartbeat = now.comet ? before?.heartbeat : undefined;
  const hit = before && newHit(now, before, time);
  if (hit) {
    const [name, force = 0] = hit, [strength, duration] = HITS[name];
    return vibrate(k.slot, Math.min(1, strength + force), duration);
  }
  if (now.comet) {
    // The ground does not slow a comet, so only its heartbeat is felt.
    if (pulse !== undefined && pulse !== now.heartbeat && vibrate(k.slot, LASTING.comet, 70)) now.heartbeat = pulse;
    return;
  }
  const strength = lastingStrength(k, now);
  if (strength) vibrate(k.slot, strength, HOLD, true);
}

// Runs once per frame with the karts of this device that are racing.
export const updateRumble = (karts) => karts.forEach(feel);
