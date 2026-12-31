import { onLanguageChange, t } from '../i18n/i18n.js';
import * as pc from 'playcanvas';
import { HEROES } from '../heroes.js';
import { createKart, heroIsHere, loadHero } from '../kart/kart.js';
import { $, PLAYERS } from '../util.js';
import { duo, solo, needsController } from '../controls.js';
import { viewLayer } from '../draw/screen.js';
import { race } from '../race/state.js';
import { sounds } from '../sound/sound.js';
import { showTrack } from '../world/scenery.js';
import { current } from '../world/track.js';
import { reset } from '../race/race.js';
import { celebrate } from '../race/animation.js';
import { CELEBRATION_DURATION } from '../powers/transformations.js';
import { hideRaceLoading } from './arrivals.js';
import { chosenHero, saveSelection } from './chosen.js';

const T = HEROES.length;
// Rating bars from 1 to 5.
const bar = (name, note) => `<span>${name}</span><i role="img" aria-label="${t('menu.rating', { rating: note })}">${[1, 2, 3, 4, 5].map((n) => `<b class="${n <= note ? 'full' : ''}"></b>`).join('')}</i>`;

// Player two's HTML IDs end in 2, such as prev2 and hero-name2.
const finished = (j) => (j ? '2' : '');
// In duo, each player's half of the screen only shows their own kart.
// While the hero downloads, a wheel turns in its place.
const nobody = () => ({ group: new pc.Entity(), flag() {}, celebrate() {}, remove() {} });
function putInShowcase(j) {
  const hero = chosenHero(j), here = heroIsHere(hero), place = here ? createKart(hero, { layers: [viewLayer(j)] }) : nobody();
  race.showcases[j]?.remove();
  race.showcases[j] = place;
  $(`hero-loading${finished(j)}`).classList.toggle('show', !here);
  if (!here) loadHero(hero).then(() => {
    if (race.showcases[j] !== place) return;
    putInShowcase(j);
    if (readySet[j]) cheerForHero(j);
  });
}
function showHero(j) {
  putInShowcase(j);
  showHeroText(j);
}
function showHeroText(j) {
  const h = chosenHero(j);
  $(`hero-name${finished(j)}`).textContent = t(`heroes.${h.id}`);
  $(`ratings${finished(j)}`).innerHTML = bar(t('menu.speed'), h.speed) + bar(t('menu.acceleration'), h.acceleration);
}
// Each seat confirms independently, including when its hero is still downloading.
const readySet = [false, false];
// A hero who was just chosen celebrates with voice and arm, and only then counts as ready, so that the next screen waits.
const cheers = [null, null];
export const readyPlayers = () => readySet.slice(0, PLAYERS).map((yes, j) => yes && heroIsHere(chosenHero(j)) && !cheers[j]);
export const allReady = () => readyPlayers().every(Boolean);
const TURN_SPEED = 0.7, FACING_SPEED = 9; // Radians per second, and how fast a kart comes to face the player.
export function updateShowcases(dt) {
  cheers.forEach((cheer, j) => {
    if (!cheer) { race.showcaseTurns[j] = (race.showcaseTurns[j] + TURN_SPEED * dt) % (2 * Math.PI); return; }
    // From behind or from the side, the body would hide the arm.
    const turned = race.showcaseTurns[j], front = turned > Math.PI ? 2 * Math.PI : 0;
    race.showcaseTurns[j] += (front - turned) * (1 - Math.exp(-FACING_SPEED * dt));
    cheer.passed += dt;
    const left = cheer.length - cheer.passed;
    celebrate(race.showcases[j], cheer.passed, left);
    if (left <= 0) cheers[j] = null;
  });
}
let readyCountdown = null;
const withCountdown = (text, j) => readyCountdown === null || readySet[j] ? text : `${text} · ${readyCountdown}`;

export function showReadyCountdown(seconds) {
  if (readyCountdown === seconds) return;
  readyCountdown = seconds;
  renderReadyCountdown();
  [0, 1].forEach(showReady);
}

function renderReadyCountdown() {
  const count = $('room-ready-countdown');
  count.hidden = readyCountdown === null;
  if (count.hidden) return;
  count.textContent = readyCountdown;
  count.setAttribute('aria-label', t('menu.readyCountdown', { seconds: readyCountdown }));
}

// Alone, the main button also confirms the player for the room.
function showMainButton() {
  const b = $('b-play'), yes = race.inRoom && readySet[0];
  b.textContent = yes ? t('menu.readyWaiting') : withCountdown(t('menu.ready'), 0);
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
  if (needsController(j)) { b.textContent = withCountdown(t('menu.pressController'), j); return; }
  b.innerHTML = readySet[j] ? (readySet[1 - j] && !race.inRoom ? t('menu.readyCheck') : t('menu.readyWaiting')) : `${withCountdown(t('menu.readyPrompt'), j)} <kbd>${key}</kbd>`;
}
onLanguageChange(() => {
  for (let j = 0; j < PLAYERS; j++) showHeroText(j);
  [0, 1].forEach(showReady);
  renderReadyCountdown();
  showPlayersButton();
});
function changeReady(j, yes) {
  readySet[j] = yes;
  if (cheers[j]) celebrate(race.showcases[j], 0, 0); // The arm goes back to the wheel.
  cheers[j] = null;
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
export function markReady(j) {
  if (race.state !== 'menu' || race.pending || readySet[j]) return;
  changeReady(j, true);
  if (heroIsHere(chosenHero(j))) cheerForHero(j);
}
function cheerForHero(j) {
  cheers[j] = { passed: 0, length: Math.max(CELEBRATION_DURATION, sounds.chosen(chosenHero(j)) ?? 0) };
}
export function clearReady() {
  [0, 1].forEach((j) => changeReady(j, false));
}

export function removeShowcases() {
  clearReady();
  race.showcases.forEach((v) => v.remove());
  race.showcases = [];
}

export function showShowcase() {
  removeShowcases();
  reset();
  // The two players cannot choose the same character.
  if (race.chosen[0] === race.chosen[1]) race.chosen[1] = (race.chosen[1] + 1) % T;
  for (let j = 0; j < PLAYERS; j++) showHero(j);
}

export function goToMenu() {
  if (race.cup) {
    showTrack(current); // Drop any next world that the table requested.
    race.cup = null;
  }
  if (race.hasUpdate && !race.inRoom) return location.reload();
  race.state = 'menu';
  hideRaceLoading();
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
  if (race.state !== 'menu' || race.pending) return;
  const other = PLAYERS > 1 ? race.chosen[1 - j] : -1;
  do race.chosen[j] = (race.chosen[j] + n + T) % T; while (race.chosen[j] === other || race.taken.has(race.chosen[j]));
  saveSelection(j);
  showHero(j);
  sounds.hero(n);
  changeReady(j, false); // Changing character clears the player's confirmation.
}
