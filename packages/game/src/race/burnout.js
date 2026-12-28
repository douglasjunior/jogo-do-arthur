// Holding the accelerator before the green light spins the back wheels in place, with smoke and a squeal.
// It is only for show: the kart stays where it is, and the launch boost follows its own rule.
import * as C from '../controls.js';
import { smooth } from '../util.js';
import { race } from './state.js';

export const SPIN = 34; // Meters per second at the surface of the tires, at full force.
const START_RATE = 7, FADE_RATE = 3; // The tires take a moment to grip after the light turns green.

const levels = new WeakMap(); // By kart, from 0 to 1.
export const burnoutOf = (k) => levels.get(k) ?? 0;

function isBurning(k) {
  if (race.state !== 'countdown') return false;
  if (k.driver === 'remote') return race.online.burnsOut(k);
  return k.driver === 'local' && C.input(k.slot).throttle;
}

export function updateBurnout(k, dt) {
  k.burnout = isBurning(k); // The other devices are told about it.
  const level = burnoutOf(k), next = level + (k.burnout - level) * smooth(k.burnout ? START_RATE : FADE_RATE, dt);
  levels.set(k, next < 0.02 ? 0 : next);
  return burnoutOf(k);
}
