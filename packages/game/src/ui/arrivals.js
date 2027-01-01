// A hero is downloaded only when it is needed: when someone chooses it, when its face appears in a room, or when it is about to race.
// A portrait draws the hero for the first time, so whoever has one appears in a race without a hitch.
import { onLanguageChange, t } from '../i18n/i18n.js';
import { HEROES } from '../heroes.js';
import { heroIsHere, loadHero } from '../kart/kart.js';
import { $, showLoaded } from '../util.js';
import { race } from '../race/state.js';
import { buildPortrait, hasPortrait } from './portrait.js';
import { closeHelp, helpOpen } from './help.js';
import { closeOptions, optionsOpen } from './options.js';

const curtain = $('race-loading'), status = $('race-loading-status'), back = $('b-loading-back');
const STALL_MS = 8000;
let progress, waiting, changedAt, message;
const labelStatus = () => { if (message) status.textContent = t(message); };
onLanguageChange(labelStatus);

// One portrait per frame.
function drawPortrait(heroes) {
  const hero = heroes.find((h) => heroIsHere(h) && !hasPortrait(h));
  if (hero) buildPortrait(hero);
}

// Runs on each frame of the menu. Only a room shows faces there, and taking the photo makes a tablet wait for its graphics chip.
export function drawArrivals() {
  if (race.inRoom) drawPortrait(HEROES);
}

// Runs on each frame before a race. It downloads the missing heroes and says how many of them are here, from 0 to 1.
export function loadGrid(heroes) {
  heroes.forEach(loadHero);
  drawPortrait(heroes);
  return heroes.filter(hasPortrait).length / heroes.length;
}

// A brief pause in progress is normal while the device draws the world.
export function showRaceLoading(part, waitingForPlayers = false) {
  if (optionsOpen()) closeOptions();
  if (helpOpen()) closeHelp();
  const now = performance.now();
  if (curtain.hidden || part !== progress || waitingForPlayers !== waiting) {
    changedAt = now;
    progress = part;
    waiting = waitingForPlayers;
    showLoaded(curtain, part);
  }
  curtain.hidden = false;
  const stalled = now - changedAt >= STALL_MS;
  const key = stalled ? (waitingForPlayers ? 'loading.waiting' : 'loading.slow') : null;
  if (key !== message) {
    message = key;
    labelStatus();
  }
  status.hidden = !stalled;
  back.hidden = !stalled || race.inRoom;
}
export function hideRaceLoading() {
  curtain.hidden = status.hidden = back.hidden = true;
  message = null;
}
export const raceLoading = () => !curtain.hidden;
export const canLeaveLoading = () => raceLoading() && !back.hidden;
