import { TRANSFORMATION_DURATION, CELEBRATION_DURATION, RECOVERY, clearOrbit, slowForSquash, stopForTumble, stepTumble } from './transformations.js';
import { SHIELD_DURATION } from './shield.js';
import { ROCKET_DURATION } from './rocket.js';

export const DURATIONS = {
  stuck: 1.8, tumble: null, giant: TRANSFORMATION_DURATION, squashed: 2, recoveryTimer: RECOVERY,
  comet: TRANSFORMATION_DURATION, rocket: ROCKET_DURATION, shield: SHIELD_DURATION, celebration: CELEBRATION_DURATION,
};

export function applyInventory(k, status) {
  const { power, uses, drawUntil, goldenTurboUntil, orbit, orbitCount, orbitStartedAt } = status;
  Object.assign(k, { power, uses, drawUntil, goldenTurboUntil, orbit, orbitCount, orbitStartedAt });
  if (k.finished && orbitCount) clearOrbit(k);
}

// The same hit appears in many samples. Allow for rounding of the remaining fraction of a second.
export function followStatus(k, status, time, hits) {
  const tumbling = k.tumble > 0;
  for (const key of Object.keys(DURATIONS)) k[key] = Math.max(0, status[key] - time);
  if (k.tumble) {
    k.tumble = Math.min(1, k.tumble / k.jump.duration);
    stepTumble(k, 0);
  } else if (tumbling) k.h = 0;
  if (status.squashed && !k.squashed) k.recoveryTimer = Math.max(0, status.squashed + RECOVERY - time);
  if (k.power === 'goldenTurbo' && k.goldenTurboUntil && k.goldenTurboUntil <= time) k.power = '';
  if (!k.local) return;
  if (k.rocket) k.turbo = k.dizzy = 0;
  if (k.giant || k.comet) k.dizzy = 0;
  if (k.tumble && status.tumble > hits.tumble + 0.001) {
    hits.tumble = status.tumble;
    stopForTumble(k);
  }
  if (k.squashed && status.squashed > hits.squashed + 0.001) {
    hits.squashed = status.squashed;
    slowForSquash(k);
  }
}
