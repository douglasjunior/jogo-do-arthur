import { language, onLanguageChange, ordinal, t } from '../i18n/i18n.js';
import * as THREE from 'three';
import * as P from '../world/track.js';
import { $, LAPS, PLAYERS, WHEEL_HEIGHT, limit, smooth, topSpeed } from '../util.js';
import { render, scene, illuminate } from '../world/scene.js';
import { animateWorld } from '../world/scenery.js';
import { moveParts } from '../world/particles.js';
import { moveSmoke } from '../world/smoke.js';
import { giantScale } from '../powers/transformations.js';
import { drawPodium } from '../ui/podium.js';
import { scaleNameTag } from '../ui/name-tag.js';
import { race } from './state.js';
import { applyPaintwork, burnRubber } from './animation.js';
import { newView, followView } from './camera-follow.js';
import { look } from '../look/look.js';

const ORBIT_SPEED = (2 * Math.PI) / 10; // Once around the kart every ten seconds.
const ORBIT_DISTANCE = 7.2, ORBIT_HEIGHT = 2.8, MIN_CLEARANCE = 1.6; // Meters.

const q = P.newFrame(), below = P.newFrame(), orbit = new THREE.Vector3(), aimed = new THREE.Vector3(), forward = new THREE.Vector3(), support = new THREE.Vector3();
const STAGE_WIDTH = 4.8, STAGE_HEIGHT = 5.4; // The space a turning kart takes in the menu, up to the tip of its flag, in meters.
const STAGE_TILT = 0.2; // How far the menu camera rises for each meter it moves away.
const menuHeight = new THREE.Vector3(0, 3.6, 0);

// ---------- Rendering, one viewport per player ----------
const menuCamera = new THREE.PerspectiveCamera(45, 1, 0.3, 700);
let L = 1, A = 1;
// In duo, the two viewports are stacked vertically.
const window = (j) => [0, (j * A) / PLAYERS, L, A / PLAYERS];

// Tablets and phones have far more pixels than their graphics chip can light at 60 frames per second.
// The picture is drawn with this many and the browser enlarges it. The buttons and texts stay sharp.
const asked = Number(new URLSearchParams(location.search).get('pixels'));
const MOST_PIXELS = asked ? asked * 1e6 : matchMedia('(pointer: coarse)').matches ? 1.6e6 : Infinity;

export function resizeViewports() {
  L = innerWidth; A = innerHeight;
  render.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(MOST_PIXELS / (L * A))));
  render.setSize(L, A, false);
  race.locals.forEach((k) => {
    const [x, y, l, a] = window(k.slot);
    k.camera.aspect = l / a; k.camera.updateProjectionMatrix();
    k.hud.style.setProperty('--viewport-width', `${l}px`);
    k.hud.style.setProperty('--viewport-height', `${a}px`);
    k.hud.style.left = `calc(${x + 8}px + env(safe-area-inset-left))`;
    k.hud.style.top = `calc(${y + 8}px + env(safe-area-inset-top))`;
  });
}
addEventListener('resize', resizeViewports);

// An online race can also end before someone reaches the finish line.
const hasArrived = (k) => k.finished > 0 || race.state === 'finished';

export function updateCamera(k, dt) {
  const cam = k.camera;
  P.frame(k.s, q);
  const g = k.tumble > 0 ? support.copy(q.p).addScaledVector(q.r, k.d) : k.m.group.position;
  if (k.tumble > 0) g.y += k.h + WHEEL_HEIGHT;
  forward.copy(q.t).multiplyScalar(Math.cos(k.a)).addScaledVector(q.r, Math.sin(k.a));
  const yaw = Math.atan2(forward.x, forward.z);
  k.view ??= newView(yaw);
  followView(k.view, yaw, dt);
  k.slope = (k.slope ?? forward.y) + (forward.y - (k.slope ?? forward.y)) * smooth(6, dt);
  const flat = Math.sqrt(1 - k.slope ** 2);
  forward.set(Math.sin(k.view.yaw) * flat, k.slope, Math.cos(k.view.yaw) * flat);
  // The camera moves back as the kart speeds up.
  const back = 7.6 + 1.6 * limit(k.v / topSpeed(k.hero), 0, 1);
  k.back = (k.back ?? back) + (back - (k.back ?? back)) * smooth(5, dt);
  // Pull back when the kart grows or turns into a rocket.
  const extra = k.rocket > 0 ? 0.7 : giantScale(k) - 1;
  k.extra = (k.extra ?? 0) + (extra - (k.extra ?? 0)) * smooth(6, dt);
  const aim = 9 + 3 * k.extra;
  cam.position.copy(g).addScaledVector(forward, -k.back - 5 * k.extra);
  cam.position.y = g.y - k.h * 0.6 + 4.2 + 3.4 * k.extra - forward.y * 2;
  aimed.set(g.x + forward.x * aim, g.y - k.h * 0.6 + 1.6 + 1.8 * k.extra + forward.y * aim, g.z + forward.z * aim);
  orbitKart(k, g, dt);
  cam.lookAt(aimed);
  const target = (cam.aspect < 1 ? 78 : cam.aspect > 2.2 ? 58 : 68) + (k.rocket > 0 ? 20 : k.turbo > 0 ? 12 : 0);
  cam.fov += (target - cam.fov) * smooth(5, dt);
  cam.updateProjectionMatrix();
}

// After the finish line the kart drives on by itself, and the view leaves its back to circle around it.
function orbitKart(k, g, dt) {
  const arrived = hasArrived(k);
  k.arrival = arrived ? (k.arrival ?? 0) + (1 - (k.arrival ?? 0)) * smooth(1.8, dt) : 0;
  k.orbit = arrived ? (k.orbit ?? 0) + ORBIT_SPEED * k.arrival * dt : 0;
  if (!arrived) return;
  const angle = k.view.yaw + Math.PI + k.orbit, distance = ORBIT_DISTANCE + 5 * k.extra;
  orbit.set(Math.sin(angle) * distance, 0, Math.cos(angle) * distance);
  // Beside a wall there is no room to stay as far, so the view rises instead of crossing it.
  const along = orbit.dot(q.t), side = k.d + orbit.dot(q.r), inside = P.onTrack(k.s + along, side), missing = Math.abs(side - inside);
  P.frame(k.s + along, below);
  orbit.add(g).addScaledVector(q.r, inside - side);
  const ground = below.p.y + below.r.y * inside;
  orbit.y = Math.max(g.y + ORBIT_HEIGHT + 3.4 * k.extra, ground + MIN_CLEARANCE) + missing * 0.7;
  k.camera.position.lerp(orbit, k.arrival);
  // Looking above the kart keeps it clear of the place at the top.
  aimed.lerp(support.set(g.x, g.y + 2.7 + 1.8 * k.extra, g.z), k.arrival);
}

// On track selection, the camera flies over the course.
function flyOver() {
  const s = 12 + (race.clock - race.trackFlyover) * 24;
  P.frame(s, q);
  illuminate(q.p);
  menuCamera.aspect = L / A; menuCamera.updateProjectionMatrix();
  menuCamera.position.copy(q.p); menuCamera.position.y += 17;
  P.frame(s + 34, q);
  menuCamera.lookAt(q.p.x, q.p.y + 8, q.p.z);
  race.showcases.forEach((v) => { v.group.visible = false; });
  render.setViewport(0, 0, L, A); render.setScissor(0, 0, L, A);
  look.draw(render, scene, menuCamera);
}

// Alone, the kart fills the space that the menu leaves free for it.
function frameOnStage() {
  const { left, top, width, height } = $('stage').getBoundingClientRect();
  const middle = STAGE_HEIGHT / 2;
  const distance = (A / (2 * Math.tan((menuCamera.fov * Math.PI) / 360))) * Math.max(STAGE_WIDTH / width, STAGE_HEIGHT / height);
  menuCamera.position.copy(q.p).addScaledVector(q.t, -distance);
  menuCamera.position.y += middle + distance * STAGE_TILT;
  menuCamera.lookAt(q.p.x, q.p.y + middle, q.p.z);
  menuCamera.setViewOffset(L, A, L / 2 - left - width / 2, A / 2 - top - height / 2, L, A);
}

const hudText = new WeakMap();
function updateRaceText(k) {
  const place = race.state === 'countdown' ? 0 : k.place, arrived = hasArrived(k);
  const key = `${language}:${place}:${k.lap}:${LAPS}:${arrived}`;
  if (hudText.get(k) === key) return;
  hudText.set(k, key);
  const [position, info] = k.hud.children;
  position.textContent = place ? ordinal(place) : '';
  info.querySelector('.lap').textContent = t('race.lap', { lap: k.lap, total: LAPS });
  k.hud.classList.toggle('arrived', arrived);
  k.arrivalPlace.textContent = arrived ? t('race.place', { place: ordinal(k.place) }) : '';
}
onLanguageChange(() => race.locals.forEach(updateRaceText));

export function draw(dt) {
  moveParts(race.state === 'paused' ? 0 : dt);
  moveSmoke(race.state === 'paused' ? 0 : dt);
  render.setScissorTest(true);
  animateWorld(P.current, race.clock);
  if (race.state === 'podium') return drawPodium(dt, L, A);
  if (race.state === 'menu' && race.trackFlyover != null) return flyOver();
  if (race.state === 'menu') {
    P.frame(P.LENGTH - 14, q);
    illuminate(q.p);
    const n = race.showcases.length, roster = $('room-heroes');
    // In duo, each player's kart appears in their own half, beside the room list.
    const gutter = n === 1 || roster.hidden || L < A ? 0 : L - roster.offsetLeft + 6;
    const l = (L - gutter) / n;
    menuCamera.aspect = l / A; menuCamera.updateProjectionMatrix();
    if (n > 1) {
      menuCamera.position.copy(q.p).addScaledVector(q.t, -12.5 * Math.max(1, 0.6 / menuCamera.aspect)).add(menuHeight);
      menuCamera.lookAt(q.p.x, q.p.y + 0.2, q.p.z);
    } else frameOnStage();
    race.showcases.forEach(({ group: g, flag }, j) => {
      // Follow the track's tilt first, then turn on its surface.
      g.position.copy(q.p);
      g.position.y += WHEEL_HEIGHT;
      g.lookAt(g.position.x + q.t.x, g.position.y + q.t.y, g.position.z + q.t.z);
      g.rotateY(Math.PI + 0.45 + race.clock * 0.7);
      flag(dt, 0, 0, 16);
      race.showcases.forEach((v, i) => { v.group.visible = i === j; });
      // Extend the last camera into the roster space while keeping its kart centered beside the list.
      const extra = j === n - 1 ? gutter : 0;
      if (extra) menuCamera.setViewOffset(l, A, 0, 0, l + extra, A);
      render.setViewport(j * l, 0, l + extra, A); render.setScissor(j * l, 0, l + extra, A);
      look.draw(render, scene, menuCamera);
      menuCamera.clearViewOffset();
    });
    return;
  }
  race.karts.forEach((k) => {
    applyPaintwork(k, race.state === 'paused' || race.state === 'countdown' ? 0 : dt);
    if (race.state !== 'paused') burnRubber(k, dt);
  });
  race.minimap();
  // With nothing left to steer, the touch controls leave the screen.
  document.body.classList.toggle('arrived', race.locals.every(hasArrived));
  race.locals.forEach((k) => {
    updateCamera(k, race.state === 'paused' ? 0 : dt);
    const [x, y, l, a] = window(k.slot);
    render.setViewport(x, A - y - a, l, a); render.setScissor(x, A - y - a, l, a);
    for (const other of race.online ? race.humans : race.locals) {
      if (other !== k && other.nameTag) scaleNameTag(other, k);
    }
    illuminate(k.m.group.position);
    look.draw(render, scene, k.camera);
    updateRaceText(k);
  });
}
