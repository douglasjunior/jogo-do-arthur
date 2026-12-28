// The trophy comes first, then the podium shows the top three.
import { onLanguageChange, ordinal, t } from '../i18n/i18n.js';
import * as THREE from 'three';
import { $, smooth } from '../util.js';
import { render, scene, illuminate } from '../world/scene.js';
import * as P from '../world/track.js';
import { drawTrackOutline } from './map.js';
import { box, addMesh } from '../kart/parts.js';
import { createStandingDriver } from '../kart/driver-standing.js';
import { createTrophy, metalColor } from './trophy.js';
import { sounds } from '../sound/sound.js';
import { look } from '../look/look.js';

const TROPHY_DURATION = 3.4; // Seconds to show the trophy by itself.
const STEPS = { 1: { x: 0, a: 2.3 }, 2: { x: -3, a: 1.55 }, 3: { x: 3, a: 1 } };
const TROPHY_NAMES = { 1: 'results.gold', 2: 'results.silver', 3: 'results.bronze' };
const CELEBRATION = [0xff6b81, 0xffd23f, 0x4cc3ff, 0x58c322, 0xc58bff];
const TROPHY_START_HEIGHT = new THREE.Vector3(0, 12, 0);

// The stage stands on the track, past the start line and facing forward, so the gate shows behind it.
const STAGE_DISTANCE = 14; // Meters after the line.
const stage = new THREE.Group(), start = P.newFrame();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 700), lookTarget = new THREE.Vector3(), looking = new THREE.Vector3();
stage.add(camera);

function number(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.font = '900 112px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#fffaf0';
  x.fillText(n, 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true });
}

(function buildSteps() {
  const block = (geo, podiumColor, x, y, z) => { addMesh(stage, geo, podiumColor, x, y, z).receiveShadow = true; };
  for (const n of [1, 2, 3]) {
    const { x, a } = STEPS[n];
    block(box(2.9, a, 2.9), 0x6a45c9, x, a / 2, 0);
    block(box(3, 0.2, 3), metalColor(n), x, a, 0);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), number(n));
    sign.position.set(x, (a - 0.1) / 2, 1.47);
    stage.add(sign);
  }
})();

// Spinning rays of light behind the trophy.
const lightRays = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xfff3b8, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
{
  const v = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, b = a + Math.PI / 14;
    v.push(0, 0, 0, Math.cos(a) * 16, Math.sin(a) * 16, 0, Math.cos(b) * 16, Math.sin(b) * 16, 0);
  }
  lightRays.geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  lightRays.position.set(0, TROPHY_START_HEIGHT.y + 1.4, -4);
  stage.add(lightRays);
}

const CONFETTI = 130, wrapper = new THREE.Object3D();
const confetti = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.2, 0.05), new THREE.MeshBasicMaterial(), CONFETTI);
confetti.frustumCulled = false;
const roles = Array.from({ length: CONFETTI }, (_, i) => {
  confetti.setColorAt(i, new THREE.Color(CELEBRATION[i % CELEBRATION.length]));
  return { x: (Math.random() - 0.5) * 16, y: Math.random() * 18, z: (Math.random() - 0.5) * 9, v: 1.6 + Math.random() * 1.8, f: Math.random() * 6 };
});
stage.add(confetti);

const roster = new THREE.Group();
stage.add(roster);
let localPlaces = [];
let podiumFinishers = [], time = 0, playerPlace = 0, phase = '';

const onTop = ({ place }) => STEPS[place].a + 0.1;

// Order contains all karts from first to last. Places contains the players' finishing positions.
export function openPodium(finishOrder, places) {
  const place = Math.min(...places);
  localPlaces = places;
  roster.clear();
  time = 0;
  playerPlace = place;
  podiumFinishers = finishOrder.slice(0, 3).map((k, i) => {
    const p = { ...createStandingDriver(k.hero), place: i + 1, trophy: createTrophy(i + 1) };
    p.mine = p.place === place;
    p.group.position.set(STEPS[p.place].x, onTop(p), 0);
    p.trophy.scale.setScalar(0.5);
    roster.add(p.group, p.trophy);
    return p;
  });
  P.frame(STAGE_DISTANCE, start);
  stage.position.copy(start.p);
  stage.rotation.y = Math.atan2(start.t.x, start.t.z);
  scene.add(stage);
  $('podium-map').replaceChildren();
  drawTrackOutline($('podium-map'), P);
  confetti.visible = place <= 3;
  document.body.classList.add('in-podium');
  $('finish').hidden = false;
  setPodiumPhase(place <= 3 ? 'trophy' : 'podium');
  updateCamera(1);
}
export function closePodium() {
  scene.remove(stage);
  roster.clear();
  podiumFinishers = [];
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
  if (phase === 'trophy') {
    title.textContent = t(TROPHY_NAMES[playerPlace]);
    text.textContent = '';
    return;
  }
  const won = playerPlace <= 3;
  title.textContent = playerPlace === 1 ? t('results.victory')
    : t(won ? 'results.podiumPlace' : 'race.place', { place: ordinal(playerPlace) });
  text.textContent = localPlaces.length > 1 ? t('results.duoPlaces', {
    first: 1, firstPlace: ordinal(localPlaces[0]), second: 2, secondPlace: ordinal(localPlaces[1]),
  }) : playerPlace === 1 ? t('results.fastest') : won ? t('results.onPodium') : t('results.tryAgain');
}
onLanguageChange(showPodiumText);

function updateCamera(amount) {
  const showingTrophy = phase === 'trophy', distant = Math.max(1, 1.3 / camera.aspect);
  const target = showingTrophy ? TROPHY_START_HEIGHT.y + 1.4 : 4.3;
  lookTarget.lerp(wrapper.position.set(0, target, 0), amount);
  camera.position.lerp(wrapper.position.set(0, showingTrophy ? target + 0.4 : 5.6, (showingTrophy ? 9 : 16.8) * distant), amount);
  stage.updateMatrixWorld();
  camera.lookAt(stage.localToWorld(looking.copy(lookTarget)));
}

function animate(p) {
  const { x } = STEPS[p.place], rhythm = time * 7 + p.place * 2;
  const hop = p.place === 1 ? Math.abs(Math.sin(rhythm * 0.6)) * 0.5 : p.mine ? Math.abs(Math.sin(rhythm * 0.5)) * 0.3 : 0;
  p.group.position.y = onTop(p) + hop;
  p.head.rotation.z = Math.sin(rhythm * 0.4) * 0.1;
  // The winner raises both arms and the others wave with one.
  p.arms.forEach((b, i) => {
    const armSide = i ? 1 : -1, celebrates = p.place === 1 || p.mine || i === 1;
    b.rotation.z = armSide * (celebrates ? 2.6 + Math.sin(rhythm + i) * 0.25 : 0.2);
  });
  // The player's trophy starts large up high and descends until it floats above them.
  const t = p.trophy, raised = p.mine && phase === 'trophy', step = phase === 'trophy' ? 1 : p.mine ? 0.07 : 1;
  const entry = raised ? Math.min(1, time / 0.6) : 1;
  wrapper.position.set(raised ? 0 : x, raised ? TROPHY_START_HEIGHT.y : onTop(p) + 4.25 + hop * 0.4 + Math.sin(time * 2.4 + p.place) * 0.14, 0);
  t.position.lerp(wrapper.position, step);
  t.scale.setScalar(t.scale.x + ((raised ? 1.15 * entry * (2 - entry) : p.mine ? 0.62 : 0.5) - t.scale.x) * step);
  t.rotation.y = time * (raised ? 2.2 : 1.5);
}

export function drawPodium(dt, width, height) {
  time += dt;
  if (phase === 'trophy' && time > TROPHY_DURATION) { setPodiumPhase('podium'); time = TROPHY_DURATION; }
  if ($('finish-buttons').hidden && phase === 'podium' && time > (playerPlace <= 3 ? TROPHY_DURATION : 0) + 1.6) $('finish-buttons').hidden = false;
  podiumFinishers.forEach(animate);
  lightRays.visible = phase === 'trophy';
  lightRays.rotation.z = time * 0.35;
  roles.forEach((c, i) => {
    c.y -= c.v * dt;
    if (c.y < 0) c.y += 18;
    wrapper.position.set(c.x + Math.sin(time * 1.5 + c.f) * 0.5, c.y, c.z);
    wrapper.rotation.set(time * 2 + c.f, time * 3 + c.f, 0);
    wrapper.updateMatrix();
    confetti.setMatrixAt(i, wrapper.matrix);
  });
  confetti.instanceMatrix.needsUpdate = true;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  updateCamera(smooth(3.2, dt));
  illuminate(stage.position);
  render.setViewport(0, 0, width, height);
  render.setScissor(0, 0, width, height);
  look.draw(render, scene, camera);
}
