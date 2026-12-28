import * as THREE from 'three';
import { CHARACTERS } from '../heroes.js';
import { copyKart } from '../kart/kart.js';
import { buildPortrait, hasPortrait } from './portrait.js';
import { look } from '../look/look.js';
import { render, scene } from '../world/scene.js';
import { TRACKS } from '../world/tracks.js';
import { current } from '../world/track.js';
import { buildWorldUntil, worldGroup } from '../world/scenery.js';

// Build the characters a piece at a time on main-menu frames.
// Building one all at once would freeze the picture and sound.
const CLEARANCE = 3, LOADING_FRAME_BUDGET = 7; // Milliseconds per frame with and without someone waiting.
const camera = new THREE.PerspectiveCamera(), readySet = new Set(), builds = new Map();

// Build each world in chunks and upload its textures and shaders.
// Draw each piece once in a one-pixel corner so it is resident on the GPU.
const LAYER = 5, cornerCamera = new THREE.PerspectiveCamera(), worlds = new Map([[current, 'ready']]);
cornerCamera.layers.set(LAYER);
scene.traverse((o) => { if (o.isLight) o.layers.enable(LAYER); });
// Shaders depend on where they draw, so they are prepared for the place that the look uses.
function compile(what) {
  render.setRenderTarget(look.rehearsal);
  const compiled = render.compileAsync(what, camera, scene);
  render.setRenderTarget(null);
  return compiled;
}
function* uploadWorld(i) {
  while (!buildWorldUntil(i, 0)) yield;
  const group = worldGroup(i), paintworks = new Set();
  group.traverse((m) => { for (const p of [m.material].flat()) if (p?.map) paintworks.add(p.map); });
  for (const p of paintworks) { render.initTexture(p); yield; }
  let compiled = false;
  const compilationSettled = () => { compiled = true; };
  compile(group).then(compilationSettled, compilationSettled);
  while (!compiled) yield 'wait';
  for (const addMesh of [...group.children]) {
    addMesh.traverse((o) => o.layers.set(LAYER));
    scene.add(addMesh);
    render.shadowMap.autoUpdate = false;
    render.setScissorTest(true);
    render.setViewport(0, 0, 1, 1); render.setScissor(0, 0, 1, 1);
    render.setRenderTarget(look.rehearsal);
    render.render(scene, cornerCamera);
    render.setRenderTarget(null);
    render.shadowMap.autoUpdate = true;
    group.add(addMesh);
    addMesh.traverse((o) => o.layers.set(0));
    yield;
  }
}
export const worldUploaded = (i) => worlds.get(i) === 'ready';
// Work on part of a world. Returns true when it can appear without a stall.
export function preloadWorld(i, until) {
  if (worldUploaded(i)) return true;
  if (!worlds.has(i)) worlds.set(i, uploadWorld(i));
  const buildIterator = worlds.get(i);
  do {
    const { done, value } = buildIterator.next();
    if (done) worlds.set(i, 'ready');
    if (done || value === 'wait') break;
  } while (performance.now() < until);
  return worldUploaded(i);
}
// Prepare the remaining tracks. Returns false when there are none left.
export function preloadWorlds(until = performance.now() + CLEARANCE) {
  const shortfall = TRACKS.findIndex((_, i) => !worldUploaded(i));
  if (shortfall >= 0) preloadWorld(shortfall, until);
  return shortfall >= 0;
}

// Upload one kart texture per frame along with the shaders that render the kart.
function* upload(h) {
  const model = copyKart.model(h), paintworks = new Set();
  model.traverse((m) => { for (const p of [m.material].flat()) if (p?.map) paintworks.add(p.map); });
  for (const p of paintworks) { render.initTexture(p); yield; }
  let compiled = false;
  const compilationSettled = () => { compiled = true; };
  compile(model).then(compilationSettled, compilationSettled);
  while (!compiled) yield;
}

export const isReady = (h) => readySet.has(h);

// Work on part of a character.
function buildChunk(h, until) {
  if (!copyKart.buildUntil(h, until)) return;
  if (!builds.has(h)) builds.set(h, upload(h));
  if (builds.get(h).next().done) { readySet.add(h); builds.delete(h); }
}

// Prepare the visible characters first, then their neighbors in the selection list.
export function preloadCharacters(onScreen) {
  const T = CHARACTERS.length, frameStart = performance.now();
  const shortfall = (h) => !readySet.has(h);
  const waiting = onScreen.map((n) => CHARACTERS[n]).find(shortfall);
  if (waiting) return buildChunk(waiting, frameStart + LOADING_FRAME_BUDGET);
  for (let distant = 1; distant <= T / 2; distant++) for (const n of onScreen) for (const side of [1, -1]) {
    const h = CHARACTERS[(n + side * distant + T) % T];
    if (shortfall(h)) return buildChunk(h, frameStart + CLEARANCE);
  }
  // Prepare the other track worlds next.
  if (preloadWorlds(frameStart + CLEARANCE)) return;
  // Prepare the standing podium drivers and their portraits last.
  const unseen = CHARACTERS.find((h) => !hasPortrait(h));
  if (unseen) buildPortrait(unseen, frameStart + CLEARANCE);
}

// A spinning ring stands in for the kart while it loads. It has the same parts the showcase expects.
export function createLoadingPlaceholder() {
  const screen = document.createElement('canvas'), t = 128;
  screen.width = screen.height = t;
  const c = screen.getContext('2d');
  c.lineWidth = 15; c.lineCap = 'round';
  c.strokeStyle = '#fffaf055';
  c.beginPath(); c.arc(t / 2, t / 2, 48, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = '#fffaf0';
  c.beginPath(); c.arc(t / 2, t / 2, 48, 0, Math.PI * 0.6); c.stroke();
  const minimap = new THREE.CanvasTexture(screen);
  minimap.colorSpace = THREE.SRGBColorSpace;
  const wheel = new THREE.Sprite(new THREE.SpriteMaterial({ map: minimap, transparent: true, depthWrite: false }));
  wheel.scale.setScalar(1.9);
  wheel.position.y = 1.5;
  const group = new THREE.Group();
  group.add(wheel);
  return { group, loading: true, flag: (dt) => { wheel.material.rotation -= dt * 6; } };
}
