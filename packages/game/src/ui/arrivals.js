// A hero is downloaded only when it is needed: when someone chooses it, when its face appears in a room, or when it is about to race.
// A portrait draws the hero for the first time, so whoever has one appears in a race without a hitch.
import { HEROES } from '../heroes.js';
import { heroIsHere, loadHero } from '../kart/kart.js';
import { $, showLoaded } from '../util.js';
import { race } from '../race/state.js';
import { buildPortrait, hasPortrait } from './portrait.js';
import { closeHelp, helpOpen } from './help.js';
import { closeOptions, optionsOpen } from './options.js';

const curtain = $('race-loading');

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

// The bar covers the screen until the race can start, and no button works behind it.
export function showRaceLoading(part) {
  if (optionsOpen()) {
    closeOptions();
    if (helpOpen()) closeHelp();
  }
  curtain.hidden = false;
  showLoaded(curtain, part);
}
export const hideRaceLoading = () => { curtain.hidden = true; };
export const raceLoading = () => !curtain.hidden;
