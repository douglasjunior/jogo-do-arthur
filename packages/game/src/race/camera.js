import * as THREE from 'three';
import * as P from '../world/track.js';
import { $, LAPS, PLAYERS, WHEEL_HEIGHT, smooth } from '../util.js';
import { render, scene, illuminate } from '../world/scene.js';
import { animateWorld } from '../world/scenery.js';
import { moveParts } from '../world/particles.js';
import { giantScale } from '../powers/transformations.js';
import { drawPodium } from '../ui/podium.js';
import { renderPlayerList } from '../ui/player-list.js';
import { scaleNameTag } from '../ui/name-tag.js';
import { race } from './state.js';
import { applyPaintwork } from './animation.js';
import { newView, followView, sideOffset } from './camera-follow.js';

const q = P.newFrame(), forward = new THREE.Vector3(), support = new THREE.Vector3(), base = new THREE.Vector3();
const menuHeight = new THREE.Vector3(0, 3.6, 0);

// ---------- Rendering, one viewport per player ----------
const menuCamera = new THREE.PerspectiveCamera(45, 1, 0.3, 700);
let L = 1, A = 1;
// In duo, the two viewports are stacked vertically.
const window = (j) => [0, (j * A) / PLAYERS, L, A / PLAYERS];

export function resizeViewports() {
  L = innerWidth; A = innerHeight;
  render.setPixelRatio(Math.min(devicePixelRatio, 2));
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

export function updateCamera(k, dt) {
  const cam = k.camera;
  P.frame(k.s, q);
  const g = k.tumble > 0 ? support.copy(q.p).addScaledVector(q.r, k.d) : k.m.group.position;
  if (k.tumble > 0) g.y += k.h + WHEEL_HEIGHT;
  k.view ??= newView(k.a, k.d);
  followView(k.view, k.a, k.d, dt);
  forward.copy(q.t).multiplyScalar(Math.cos(k.view.a)).addScaledVector(q.r, Math.sin(k.view.a));
  if (!k.lookTarget) k.lookTarget = forward.clone();
  k.lookTarget.lerp(forward, smooth(6, dt)).normalize();
  base.copy(g).addScaledVector(q.r, -sideOffset(k.view, k.d, 0.8));
  // Pull back when the kart grows or turns into a rocket.
  const extra = k.rocket > 0 ? 0.7 : giantScale(k) - 1;
  k.extra = (k.extra ?? 0) + (extra - (k.extra ?? 0)) * smooth(6, dt);
  const aim = 9 + 3 * k.extra;
  cam.position.copy(base).addScaledVector(k.lookTarget, -9.5 - 5 * k.extra);
  cam.position.y = g.y - k.h * 0.6 + 4.9 + 3.4 * k.extra - k.lookTarget.y * 2;
  cam.lookAt(base.x + k.lookTarget.x * aim, g.y - k.h * 0.6 + 1.6 + 1.8 * k.extra + k.lookTarget.y * aim, base.z + k.lookTarget.z * aim);
  const target = (cam.aspect < 1 ? 78 : cam.aspect > 2.2 ? 52 : 62) + (k.rocket > 0 ? 20 : k.turbo > 0 ? 12 : 0);
  cam.fov += (target - cam.fov) * smooth(5, dt);
  cam.updateProjectionMatrix();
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
  render.render(scene, menuCamera);
}

export function draw(dt) {
  moveParts(race.state === 'paused' ? 0 : dt);
  render.setScissorTest(true);
  animateWorld(P.current, race.clock);
  if (race.state === 'podium') return drawPodium(dt, L, A);
  if (race.state === 'menu' && race.trackFlyover != null) return flyOver();
  if (race.state === 'menu') {
    P.frame(P.LENGTH - 14, q);
    illuminate(q.p);
    // In duo, each player's kart appears in their own half.
    const n = race.showcases.length, landscape = n === 1 && L > A;
    const roster = $('room-heroes'), gutter = roster.hidden || L < A ? 0 : L - roster.offsetLeft + 6;
    const l = (L - gutter) / n, aspect = l / A;
    menuCamera.aspect = aspect; menuCamera.updateProjectionMatrix();
    const distance = n > 1 ? 12.5 * Math.max(1, 0.6 / aspect) : 10.5 * (gutter ? Math.max(1, 0.52 / aspect) : 1);
    menuCamera.position.copy(q.p).addScaledVector(q.t, -distance).add(menuHeight);
    // In solo, offset the camera so the hero sits to the right of the title.
    forward.copy(q.p).addScaledVector(q.r, landscape ? -2.6 : 0);
    menuCamera.lookAt(forward.x, forward.y + (landscape ? 1.7 : n > 1 ? 0.2 : -0.6), forward.z);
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
      render.render(scene, menuCamera);
      if (extra) menuCamera.clearViewOffset();
    });
    return;
  }
  race.karts.forEach((k) => applyPaintwork(k, race.state === 'paused' || race.state === 'countdown' ? 0 : dt));
  race.minimap();
  if (race.online) renderPlayerList($('live-ranking'), race.humans, true);
  race.locals.forEach((k) => {
    updateCamera(k, race.state === 'paused' ? 0 : dt);
    const [x, y, l, a] = window(k.slot);
    render.setViewport(x, A - y - a, l, a); render.setScissor(x, A - y - a, l, a);
    for (const other of race.online ? race.humans : race.locals) {
      if (other !== k && other.nameTag) scaleNameTag(other, k);
    }
    illuminate(k.m.group.position);
    render.render(scene, k.camera);
    const [place, info] = k.hud.children;
    const write = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    write(place, race.state === 'countdown' ? '' : `${k.place}º`);
    write(info.querySelector('.lap'), k.finished ? 'Chegou!' : `Volta ${k.lap} de ${LAPS}`);
  });
}
