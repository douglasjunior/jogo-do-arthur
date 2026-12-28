import { onLanguageChange, t } from '../i18n/i18n.js';
import { HEROES, CHARACTERS } from '../heroes.js';
import { createKart } from '../kart/kart.js';
import { $, PLAYERS } from '../util.js';
import { duo, solo, needsController } from '../controls.js';
import { scene } from '../world/scene.js';
import { race } from '../race/state.js';
import { sounds } from '../sound/sound.js';
import { reset } from '../race/race.js';
import { isReady, preloadCharacters, createLoadingPlaceholder } from './preload.js';

// Save 'h' for hero or 'b' for bot together with the index so the choice survives
// renamed characters or newly added heroes.
const SLOTS = ['hero', 'hero2'], T = CHARACTERS.length;
function saveSelection(j) {
  const n = race.chosen[j];
  localStorage.setItem(SLOTS[j], n < HEROES.length ? `h${n}` : `b${n - HEROES.length}`);
}
function savedHero(j) {
  const [, kind, n] = /^([hb]?)(\d+)$/.exec(localStorage.getItem(SLOTS[j]) ?? '') ?? [];
  const i = Number(n) + (kind === 'b' ? HEROES.length : 0);
  return CHARACTERS[i] ? i : j;
}
race.chosen = [savedHero(0), savedHero(1)];

// Rating bars from 1 to 5.
const bar = (name, note) => `<span>${name}</span><i role="img" aria-label="${t('menu.rating', { rating: note })}">${[1, 2, 3, 4, 5].map((n) => `<b class="${n <= note ? 'full' : ''}"></b>`).join('')}</i>`;

// Player two's HTML IDs end in 2, such as prev2 and hero-name2.
const finished = (j) => (j ? '2' : '');
const loading = [createLoadingPlaceholder(), createLoadingPlaceholder()];
function putInShowcase(j) {
  const h = CHARACTERS[race.chosen[j]];
  if (race.showcases[j]) scene.remove(race.showcases[j].group);
  race.showcases[j] = isReady(h) ? createKart(h) : loading[j];
  scene.add(race.showcases[j].group);
}
// On each main-menu frame, replace the loading placeholder as soon as the kart is ready.
export function updateShowcase() {
  const onScreen = race.chosen.slice(0, race.showcases.length);
  preloadCharacters(onScreen);
  onScreen.forEach((n, j) => { if (race.showcases[j].loading && isReady(CHARACTERS[n])) putInShowcase(j); });
}
function showHero(j) {
  putInShowcase(j);
  showHeroText(j);
}
function showHeroText(j) {
  const h = CHARACTERS[race.chosen[j]];
  $(`hero-name${finished(j)}`).textContent = t(`heroes.${h.id}`);
  $(`ratings${finished(j)}`).innerHTML = bar(t('menu.speed'), h.speed) + bar(t('menu.acceleration'), h.acceleration);
}
// In duo or in a room, everyone must confirm before the track is chosen.
let readySet = [false, false];
const allReady = () => readySet.slice(0, PLAYERS).every(Boolean);
export const readyPlayers = () => readySet.slice(0, PLAYERS);
// Alone, the main button also confirms the player for the room.
function showMainButton() {
  const b = $('b-play'), yes = race.inRoom && readySet[0];
  b.textContent = yes ? t('menu.readyWaiting') : t('menu.ready');
  b.classList.toggle('yes', yes);
}
// One button says how this device is playing now and leads to the other ways.
export function showPlayersButton() {
  const b = $('b-players'), [icon, text] = race.inRoom ? ['globe', t('online.room')] : PLAYERS === 2 ? ['two', t('entry.duo')] : ['two', t('menu.playWithFriends')];
  b.querySelector('use').setAttribute('href', `#icon-${icon}`);
  b.querySelector('span').textContent = text;
  b.classList.toggle('active', race.inRoom || PLAYERS === 2);
}
function showReady(j) {
  if (!j) showMainButton();
  const b = $(`ready${finished(j)}`), key = duo.owners?.[j] === 'keyboard' ? t('keys.enter') : 'A';
  b.classList.toggle('yes', readySet[j]);
  if (needsController(j)) { b.textContent = t('menu.pressController'); return; }
  b.innerHTML = readySet[j] ? (readySet[1 - j] && !race.inRoom ? t('menu.readyCheck') : t('menu.readyWaiting')) : `${t('menu.readyPrompt')} <kbd>${key}</kbd>`;
}
onLanguageChange(() => {
  for (let j = 0; j < PLAYERS; j++) showHeroText(j);
  [0, 1].forEach(showReady);
  showPlayersButton();
});
function changeReady(j, yes) {
  readySet[j] = yes;
  [0, 1].forEach(showReady);
}
// Refresh the buttons on a frame when a controller or the room changes what they say.
let previousState = '';
export function updateReadyPlayers() {
  const state = [needsController(0), needsController(1), race.inRoom].join();
  if (state === previousState) return;
  previousState = state;
  [0, 1].forEach(showReady);
}
// Returns true once every player of this device has confirmed.
export function markReady(j) {
  changeReady(j, true);
  return allReady();
}
export function clearReady() {
  readySet = [false, false];
  [0, 1].forEach(showReady);
}

export function showShowcase() {
  clearReady();
  reset();
  race.showcases.forEach((v) => scene.remove(v.group));
  race.showcases = [];
  // The two players cannot choose the same character.
  if (race.chosen[0] === race.chosen[1]) race.chosen[1] = (race.chosen[1] + 1) % T;
  for (let j = 0; j < PLAYERS; j++) showHero(j);
}

export function goToMenu() {
  if (race.hasUpdate && !race.inRoom) return location.reload();
  race.state = 'menu';
  solo.controller = null; // At the main menu, any controller can navigate and join.
  document.body.classList.remove('racing');
  document.body.classList.add('in-menu');
  $('menu').hidden = false; $('finish').hidden = $('pause').hidden = true;
  $('huds').replaceChildren();
  $('countdown').hidden = true;
  showShowcase();
}

// A character taken by someone else in the room is only replaced here, so the saved favorite stays.
export function replaceHeroes(chosen) {
  chosen.forEach((n, j) => {
    if (race.chosen[j] === n) return;
    race.chosen[j] = n;
    showHero(j);
    changeReady(j, false);
  });
}

export function changeHero(n, j = 0) {
  const other = PLAYERS > 1 ? race.chosen[1 - j] : -1;
  do race.chosen[j] = (race.chosen[j] + n + T) % T; while (race.chosen[j] === other || race.taken.has(race.chosen[j]));
  saveSelection(j);
  showHero(j);
  sounds.hero(n);
  changeReady(j, false); // Changing character clears the player's confirmation.
}
