// A hero is downloaded only when it is needed: when someone chooses it, when its face appears in a room, or when it is about to race.
// A portrait draws the hero for the first time, so whoever has one appears in a race without a hitch.
import { CHARACTERS } from '../heroes.js';
import { heroIsHere, loadHero } from '../kart/kart.js';
import { $ } from '../util.js';
import { race } from '../race/state.js';
import { buildPortrait, hasPortrait } from './portrait.js';

const curtain = $('race-loading'), bar = curtain.querySelector('.loading-bar');

// One portrait per frame.
function drawPortrait(heroes) {
  const hero = heroes.find((h) => heroIsHere(h) && !hasPortrait(h));
  if (hero) buildPortrait(hero);
}

// Runs on each frame of the menu. Only a room shows faces there, and taking the photo makes a tablet wait for its graphics chip.
export function drawArrivals() {
  if (race.inRoom) drawPortrait(CHARACTERS);
}

// Runs on each frame before a race, which only starts when it returns true. It downloads the missing heroes
// behind a bar that covers the screen.
export function gridIsHere(heroes) {
  heroes.forEach(loadHero);
  drawPortrait(heroes);
  const ready = heroes.filter(hasPortrait).length;
  curtain.hidden = ready === heroes.length;
  bar.style.setProperty('--loaded', ready / heroes.length);
  return curtain.hidden;
}
export const hideRaceLoading = () => { curtain.hidden = true; };
