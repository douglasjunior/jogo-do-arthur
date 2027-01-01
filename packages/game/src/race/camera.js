import { language, onLanguageChange, ordinal, t } from '../i18n/i18n.js';
import * as THREE from 'three';
import * as P from '../world/track.js';
import { $, LAPS, PLAYERS, WHEEL_HEIGHT, smooth, topSpeed } from '../util.js';
import { aim, drawNextFrame, resizeScreen, showViews } from '../draw/screen.js';
import { drawWind, hideWind } from '../draw/wind.js';
import { face } from '../draw/turns.js';
import { lookAtWorld, shadowAround } from '../world/scenery.js';
import { moveParts } from '../world/particles.js';
import { moveSmoke } from '../world/smoke.js';
import { giantScale } from '../powers/transformations.js';
import { podiumCamera } from '../ui/podium.js';
import { scaleNameTag } from '../ui/name-tag.js';
import { race } from './state.js';
import { HAS_MIRROR } from './mirror.js';
import { burnRubber, placeKart } from './animation.js';
import { newView, followView } from './camera-follow.js';
import { boostFov, followSpeed, newChase } from './camera-speed.js';
import { isDriftBoosting } from './drift-boost.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const ORBIT_SPEED = (2 * Math.PI) / 10; // Once around the kart every ten seconds.
const ORBIT_DISTANCE = 7.2, ORBIT_HEIGHT = 2.8, MIN_CLEARANCE = 1.6; // Meters.

const q = P.newFrame(), below = P.newFrame(), orbit = new THREE.Vector3(), forward = new THREE.Vector3(), support = new THREE.Vector3();
const STAGE_WIDTH = 4.8, STAGE_HEIGHT = 5.4; // The space a turning kart takes in the menu, up to the tip of its flag, in meters.
const STAGE_TILT = 0.2; // How far the menu camera rises for each meter it moves away.
const menuHeight = new THREE.Vector3(0, 3.6, 0);

// ---------- Rendering, one viewport per player ----------
// `from` is where a camera is and `to` is the point it looks at. The field of view goes from top to bottom, in degrees.
export const newCamera = (fov = 62) => ({ from: new THREE.Vector3(), to: new THREE.Vector3(), fov, aspect: 1 });
// The rear view of a player alone. The screen gives its place (`resizeViewports`), and this one serves until then.
export const newMirror = () => (HAS_MIRROR ? { ...newCamera(30), mirrored: true, box: [0.35, 0.82, 0.3, 0.14] } : null);
const menuCamera = newCamera(45);
let L = 1, A = 1;
// In duo, the two viewports are stacked vertically.
const window = (j) => [0, (j * A) / PLAYERS, L, A / PLAYERS];

// Tablets and phones have far more pixels than their graphics chip can light at 60 frames per second.
// The picture is drawn with this many and the browser enlarges it. The buttons and texts stay sharp.
const asked = Number(new URLSearchParams(location.search).get('pixels'));
const MOST_PIXELS = asked ? asked * 1e6 : matchMedia('(pointer: coarse)').matches ? 1.6e6 : Infinity;

export function resizeViewports() {
  L = innerWidth; A = innerHeight;
  resizeScreen(L, A, Math.min(devicePixelRatio, 2, Math.sqrt(MOST_PIXELS / (L * A))));
  race.locals.forEach((k) => {
    const [x, y, l, a] = window(k.slot);
    k.camera.aspect = l / a;
    k.hud.style.setProperty('--viewport-width', `${l}px`);
    k.hud.style.setProperty('--viewport-height', `${a}px`);
    k.hud.style.left = `calc(${x + 8}px + env(safe-area-inset-left))`;
    k.hud.style.top = `calc(${y + 8}px + env(safe-area-inset-top))`;
    placeMirror(k);
  });
}
// The stylesheet places the mirror, and its picture goes inside the border.
function placeMirror(k) {
  const frame = k.hud.querySelector('.mirror');
  if (!frame?.clientWidth) return;
  const { left, top } = frame.getBoundingClientRect(), { clientLeft, clientTop, clientWidth, clientHeight } = frame;
  k.mirror.box = [(left + clientLeft) / L, 1 - (top + clientTop + clientHeight) / A, clientWidth / L, clientHeight / A];
}
addEventListener('resize', resizeViewports);

// An online race can also end before someone reaches the finish line.
const hasArrived = (k) => k.finished > 0 || race.state === 'finished';

export function updateCamera(k, dt) {
  const cam = k.camera;
  P.frame(k.s, q);
  const g = k.tumble > 0 ? support.copy(q.p).addScaledVector(q.r, k.d) : k.m.position;
  if (k.tumble > 0) g.y += k.h + WHEEL_HEIGHT;
  forward.copy(q.t).multiplyScalar(Math.cos(k.a)).addScaledVector(q.r, Math.sin(k.a));
  const yaw = Math.atan2(forward.x, forward.z);
  k.view ??= newView(yaw);
  followView(k.view, yaw, dt);
  k.slope = (k.slope ?? forward.y) + (forward.y - (k.slope ?? forward.y)) * smooth(6, dt);
  const flat = Math.sqrt(1 - k.slope ** 2);
  forward.set(Math.sin(k.view.yaw) * flat, k.slope, Math.cos(k.view.yaw) * flat);
  const chase = k.chase ??= newChase(cam.aspect);
  const speed = k.v / topSpeed(k.hero), arrived = hasArrived(k);
  const boost = arrived ? 0 : boostFov(k.rocket > 0, k.turbo > 0, isDriftBoosting(k));
  followSpeed(chase, cam.aspect, speed, boost, dt, reducedMotion.matches, arrived);
  cam.fov = chase.fov;
  // Pull back when the kart grows or turns into a rocket.
  const extra = k.rocket > 0 ? 0.7 : giantScale(k) - 1;
  k.extra = (k.extra ?? 0) + (extra - (k.extra ?? 0)) * smooth(6, dt);
  const ahead = 9 + 3 * k.extra;
  cam.from.copy(g).addScaledVector(forward, -chase.back - 5 * k.extra);
  cam.from.y = g.y - k.h * 0.6 + chase.height + 3.4 * k.extra - forward.y * 2;
  cam.to.set(g.x + forward.x * ahead, g.y - k.h * 0.6 + 1.6 + 1.8 * k.extra + forward.y * ahead, g.z + forward.z * ahead);
  if (k.mirror) lookBack(k, g);
  orbitKart(k, g, dt);
}

// The mirror looks back from above the back of the kart, which stays behind it and so out of the picture.
function lookBack(k, g) {
  const { from, to } = k.mirror, behind = 3.4 + 2.5 * k.extra;
  from.copy(g).addScaledVector(forward, -behind);
  from.y += 3.2 + 2.5 * k.extra - k.h * 0.6;
  to.copy(from).addScaledVector(forward, -10);
  to.y -= 1.2;
}

// After the finish line the kart drives on by itself, and the view leaves its back to circle around it.
function orbitKart(k, g, dt) {
  const arrived = hasArrived(k);
  k.arrival = arrived ? (k.arrival ?? 0) + (1 - (k.arrival ?? 0)) * smooth(1.8, dt) : 0;
  k.cameraOrbit = arrived ? (k.cameraOrbit ?? 0) + ORBIT_SPEED * k.arrival * dt : 0;
  if (!arrived) return;
  const angle = k.view.yaw + Math.PI + k.cameraOrbit, distance = ORBIT_DISTANCE + 5 * k.extra;
  orbit.set(Math.sin(angle) * distance, 0, Math.cos(angle) * distance);
  // Beside a wall there is no room to stay as far, so the view rises instead of crossing it.
  const along = orbit.dot(q.t), side = k.d + orbit.dot(q.r), inside = P.onTrack(k.s + along, side), missing = Math.abs(side - inside);
  P.frame(k.s + along, below);
  orbit.add(g).addScaledVector(q.r, inside - side);
  const ground = below.p.y + below.r.y * inside;
  orbit.y = Math.max(g.y + ORBIT_HEIGHT + 3.4 * k.extra, ground + MIN_CLEARANCE) + missing * 0.7;
  k.camera.from.lerp(orbit, k.arrival);
  // Looking above the kart keeps it clear of the place at the top.
  k.camera.to.lerp(support.set(g.x, g.y + 2.7 + 1.8 * k.extra, g.z), k.arrival);
}

// On track selection, the camera flies over the course.
function flyOver() {
  const s = 12 + (race.clock - race.trackFlyover) * 24;
  P.frame(s, q);
  menuCamera.from.copy(q.p); menuCamera.from.y += 17;
  P.frame(s + 34, q);
  menuCamera.to.copy(q.p); menuCamera.to.y += 8;
  for (const { group } of race.showcases) group.enabled = false;
  drawViews([menuCamera]);
}

// Alone, the kart fills the space that the menu leaves free for it.
function frameOnStage() {
  const { left, top, width, height } = $('stage').getBoundingClientRect();
  const middle = STAGE_HEIGHT / 2;
  const distance = (A / (2 * Math.tan((menuCamera.fov * Math.PI) / 360))) * Math.max(STAGE_WIDTH / width, STAGE_HEIGHT / height);
  menuCamera.to.copy(q.p); menuCamera.to.y += middle;
  menuCamera.from.copy(menuCamera.to).addScaledVector(q.t, -distance);
  menuCamera.from.y += distance * STAGE_TILT;
  drawViews([{ ...menuCamera, window: [L, A, L / 2 - left - width / 2, A / 2 - top - height / 2, L, A] }]);
}

function drawMenu(dt) {
  P.frame(P.LENGTH - 14, q);
  const n = race.showcases.length, roster = $('room-roster');
  race.showcases.forEach(({ group, flag }, j) => {
    group.enabled = true;
    // Follow the track's tilt first, then turn on its surface.
    group.setPosition(q.p.x, q.p.y + WHEEL_HEIGHT, q.p.z);
    face(group, q.t, Math.PI + 0.45 + race.showcaseTurns[j]);
    flag(dt, 0, 0, 16);
  });
  if (n < 2) return frameOnStage();
  // In duo, each player's kart appears in their own half, beside the room list.
  const gutter = roster.hidden || L < A ? 0 : L - roster.offsetLeft + 6, l = (L - gutter) / n;
  menuCamera.from.copy(q.p).addScaledVector(q.t, -12.5 * Math.max(1, 0.6 / (l / A))).add(menuHeight);
  menuCamera.to.copy(q.p); menuCamera.to.y += 0.2;
  drawViews(race.showcases.map((_, j) => {
    // The last view extends behind the list while keeping its kart centered beside it.
    const wide = l + (j === n - 1 ? gutter : 0);
    return { ...menuCamera, box: [(j * l) / L, 0, wide / L, 1], window: [l, A, 0, 0, wide, A] };
  }));
}

function drawViews(cameras, shadowCenter = null) {
  shadowAround(shadowCenter);
  showViews(cameras.length);
  cameras.forEach((camera, j) => aim(j, camera));
  lookAtWorld(cameras);
  drawNextFrame();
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
  placeMirror(k); // On a narrow screen, a longer text moves it.
}
onLanguageChange(() => race.locals.forEach(updateRaceText));

export function draw(dt) {
  const showWind = race.state === 'racing' && !reducedMotion.matches;
  if (!showWind) hideWind();
  moveParts(race.state === 'paused' ? 0 : dt);
  moveSmoke(race.state === 'paused' ? 0 : dt);
  if (race.state === 'podium') return drawViews([podiumCamera(dt, L / A)]);
  if (race.state === 'menu') return race.trackFlyover != null ? flyOver() : drawMenu(dt);
  race.karts.forEach((k) => {
    placeKart(k, race.state === 'paused' || race.state === 'countdown' ? 0 : dt);
    if (race.state !== 'paused') burnRubber(k, dt);
  });
  race.minimap();
  // With nothing left to steer, the touch controls leave the screen.
  document.body.classList.toggle('arrived', race.locals.every(hasArrived));
  for (const k of race.locals) {
    updateCamera(k, race.state === 'paused' ? 0 : dt);
    if (showWind) drawWind(k.slot, k.camera, hasArrived(k) ? 0 : k.v / topSpeed(k.hero), k.turbo > 0 || k.rocket > 0, isDriftBoosting(k));
    for (const other of race.online ? race.humans : race.locals) {
      if (other !== k && other.nameTag) scaleNameTag(other, k);
    }
    updateRaceText(k);
  }
  // Player one is at the top.
  const cameras = race.locals.map((k) => ({ ...k.camera, box: [0, 1 - (k.slot + 1) / PLAYERS, 1, 1 / PLAYERS] }));
  // Playing alone, the second view is free, and it becomes the mirror until the player arrives.
  const [first] = race.locals, mirrors = first.mirror && !hasArrived(first);
  if (mirrors) cameras.push(first.mirror);
  // The shadow stays the same after the mirror leaves, because the engine makes a new shadow map to change it.
  drawViews(cameras, first.mirror ? first.m.position : null);
}
