import * as THREE from 'three';
import { CHARACTERS } from '../heroes.js';
import * as P from '../world/track.js';
import { createKart } from '../kart/kart.js';
import * as C from '../controls.js';
import * as S from '../sound/sound.js';
import { $, RACERS, PLAYERS } from '../util.js';
import { scene } from '../world/scene.js';
import { release, clearPowerParticles } from '../world/particles.js';
import { createNameTag, removeNameTag } from '../ui/name-tag.js';
import { createMinimap } from '../ui/map.js';
import { openPodium, closePodium } from '../ui/podium.js';
import { openResults, closeResults } from '../ui/results.js';
import { race } from './state.js';
import { moveKart } from './steering.js';
import { handleCollisions } from './collisions.js';
import { assignRivalSkills } from './rivals.js';
import { prepareCountdown, stepCountdown } from './start-line.js';
import { resizeViewports } from './camera.js';

const RESULTS_DURATION = 12; // Seconds to show the results if no one presses anything.
const confettiPosition = new THREE.Vector3();

export function newKart(hero, id, { human, local, driver }) {
  const m = createKart(hero);
  scene.add(m.group);
  // The driver marks who controls the kart: 'local', 'bot', or 'remote'.
  return { hero, m, id, human, local, driver, s: -6 - id * 4, d: ((id % 3) - 1) * P.ROAD_HALF_WIDTH * 0.52, a: 0, steering: 0, v: 0, h: 0, turbo: 0, dizzy: 0, place: id + 1, finished: 0, time: 0, lap: 1, phase: id * 1.7,
    power: '', drawUntil: 0, useDeadline: Infinity, uses: 0, goldenTurboUntil: 0, stuck: 0, tumble: 0, protectedUntil: 0,
    giant: 0, squashed: 0, recoveryTimer: 0, comet: 0, rocket: 0, shield: 0, celebration: 0, knockback: 0, collisions: new Map() };
}

export function reset() {
  closePodium();
  closeResults();
  race.powers.reset();
  race.effects.reset(true);
  clearPowerParticles();
  race.karts.forEach((k) => { scene.remove(k.m.group); removeNameTag(k); });
  race.karts = []; race.locals = []; race.humans = [];
}

// Shuffle a copy to preserve the original list.
function shuffle(list) {
  const r = [...list];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

export function startRace() {
  if (race.hasUpdate) return location.reload();
  S.startSound();
  C.releaseAll();
  race.showcases.forEach((v) => scene.remove(v.group));
  race.showcases = [];
  reset();
  // Rivals start ahead so players get to overtake them.
  // Fill the grid each race by drawing from characters nobody picked.
  const drivers = race.chosen.slice(0, PLAYERS).map((n) => CHARACTERS[n]);
  const rivals = shuffle(CHARACTERS.filter((r) => !drivers.includes(r))).slice(0, RACERS - PLAYERS);
  $('huds').replaceChildren();
  rivals.forEach((r, i) => race.karts.push(newKart(r, i, { human: false, local: false, driver: 'bot' })));
  for (let j = 0; j < PLAYERS; j++) {
    const k = newKart(drivers[j], rivals.length + j, { human: true, local: true, driver: 'local' });
    k.slot = j;
    k.camera = new THREE.PerspectiveCamera(62, 1, 0.3, 700);
    if (PLAYERS > 1) createNameTag(k);
    k.lookTarget = null;
    k.hud = document.createElement('div');
    k.hud.className = 'hud';
    k.hud.innerHTML = '<div class="place"></div><div class="info">' + (PLAYERS > 1 ? `<span class="player-tag">Jogador ${j + 1}</span>` : '') + '<span class="lap"></span></div><div class="power" role="img" aria-label="Sem poder"></div><div class="danger" role="img" hidden></div>';
    [, , k.powerIcon, k.danger] = k.hud.children;
    $('huds').append(k.hud);
    race.karts.push(k); race.locals.push(k);
  }
  race.humans = race.karts.filter((k) => k.human);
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
  resizeViewports();
}

export function pause(force) {
  if (race.state === 'paused' && !force) { race.state = race.before; $('pause').hidden = true; C.releaseAll(); }
  else if (race.state === 'racing' || race.state === 'countdown') { race.before = race.state; race.state = 'paused'; $('pause').hidden = false; }
  race.effects.showTouch(race.locals[0], race.state === 'racing');
}

export function finish(k) {
  if (k.local) S.sounds[k.finished <= 3 ? 'finished' : 'sadFinish']();
  if (race.humans.some((k) => !k.finished)) return;
  race.state = 'finished';
  race.resultsDelay = 1.8;
}

// Show the finish times before the trophy and podium.
function afterFinish() {
  if (!race.standings) {
    race.standings = [...race.karts].sort((a, b) => a.place - b.place);
    race.resultsDelay = RESULTS_DURATION;
    openResults(race.standings, race.clock - race.greenLightAt);
    return;
  }
  closeResults();
  race.state = 'podium';
  document.body.classList.remove('racing');
  openPodium(race.standings, race.locals.map((k) => k.finished));
}
export const showPodium = () => { race.resultsDelay = 0; };

export function step(dt) {
  if (race.state === 'paused') return;
  race.clock += dt;
  if (['countdown', 'racing'].includes(race.state) && stepCountdown(dt)) { race.state = 'racing'; race.greenLightAt = race.clock; }
  if (race.state === 'racing' || race.state === 'finished') {
    race.powers.beforeMove(dt);
    race.karts.forEach((k) => moveKart(k, dt, finish));
    handleCollisions(dt);
    [...race.karts].sort((a, b) => (a.finished || 99) - (b.finished || 99) || b.s - a.s).forEach((k, i) => { k.place = i + 1; });
    if (race.state === 'finished' && Math.random() < 0.3)
      race.locals.filter((k) => k.finished <= 3).forEach((k) => {
        confettiPosition.copy(k.m.group.position); confettiPosition.y += 7;
        release(confettiPosition, [0xff6b81, 0xffd23f, 0x4cc3ff, 0x58c322][Math.floor(Math.random() * 4)], 5, 14, 1.6);
      });
  }
  if (race.state === 'finished' && (race.resultsDelay -= dt) <= 0) afterFinish();
  if (race.state !== 'menu' && race.state !== 'podium') {
    const inMotion = race.state === 'racing' || race.state === 'finished';
    race.powers.step(dt, inMotion);
    race.effects.draw(race.powers, dt, inMotion);
    race.effects.showTouch(race.locals[0], race.state === 'racing');
  }
}
