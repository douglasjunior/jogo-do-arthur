// Heroes are downloaded little by little while people choose, starting with the neighbors of the chosen ones.
// A portrait draws the hero for the first time, so whoever has one appears in a race without a hitch.
import { CHARACTERS } from '../heroes.js';
import { heroIsHere, loadHero } from '../kart/kart.js';
import { race } from '../race/state.js';
import { $ } from '../util.js';
import { buildPortrait, hasPortrait } from './portrait.js';

const curtain = $('race-loading'), bar = curtain.querySelector('.loading-bar');
let next = null;

// One portrait per frame. Returns whether there was one to draw.
function drawPortrait(heroes) {
  const hero = heroes.find((h) => heroIsHere(h) && !hasPortrait(h));
  if (hero) buildPortrait(hero);
  return !!hero;
}
const stepsFrom = (i, j) => { const d = Math.abs(i - j); return Math.min(d, CHARACTERS.length - d); };
const nearness = (hero) => Math.min(...race.chosen.map((n) => stepsFrom(n, CHARACTERS.indexOf(hero))));

// Runs on each frame of the menu.
export function bringHeroes() {
  if (drawPortrait(CHARACTERS) || (next && !heroIsHere(next))) return;
  [next = null] = CHARACTERS.filter((h) => !heroIsHere(h)).sort((a, b) => nearness(a) - nearness(b));
  if (next) loadHero(next);
}

// Runs on each frame before a race, which only starts when it returns true. A bar covers the screen until then.
export function gridIsHere(heroes) {
  heroes.forEach(loadHero);
  drawPortrait(heroes);
  const ready = heroes.filter(hasPortrait).length;
  curtain.hidden = ready === heroes.length;
  bar.style.setProperty('--loaded', ready / heroes.length);
  return curtain.hidden;
}
export const hideRaceLoading = () => { curtain.hidden = true; };
