// The first window asks how the players want to play and leads to the right place. It appears
// by itself only on the first visit, to keep the way to a race short. The button at the top of the hero menu opens it again.
import { $, PLAYERS } from '../util.js';
import { chooseSolo, openDuo } from './duo.js';
import { openOnline } from './online.js';
import { race } from '../race/state.js';

const MODES = ['b-mode-solo', 'b-mode-duo', 'b-mode-online'];
const SEEN = 'mode-chosen';
let selected = 0;
// Once a mode was chosen, the players can also just go back to the heroes.
let dismissable = !!localStorage.getItem(SEEN);

export const entryOpen = () => !$('entry').hidden;
function select(index) {
  selected = index;
  MODES.forEach((id, i) => $(id).classList.toggle('selected', i === index));
}
export function openFirstEntry() {
  if (!dismissable) openEntry();
}
function openEntry() {
  select(PLAYERS === 2 ? 1 : 0); // After a reload, the players of the last visit are the likely ones.
  $('entry').hidden = false;
  document.body.classList.add('choosing-mode');
}
function closeEntry() {
  dismissable = true;
  localStorage.setItem(SEEN, '1');
  $('entry').hidden = true;
  document.body.classList.remove('choosing-mode');
}
export function dismissEntry() {
  if (dismissable) closeEntry();
}
export const changeMode = (side) => select((selected + side + MODES.length) % MODES.length);
export const confirmMode = () => $(MODES[selected]).click();

export function initEntry() {
  $('b-mode-solo').onclick = () => {
    closeEntry();
    if (PLAYERS === 2) chooseSolo();
  };
  $('b-mode-duo').onclick = () => {
    closeEntry();
    openDuo((decided) => { if (!decided) openEntry(); });
  };
  $('b-mode-online').onclick = () => {
    closeEntry();
    openOnline(openEntry);
  };
  $('b-players').onclick = () => {
    if (race.inRoom) return openOnline();
    openEntry();
  };
}
