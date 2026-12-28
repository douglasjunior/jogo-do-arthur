// Start lights, countdown, and a launch boost for accelerating just as the light turns green.
import { number, onLanguageChange, t } from '../i18n/i18n.js';
import * as C from '../controls.js';
import * as S from '../sound/sound.js';
import { $ } from '../util.js';
import { race } from './state.js';
import { giveTurbo } from './steering.js';
import { distanceToPlayers } from '../sound/distance.js';

const DURATION = 3.6;
const BEFORE = 0.3, AFTER = 0.4; // How early or late a press can be and still count.
const MIN_THROTTLE_RELEASE = 0.5; // The accelerator must be released first so holding it down cannot trigger the boost.
const LAUNCH_BOOST = 0.6;
const LIGHTS = { 3: 'red', 2: 'red yellow', 1: 'yellow', 0: 'green' };

const boosted = new Set(); // Rivals whose launch boost was already heard.

let displayed = 3;
function showNumber() {
  $('number').textContent = displayed ? number(displayed) : t('race.go');
}
onLanguageChange(showNumber);

function show(n) {
  $('countdown').hidden = false;
  $('start-lights').className = LIGHTS[n];
  displayed = n;
  showNumber();
}

export function prepareCountdown() {
  boosted.clear();
  race.countdown = DURATION; // Seconds until green. Negative after the light changes.
  race.locals.forEach((k) => { k.throttleHeld = k.gotLaunchBoost = false; k.releasedAt = Infinity; k.throttlePressedAt = Infinity; });
  show(3);
}

function canBoostAtStart(k) {
  const throttleDown = C.input(k.slot).throttle, now = race.countdown;
  if (throttleDown && !k.throttleHeld) k.throttlePressedAt = k.releasedAt - now >= MIN_THROTTLE_RELEASE ? now : Infinity;
  if (!throttleDown && k.throttleHeld) k.releasedAt = now;
  k.throttleHeld = throttleDown;
  return throttleDown && k.throttlePressedAt <= BEFORE;
}

function launchFromStart(k) {
  if (!giveTurbo(k, LAUNCH_BOOST)) return false;
  if (k.local) S.sounds.turbo();
  return true;
}

// No box is within reach this early, so a turbo here is a launch boost, on any device.
// Several boosts at once play as one, from the closest kart.
function hearRivalBoosts() {
  const rivals = race.karts.filter((k) => !k.local && k.turbo > 0 && !boosted.has(k.id));
  if (!rivals.length) return;
  for (const k of rivals) boosted.add(k.id);
  const distance = (k) => distanceToPlayers(race.locals, k);
  S.playFrom(race.locals, rivals.reduce((a, b) => (distance(b) < distance(a) ? b : a)), 'turbo');
}

// Returns true on the frame the light turns green.
export function stepCountdown(dt) {
  if (race.countdown <= -0.8) return false;
  const before = Math.ceil(race.countdown);
  race.countdown -= dt;
  const n = Math.max(0, Math.ceil(race.countdown)), green = before > 0 && n === 0;
  if (n !== before && n > 0) S.sounds.count();
  if (green) {
    S.sounds.go();
    // Skilled rivals also get the launch boost occasionally.
    for (const k of race.karts) if (!k.human && k.driver !== 'remote' && Math.random() < 0.5 * k.skill) launchFromStart(k);
  }
  if (race.countdown > -AFTER)
    for (const k of race.locals)
      if (k.driver === 'local' && canBoostAtStart(k) && n === 0 && !k.gotLaunchBoost) k.gotLaunchBoost = launchFromStart(k);
  if (n === 0) hearRivalBoosts();
  if (race.countdown <= -0.8) $('countdown').hidden = true;
  else show(Math.min(3, n));
  return green;
}
