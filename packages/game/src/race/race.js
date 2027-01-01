import { onLanguageChange, t } from '../i18n/i18n.js';
import { closeTopBar } from '../ui/top-bar.js';
import * as THREE from 'three';
import { HEROES } from '../heroes.js';
import * as P from '../world/track.js';
import { createKart } from '../kart/kart.js';
import * as C from '../controls.js';
import * as S from '../sound/sound.js';
import { $, KARTS, PLAYERS } from '../util.js';
import { release, clearPowerParticles } from '../world/particles.js';
import { createNameTag, removeNameTag } from '../ui/name-tag.js';
import { createMinimap } from '../ui/map.js';
import { openPodium, closePodium } from '../ui/podium.js';
import { openResults, closeResults, resultsOpen, openTable, tableOpen, dismissCupExit } from '../ui/results.js';
import { race } from './state.js';
import { scoreRace, startCup } from './cup.js';
import { chosenTrack, showTrack, worldReady } from '../world/scenery.js';
import { TRACKS } from '../world/tracks.js';
import { buildGrid, startPosition } from './grid.js';
import { raceNotice, wrongWay } from './notices.js';
import { moveKart } from './steering.js';
import { handleCollisions } from './collisions.js';
import { cancelInvalidDriftBoost } from './drift-boost.js';
import { assignRivalSkills } from './rivals.js';
import { prepareCountdown, stepCountdown } from './start-line.js';
import { newCamera, newMirror, resizeViewports } from './camera.js';
import { countRace } from '../analytics.js';
import { removeShowcases } from '../ui/menu.js';
import { hideRaceLoading, loadGrid, showRaceLoading } from '../ui/arrivals.js';

const ARRIVAL_DURATION = 5; // Seconds watching the kart after the race ends, before the results.
const RESULTS_DURATION = 12; // Seconds to show the results if no one presses anything.
let resultsUntil = 0;
const confettiPosition = new THREE.Vector3();

export function newKart(hero, id, { human = false, local = false, driver }) {
  const m = createKart(hero);
  // The driver marks who controls the kart: 'local', 'bot', or 'remote'.
  return { hero, m, id, human, local, driver, ...startPosition(id, P.ROAD_HALF_WIDTH), a: 0, steering: 0, v: 0, h: 0, turbo: 0, dizzy: 0, place: id + 1, finished: 0, time: 0, lap: 1, phase: id * 1.7,
    power: '', orbit: '', orbitCount: 0, drawUntil: 0, useDeadline: Infinity, uses: 0, goldenTurboUntil: 0, stuck: 0, tumble: 0, protectedUntil: 0,
    giant: 0, squashed: 0, recoveryTimer: 0, comet: 0, rocket: 0, shield: 0, celebration: 0, knockback: 0, collisions: new Map() };
}

export function reset() {
  closePodium();
  closeResults();
  race.powers.reset();
  race.effects.reset(true);
  clearPowerParticles();
  race.karts.forEach((k) => { removeNameTag(k); k.m.remove(); });
  race.karts = []; race.locals = []; race.humans = [];
}

// This device's players against rivals drawn from the characters nobody picked.
const localGrid = () => buildGrid(race.chosen.slice(0, PLAYERS).map((character, seat) => ({ character, seat, driver: 'local' })), HEROES.length, KARTS);

function labelNotice(k) {
  const { message } = k.notice.dataset;
  const label = k.notice.lastElementChild;
  const text = message ? t(`race.${message}`) : '';
  if (label.textContent !== text) label.textContent = text;
}

function updateNotice(k, dt) {
  const racing = race.state === 'racing';
  k.wrongWay = wrongWay(k.wrongWay, k, dt, racing);
  const message = racing ? raceNotice(k, race.clock) : '';
  if (message === k.notice.dataset.message) return;
  k.notice.dataset.message = message;
  k.notice.classList.toggle('right', k.wrongWay.turn === 'right');
  labelNotice(k);
}

function labelHud(k) {
  labelNotice(k);
  const tag = k.hud.querySelector('.player-tag');
  if (tag) tag.textContent = t('common.player', { player: k.slot + 1 });
  k.hud.querySelector('.arrival h2').textContent = t('race.finished');
}

onLanguageChange(() => {
  race.locals.forEach(labelHud);
  $('live-ranking')?.setAttribute('aria-label', t('race.ranking'));
});

const cupTrack = (cup) => TRACKS.findIndex(({ id }) => id === cup.tracks[cup.index]);
let waitingGrid = null;

export function dropWaitingGrid() {
  const waiting = waitingGrid !== null;
  waitingGrid = null;
  return waiting;
}

export function prepareRace(selection) {
  const grid = selection?.entrants ?? localGrid();
  race.cup = selection ? startCup(selection, grid) : null;
  waitForGrid(grid);
}

function waitForGrid(grid) {
  waitingGrid = grid;
  closeResults();
  race.state = 'loading';
  startWhenReady();
}
export function startWhenReady() {
  if (!waitingGrid || race.state !== 'loading' || race.pending) return;
  const track = race.cup ? cupTrack(race.cup) : chosenTrack();
  const world = worldReady(track), heroes = loadHeroes(waitingGrid);
  showRaceLoading((heroes + world) / 2);
  if (!world || heroes < 1) return;
  const grid = waitingGrid;
  dropWaitingGrid();
  showTrack(track);
  hideRaceLoading();
  startRace(grid);
}
export const loadHeroes = (grid) => loadGrid(grid.map(({ character }) => HEROES[character]));

// The grid lists the karts by id. The driver of each is as in newKart, and people have a seat on their device.
export function startRace(grid) {
  if (race.hasUpdate && !race.inRoom) return location.reload();
  S.startSound();
  C.keepHeldAccelerators();
  removeShowcases();
  reset();
  $('huds').replaceChildren();
  for (const { id, character, bot, seat, number, driver = 'bot' } of grid) {
    const local = driver === 'local', k = newKart(HEROES[character], id, { human: !bot, local, driver });
    race.karts.push(k);
    if (number !== undefined) k.number = number;
    if (!local) continue;
    k.slot = seat;
    k.camera = newCamera();
    k.mirror = PLAYERS === 1 ? newMirror() : null;
    if (PLAYERS > 1 && !race.online) createNameTag(k);
    k.hud = document.createElement('div');
    k.hud.className = 'hud';
    k.hud.innerHTML = '<div class="place"></div><div class="info">' + (PLAYERS > 1 ? '<span class="player-tag"></span>' : '') + '<span class="lap"></span></div><div class="power" role="img"></div><div class="danger" role="img" hidden></div><div class="arrival"><h2></h2><p role="status"></p></div>' + (k.mirror ? '<div class="mirror" aria-hidden="true"></div>' : '');
    [, , k.powerIcon, k.danger] = k.hud.children;
    k.arrivalPlace = k.hud.querySelector('.arrival p');
    k.notice = document.createElement('div');
    k.notice.className = 'race-notice';
    k.notice.dataset.message = '';
    k.notice.setAttribute('role', 'status');
    k.notice.innerHTML = `<svg aria-hidden="true" viewBox="0 0 64 64">
      <path d="M58 55H44V25a9 9 0 0 0-18 0v9h10L19 57 2 34h10v-9a23 23 0 0 1 46 0Z"/>
    </svg><span></span>`;
    k.hud.append(k.notice);
    labelHud(k);
    k.powerIcon.setAttribute('aria-label', t('race.noPower'));
    race.locals[seat] = k;
  }
  for (const k of race.locals) $('huds').append(k.hud);
  race.humans = race.karts.filter((k) => k.human);
  if (race.online) {
    for (const k of race.humans) {
      if (!k.local || PLAYERS > 1) createNameTag(k);
    }
    const ranking = document.createElement('ol');
    ranking.className = 'player-list';
    ranking.id = 'live-ranking';
    ranking.setAttribute('aria-label', t('race.ranking'));
    $('huds').append(ranking);
  }
  // In duo, the players share one minimap in the middle of the screen.
  race.minimap = createMinimap(PLAYERS > 1 ? $('huds') : race.locals[0].hud, race.karts, race.locals);
  assignRivalSkills(race.karts);
  race.powers.prepareReset();
  race.effects.draw(race.powers, 0, false);
  race.standings = null;
  race.finishCount = 0; race.clock = 0; race.state = 'countdown';
  prepareCountdown();
  $('menu').hidden = $('finish').hidden = $('pause').hidden = true;
  document.body.classList.remove('in-menu');
  document.body.classList.add('racing');
  closeTopBar();
  resizeViewports();
  countRace();
}

export const isPaused = () => race.state === 'paused' || !!race.online?.paused;

export function pause(force) {
  if (race.online) return pauseOnline(force);
  if (race.state === 'paused' && !force) { race.state = race.before; $('pause').hidden = true; C.keepHeldAccelerators(); }
  else if (race.state === 'racing' || race.state === 'countdown') { race.before = race.state; race.state = 'paused'; $('pause').hidden = false; }
  race.effects.showTouch(race.locals[0], race.state === 'racing');
}

// The other players keep racing, so only the panel opens while a bot drives.
function pauseOnline(force) {
  if (race.online.frozen || (race.state !== 'racing' && race.state !== 'countdown')) return;
  const on = force || !race.online.paused;
  race.online.pause(on);
  $('pause').hidden = !on;
  if (!on) C.keepHeldAccelerators();
}

function finish(k) {
  if (k.local) S.sounds[k.finished <= 3 ? 'finished' : 'sadFinish']();
  if (race.online || race.humans.some((k) => !k.finished)) return; // Online, the host decides when the race ends.
  race.state = 'finished';
  race.resultsDelay = ARRIVAL_DURATION;
}

// Show the finish times before the trophy and podium.
export function showRaceTimes() {
  race.standings = race.online?.order ?? [...race.karts].sort((a, b) => a.place - b.place);
  race.resultsDelay = RESULTS_DURATION;
  if (race.online) resultsUntil = performance.now() + RESULTS_DURATION * 1000;
  openResults(race.standings, race.clock - race.greenLightAt);
}

export function openRacePodium() {
  if (race.state !== 'finished') return;
  race.standings ??= race.online.order;
  closeResults();
  race.state = 'podium';
  document.body.classList.remove('racing');
  // The podium stands on the track, where the karts would run through it.
  for (const k of race.karts) {
    k.m.group.enabled = false;
    removeNameTag(k);
  }
  openPodium(race.standings, race.locals.map((k) => race.standings.indexOf(k) + 1));
}
export function advanceResults() {
  if (race.cup) {
    const { table, next } = scoreRace(race.cup, race.standings.map((k) => k.id));
    if (!tableOpen()) {
      openTable(race.cup, table, next?.tracks[next.index]);
      if (next) worldReady(cupTrack(next));
    } else if (next) {
      if (race.online) return next;
      race.cup = next;
      waitForGrid(next.entrants);
    } else {
      race.standings = table.map(({ id }) => race.karts[id]);
      openRacePodium();
    }
    return;
  }
  if (!race.online) race.resultsDelay = 0;
  else if (resultsOpen()) resultsUntil = 0;
}

// Seconds that bring the countdown to the shared green light, or null while a device is still getting ready.
function onlineCountdownStep() {
  const untilGreen = race.online.untilGreen();
  return untilGreen === null ? null : Math.max(0, race.countdown - untilGreen - race.online.lag);
}

// The host sends the final order, which may include karts that never crossed the line.
export function finishOnline() {
  dismissCupExit();
  race.state = 'finished';
  race.resultsDelay = ARRIVAL_DURATION;
  race.online.pause(false);
  $('pause').hidden = true;
}

export function step(dt, roomHost = false) {
  if (race.state === 'paused' || race.state === 'loading') return;
  race.clock += dt;
  const countdownStep = race.online ? onlineCountdownStep() : dt;
  if (['countdown', 'racing'].includes(race.state) && countdownStep !== null && stepCountdown(countdownStep)) { race.state = 'racing'; race.greenLightAt = race.clock; }
  if (race.state === 'racing' || race.state === 'finished') {
    race.powers.beforeMove(dt);
    const crossings = [];
    race.karts.forEach((k) => { if (k.driver === 'remote') race.online.moveRemote(k, dt); else moveKart(k, dt, crossings); });
    for (const { k, ago } of crossings.sort((a, b) => b.ago - a.ago)) {
      if (race.online) race.online.crossed(k, ago);
      else {
        k.finished = ++race.finishCount;
        k.time = race.clock - race.greenLightAt - ago;
      }
      if (k.human && k.finished) finish(k);
    }
    handleCollisions(dt);
    // Online, karts keep rolling after the end but the final order no longer changes.
    (race.online?.order ?? [...race.karts].sort((a, b) => (a.finished || 99) - (b.finished || 99) || b.s - a.s)).forEach((k, i) => { k.place = i + 1; });
    if (race.state === 'finished' && Math.random() < 0.3)
      race.locals.filter((k) => k.place <= 3).forEach((k) => {
        confettiPosition.copy(k.m.position); confettiPosition.y += 7;
        release(confettiPosition, [0xff6b81, 0xffd23f, 0x4cc3ff, 0x58c322][Math.floor(Math.random() * 4)], 5, 14, 1.6);
      });
  }
  if (race.state === 'finished') {
    if (!race.standings || (!race.online && !race.cup)) {
      if ((race.resultsDelay -= dt) <= 0) {
        if (race.standings) openRacePodium();
        else showRaceTimes();
      }
    } else if (race.online && roomHost && performance.now() >= resultsUntil && !tableOpen()) {
      if (race.cup) advanceResults();
      else openRacePodium();
    }
  }
  if (race.state !== 'menu' && race.state !== 'podium') {
    const inMotion = race.state === 'racing' || race.state === 'finished';
    race.powers.step(dt, inMotion);
    if (inMotion) race.karts.forEach(cancelInvalidDriftBoost);
    if (race.state === 'racing') race.online?.powerInput();
    for (const k of race.locals) updateNotice(k, dt);
    race.effects.draw(race.powers, dt, inMotion);
    race.effects.showTouch(race.locals[0], race.state === 'racing');
  }
}
