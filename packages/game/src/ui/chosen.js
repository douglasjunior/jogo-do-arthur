// The characters that the players of this device chose last.
import { CHARACTERS, HEROES } from '../heroes.js';
import { race } from '../race/state.js';

// Save 'h' for hero or 'b' for bot together with the index so the choice survives
// renamed characters or newly added heroes.
const SLOTS = ['hero', 'hero2'];
export function saveSelection(j) {
  const n = race.chosen[j];
  localStorage.setItem(SLOTS[j], n < HEROES.length ? `h${n}` : `b${n - HEROES.length}`);
}
function savedHero(j) {
  const [, kind, n] = /^([hb]?)(\d+)$/.exec(localStorage.getItem(SLOTS[j]) ?? '') ?? [];
  const i = Number(n) + (kind === 'b' ? HEROES.length : 0);
  return CHARACTERS[i] ? i : j;
}
race.chosen = [savedHero(0), savedHero(1)];
export const chosenHero = (j) => CHARACTERS[race.chosen[j]];
