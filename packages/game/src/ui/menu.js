import { HEROES, CHARACTERS } from '../heroes.js';
import { createKart } from '../kart/kart.js';
import { $, PLAYERS } from '../util.js';
import { duo, solo, needsController } from '../controls.js';
import { scene } from '../world/scene.js';
import { race } from '../race/state.js';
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
const bar = (name, note) => `<span>${name}</span><i role="img" aria-label="${note} de 5">${[1, 2, 3, 4, 5].map((n) => `<b class="${n <= note ? 'full' : ''}"></b>`).join('')}</i>`;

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
  const h = CHARACTERS[race.chosen[j]];
  putInShowcase(j);
  $(`hero-name${finished(j)}`).textContent = h.name;
  $(`ratings${finished(j)}`).innerHTML = bar('Velocidade final', h.speed) + bar('Arrancada', h.acceleration);
}
// In duo, both players must confirm before the race can start.
let readySet = [false, false];
function showReady(j) {
  const b = $(`ready${finished(j)}`), key = duo.owners?.[j] === 'keyboard' ? 'Enter' : 'A';
  b.classList.toggle('yes', readySet[j]);
  if (needsController(j)) { b.textContent = 'Aperte um botão no controle'; return; }
  b.innerHTML = readySet[j] ? (readySet[1 - j] ? '✓ Pronto!' : '✓ Pronto! Esperando…') : `Pronto? <kbd>${key}</kbd>`;
}
function changeReady(j, yes) {
  readySet[j] = yes;
  [0, 1].forEach(showReady);
}
// Refresh the buttons on a frame when a controller appears or disappears.
let previousMissing = '';
export function updateReadyPlayers() {
  const missingFlags = [0, 1].map(needsController).join();
  if (missingFlags === previousMissing) return;
  previousMissing = missingFlags;
  [0, 1].forEach(showReady);
}
// Returns true once both players have confirmed.
export function markReady(j) {
  changeReady(j, true);
  return readySet.every(Boolean);
}

export function showShowcase() {
  readySet = [false, false];
  [0, 1].forEach(showReady);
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

export function changeHero(n, j = 0) {
  const other = PLAYERS > 1 ? race.chosen[1 - j] : -1;
  do race.chosen[j] = (race.chosen[j] + n + T) % T; while (race.chosen[j] === other);
  saveSelection(j);
  showHero(j);
  changeReady(j, false); // Changing character clears the player's confirmation.
}
