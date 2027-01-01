import * as P from '../world/track.js';
import * as C from '../controls.js';
import * as S from '../sound/sound.js';
import { LAPS, poweredTopSpeed, launchForce, ROCKET_SPEED, STEERING_RATE, limit, smooth } from '../util.js';
import { race } from './state.js';
import { rivalInput } from './rivals.js';
import { stepTumble } from '../powers/transformations.js';
import { skid } from './collisions.js';
import { DRIFT_BOOST_ACCELERATION, DRIFT_NOTE, DRIFT_WHOOSH, driftBoostSpeed, updateDriftBoost } from './drift-boost.js';

const q = P.newFrame();

export function moveKart(k, dt, crossings) {
  if (k.tumble > 0 || k.rocket > 0) k.knockback = 0;
  if (k.tumble > 0) {
    k.accelerating = false;
    if (!race.online || race.online.isHost) stepTumble(k, dt);
    k.dizzy = Math.max(0, k.dizzy - dt);
    k.powerPressed = false;
    return;
  }
  const before = k.s;
  P.frame(k.s, q);
  if (k.rocket > 0 && !k.finished) steerRocket(k, dt);
  else steer(k, dt);
  skid(k, dt);
  countLaps(k, before, dt, crossings);
}

// The rocket ignores input, moves toward the center of the track, and goes straight.
function steerRocket(k, dt) {
  k.powerPressed = false;
  k.steering = 0;
  k.a -= k.a * smooth(6, dt);
  k.d -= k.d * smooth(3, dt);
  k.v += (ROCKET_SPEED - k.v) * smooth(5, dt);
  k.s += k.v * dt / Math.max(0.4, 1 - q.k * k.d);
}

function steer(k, dt) {
  const isLocallyDriven = k.driver === 'local' && !k.finished;
  const cmd = isLocallyDriven ? C.input(k.slot)
    : rivalInput(k, { dt, clock: race.clock, leader: Math.max(...race.humans.map((k) => k.s)), powers: race.powers });
  k.powerPressed = cmd.power;
  k.aim = cmd.aim;
  // A rival briefly loses steering after a collision so it cannot immediately steer back into the other kart.
  if (k.driver === 'bot') cmd.side *= 1 - 0.85 * Math.min(1, Math.abs(k.knockback) / 5);
  if (k.finished) cmd.rhythm = 0.6;
  const throttle = k.accelerating = !cmd.brake && cmd.throttle;
  k.steering += (cmd.side - k.steering) * smooth(14, dt);
  const drift = updateDriftBoost(k, q.k, dt, cmd.brake);
  if (k.local && drift?.level) S.sounds.driftLevel(DRIFT_NOTE.pitches[drift.level - 1], DRIFT_NOTE);
  if (k.local && drift?.released) S.sounds.driftBoost(DRIFT_WHOOSH);
  let max = poweredTopSpeed(k, k.turbo > 0, cmd.rhythm);
  const driftSpeed = driftBoostSpeed(k), driftWins = driftSpeed > max;
  const drive = throttle || driftWins;
  max = Math.max(max, driftSpeed);
  // Grass slows the kart. Turbo, comet, and giant powers carry it across grass at full speed for shortcuts.
  if (Math.abs(k.d) > P.ROAD_HALF_WIDTH + 1.2 && !(k.turbo > 0 || k.comet > 0 || k.giant > 0)) max *= 0.5;
  if (k.dizzy > 0) max = 9;
  if (k.stuck > 0) max = 8;
  if (k.squashed > 0) max = Math.min(max, 10);
  k.turbo = Math.max(0, k.turbo - dt);
  k.dizzy = Math.max(0, k.dizzy - dt);

  if (cmd.brake) k.v = Math.max(-10, k.v - 42 * dt);
  else if (drive && k.v <= max) {
    // Acceleration starts strong and tapers as the kart approaches top speed.
    const force = launchForce(k.hero) * (k.comet > 0 || k.giant > 0 ? 2.5 : 1);
    k.v = Math.min(max, k.v + (k.turbo > 0 ? 60 : driftWins ? DRIFT_BOOST_ACCELERATION : force * (max * 1.04 - k.v)) * dt);
  }
  else k.v += (drive ? max - k.v : -k.v) * smooth(drive ? 2.5 : 0.9, dt);
  if (k.stuck > 0) k.v = Math.min(k.v, 8);
  if (k.squashed > 0) k.v = Math.max(-10, Math.min(k.v, 10));

  if (isLocallyDriven) {
    // Free steering lets players point the kart anywhere, including the wrong way around the track.
    // The kart cannot turn while stopped, and steering reverses when backing up.
    const momentum = k.v / (Math.abs(k.v) + 5), force = cmd.throttle && k.v >= 0 ? Math.max(0.45, momentum) : momentum;
    const advance = k.v * Math.cos(k.a) / Math.max(0.4, 1 - q.k * k.d) * dt;
    k.d += k.v * Math.sin(k.a) * dt;
    k.s += advance;
    // The angle a is relative to the track. Subtracting track curvature keeps the kart pointed straight in the world.
    k.a += k.steering * force * STEERING_RATE * dt - q.k * advance;
    k.a = Math.atan2(Math.sin(k.a), Math.cos(k.a));
  } else {
    k.a += (cmd.side * 0.5 - k.a) * smooth(7, dt);
    k.d += k.v * Math.sin(k.a) * dt;
    k.s += k.v * Math.cos(k.a) / Math.max(0.4, 1 - q.k * k.d) * dt;
  }
  if (Math.abs(k.d) > P.limitAt(k.s, k.d)) {
    k.d = P.onTrack(k.s, k.d);
    // Scraping the wall costs little speed. A head-on hit nearly stops the kart.
    if (Math.sin(k.a) * k.v * k.d > 0) k.v *= 1 - Math.abs(Math.sin(k.a)) * smooth(6, dt);
  }
}

function countLaps(k, before, dt, crossings) {
  const lap = limit(Math.floor(k.s / P.LENGTH) + 1, 1, LAPS);
  if (lap > k.lap) {
    k.lap = lap;
    if (k.local) {
      if (lap === LAPS && k.driver === 'local') k.lastLapUntil = race.clock + 2;
      S.sounds[lap === LAPS ? 'lastLap' : 'lap']();
    }
  }
  if (!k.finished && k.s >= LAPS * P.LENGTH) {
    const ago = before < LAPS * P.LENGTH ? dt * (k.s - LAPS * P.LENGTH) / (k.s - before) : dt;
    crossings.push({ k, ago });
  }
}

export function giveTurbo(k, t) {
  if (k.dizzy > 0 || k.stuck > 0 || k.tumble > 0 || k.squashed > 0 || k.rocket > 0) return false;
  k.turbo = Math.max(k.turbo, t);
  return true;
}
