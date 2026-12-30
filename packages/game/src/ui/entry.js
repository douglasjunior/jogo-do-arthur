// The first window asks how the players want to play and leads to the right place. It appears
// by itself only on the first visit, to keep the way to a race short. The button at the top of the hero menu opens it again.
import { $, PLAYERS } from '../util.js';
import { chooseSolo, openDuo } from './duo.js';
import { openOnline } from './online.js';
import { race } from '../race/state.js';

const SEEN = 'mode-chosen';
// Once a mode was chosen, the players can also just go back to the heroes.
let dismissable = !!localStorage.getItem(SEEN);

export const entryOpen = () => !$('entry').hidden;
export const entryMain = () => $(PLAYERS === 2 ? 'b-mode-duo' : 'b-mode-solo');
export function openFirstEntry() {
  if (!dismissable) openEntry();
}
function openEntry() {
  entryMain().classList.add('entry-main');
  $('entry').hidden = false;
  document.body.classList.add('choosing-mode');
}
function closeEntry() {
  dismissable = true;
  localStorage.setItem(SEEN, '1');
  $('entry').hidden = true;
  $('entry').querySelector('.entry-main')?.classList.remove('entry-main');
  document.body.classList.remove('choosing-mode');
}
export function dismissEntry() {
  if (dismissable) closeEntry();
}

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
