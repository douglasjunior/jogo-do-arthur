// The trophy comes first, then the podium shows the top three.
import { onLanguageChange, ordinal, t } from '../i18n/i18n.js';
import * as pc from 'playcanvas';
import * as THREE from 'three';
import { $, WHEEL_HEIGHT, smooth } from '../util.js';
import * as P from '../world/track.js';
import { drawTrackOutline } from './map.js';
import { app, device } from '../draw/screen.js';
import { crystal, glow, gold, painted, paintedLight, paintedMetal, show } from '../draw/materials.js';
import { createItem } from '../draw/models.js';
import { createCubes } from '../draw/cubes.js';
import { moveTo, resize, turn } from '../draw/turns.js';
import { createKart } from '../kart/kart.js';
import { podiumShapes } from '../world/scenery.js';
import { race } from '../race/state.js';
import { sounds } from '../sound/sound.js';

const TROPHY_DURATION = 3.4; // Seconds to show the trophy by itself.
const STEPS = { 1: { x: 0, a: 2.75 }, 2: { x: -4.05, a: 1.9 }, 3: { x: 4.05, a: 1.45 } }; // As in art/podium.py.
const METALS = { 1: 0xffc21a, 2: 0xa9b6cc, 3: 0xd07a3c }, KART_SIZE = 0.72; // A kart as wide as its step.
const TROPHY_NAMES = { 1: 'results.gold', 2: 'results.silver', 3: 'results.bronze' };
const CELEBRATION = [0xff6b81, 0xffd23f, 0x4cc3ff, 0x58c322, 0xc58bff];
const TROPHY_START_HEIGHT = 12;

// The stage stands on the track, past the start line and facing forward, so the gate shows behind it.
const STAGE_DISTANCE = 14; // Meters after the line.
const stage = new pc.Entity('podium'), start = P.newFrame(), spot = new THREE.Vector3();
// The camera stands in the space of the stage.
const camera = { from: new THREE.Vector3(), to: new THREE.Vector3() };
app.root.addChild(stage);
stage.enabled = false;

// Spinning rays of light behind the trophy.
const RAYS = 14, lightRays = (() => {
  const mesh = new pc.Mesh(device), at = (a) => [Math.cos(a) * 16, Math.sin(a) * 16, 0];
  mesh.setPositions(Array.from({ length: RAYS }, (_, i) => (i / RAYS) * Math.PI * 2).flatMap((a) => [0, 0, 0, ...at(a), ...at(a + Math.PI / RAYS)]));
  mesh.update();
  return show(mesh, glow(0xfff3b8, 0.4), { parent: stage, solid: false });
})();
lightRays.setLocalPosition(0, TROPHY_START_HEIGHT + 1.4, -4);

const CONFETTI = 130, confetti = createCubes(CONFETTI, [0.2, 0.2, 0.05], stage);
const roles = Array.from({ length: CONFETTI }, (_, i) => {
  confetti.paint(i, CELEBRATION[i % CELEBRATION.length]);
  return { x: (Math.random() - 0.5) * 16, y: Math.random() * 18, z: (Math.random() - 0.5) * 9, v: 1.6 + Math.random() * 1.8, f: Math.random() * 6 };
});

// Each track has a podium made of what that track is made of.
const LOOKS = { podium: painted, 'podium-metal': paintedMetal, 'podium-glow': paintedLight };
let podium = [];

let localPlaces = [];
let podiumFinishers = [], time = 0, playerPlace = 0, phase = '';

const onTop = ({ place }) => STEPS[place].a + WHEEL_HEIGHT;

// Order contains all karts from first to last. Places contains the players' finishing positions.
export function openPodium(finishOrder, places, silent = false) {
  const place = Math.min(...places);
  localPlaces = places;
  time = 0;
  playerPlace = place;
  podiumFinishers = finishOrder.slice(0, 3).map(({ hero }, i) => {
    const kart = createKart(hero, { beams: false }), p = { place: i + 1, kart, trophy: createItem('trophy', { body: gold(METALS[i + 1]), ink: crystal(), parent: stage }), at: new THREE.Vector3(), size: 0.5 };
    kart.group.reparent(stage);
    resize(kart.group, KART_SIZE);
    p.mine = p.place === place;
    return p;
  });
  podium = Object.entries(podiumShapes()).map(([name, { mesh }]) => show(mesh, LOOKS[name](), { parent: stage, solid: name !== 'podium-glow' }));
  P.frame(STAGE_DISTANCE, start);
  moveTo(stage, start.p);
  turn(stage, 0, Math.atan2(start.t.x, start.t.z));
  stage.enabled = true;
  confetti.entity.enabled = place <= 3;
  phase = place <= 3 ? 'trophy' : 'podium';
  aimCamera(1, 1.5);
  if (silent) return;
  $('podium-map').replaceChildren();
  drawTrackOutline($('podium-map'), P);
  document.body.classList.add('in-podium');
  $('finish').hidden = false;
  setPodiumPhase(phase);
}
export function closePodium() {
  stage.enabled = false;
  for (const { kart, trophy } of podiumFinishers) { kart.remove(); trophy.destroy(); }
  for (const part of podium) part.destroy();
  podiumFinishers = [];
  podium = [];
  phase = '';
  document.body.classList.remove('in-podium');
}
export const podiumTheme = () => (playerPlace > 3 ? 'sad' : phase === 'podium' ? 'happy' : '');
export const canLeavePodium = () => !$('finish-buttons').hidden;

function setPodiumPhase(nextPhase) {
  phase = nextPhase;
  $('finish-buttons').hidden = true;
  showPodiumText();
  if (nextPhase === 'trophy') sounds.trophy();
}

function showPodiumText() {
  if (!phase) return;
  const title = $('finish-title'), text = $('finish-text');
  $('b-retry-race').textContent = t(race.cup ? 'cups.replay' : 'results.replay');
  if (phase === 'trophy') {
    title.textContent = t(TROPHY_NAMES[playerPlace]);
    text.textContent = race.cup ? t(`cups.names.${race.cup.id}`) : '';
    return;
  }
  const won = playerPlace <= 3, place = ordinal(playerPlace);
  if (race.cup) {
    title.textContent = t(`cups.names.${race.cup.id}`);
    text.textContent = t('race.place', { place });
  } else {
    title.textContent = playerPlace === 1 ? t('results.victory') : t(won ? 'results.podiumPlace' : 'race.place', { place });
    text.textContent = t(playerPlace === 1 ? 'results.fastest' : won ? 'results.onPodium' : 'results.tryAgain');
  }
  if (localPlaces.length > 1) text.textContent = t('results.duoPlaces', {
    first: 1, firstPlace: ordinal(localPlaces[0]), second: 2, secondPlace: ordinal(localPlaces[1]),
  });
}
onLanguageChange(showPodiumText);

function aimCamera(amount, aspect) {
  const showingTrophy = phase === 'trophy', phone = aspect > 1.9, target = showingTrophy ? TROPHY_START_HEIGHT + 1.4 : phone ? 3.1 : 3.6;
  const distant = phone ? 1.16 : Math.max(1, 1.3 / aspect); // On a phone, the buttons take a larger part of the screen.
  camera.to.lerp(spot.set(0, target, 0), amount);
  camera.from.lerp(spot.set(0, showingTrophy ? target + 0.4 : 5.6, (showingTrophy ? 9 : 16.8) * distant), amount);
}

function animate(p, dt) {
  const { x } = STEPS[p.place], rhythm = time * 7 + p.place * 2;
  const hop = p.place === 1 ? Math.abs(Math.sin(rhythm * 0.6)) * 0.35 : p.mine ? Math.abs(Math.sin(rhythm * 0.5)) * 0.2 : 0;
  p.kart.group.setLocalPosition(x, onTop(p) + hop, 0);
  p.kart.steer(0);
  p.kart.celebrate(1, time + p.place);
  p.kart.flag(dt, 0, 0, 12);
  // The player's trophy starts large up high and descends until it floats above their kart.
  const raised = p.mine && phase === 'trophy', step = phase === 'trophy' ? 1 : p.mine ? 0.07 : 1;
  const entry = raised ? Math.min(1, time / 0.6) : 1;
  p.at.lerp(spot.set(raised ? 0 : x, raised ? TROPHY_START_HEIGHT : onTop(p) + 3.3 + hop * 0.4 + Math.sin(time * 2.4 + p.place) * 0.14, 0), step);
  p.trophy.setLocalPosition(p.at.x, p.at.y, p.at.z);
  p.size += ((raised ? 1.15 * entry * (2 - entry) : p.mine ? 0.62 : 0.5) - p.size) * step;
  resize(p.trophy, p.size * (race.cup ? 1.25 : 1));
  turn(p.trophy, 0, time * (raised ? 2.2 : 1.5));
}

// Moves the podium and returns the camera that sees it.
export function podiumCamera(dt, aspect) {
  time += dt;
  if (phase === 'trophy' && time > TROPHY_DURATION) { setPodiumPhase('podium'); time = TROPHY_DURATION; }
  if ($('finish-buttons').hidden && phase === 'podium' && time > (playerPlace <= 3 ? TROPHY_DURATION : 0) + 1.6) $('finish-buttons').hidden = false;
  for (const p of podiumFinishers) animate(p, dt);
  lightRays.enabled = phase === 'trophy';
  turn(lightRays, 0, 0, time * 0.35);
  if (confetti.entity.enabled) {
    roles.forEach((c, i) => {
      c.y -= c.v * dt;
      if (c.y < 0) c.y += 18;
      confetti.place(i, { x: c.x + Math.sin(time * 1.5 + c.f) * 0.5, y: c.y, z: c.z }, 1, time * 2 + c.f, time * 3 + c.f);
    });
    confetti.send();
  }
  aimCamera(smooth(3.2, dt), aspect);
  const world = new THREE.Matrix4().fromArray(stage.getWorldTransform().data);
  return { from: camera.from.clone().applyMatrix4(world), to: camera.to.clone().applyMatrix4(world), fov: 40 };
}
