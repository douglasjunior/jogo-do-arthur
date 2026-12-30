// The characters that the players of this device chose last.
import { HEROES } from '../heroes.js';
import { race } from '../race/state.js';

const SLOTS = ['hero', 'hero2'];
export function saveSelection(j) {
  localStorage.setItem(SLOTS[j], `h${race.chosen[j]}`);
}
function savedHero(j) {
  const i = Number(/^h(\d+)$/.exec(localStorage.getItem(SLOTS[j]))?.[1]);
  return HEROES[i] ? i : j;
}
race.chosen = [savedHero(0), savedHero(1)];
export const chosenHero = (j) => HEROES[race.chosen[j]];
