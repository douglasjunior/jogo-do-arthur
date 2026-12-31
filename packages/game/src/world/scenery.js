// The world of the track. Its light was worked out in Blender (art/lap.py) and is already in the colors of the ground.
// Only one world stays in the memory: a new one downloads when someone chooses it, is built out of sight, and
// the one before leaves when the new one appears.
import * as pc from 'playcanvas';
import { app, device, litLayers, rehearseFlipped, setAir, skyLayers } from '../draw/screen.js';
import { flat, show, textureOf } from '../draw/materials.js';
import { moveTo } from '../draw/turns.js';
import suns from './suns.json';
import { TRACKS } from './tracks.js';
import { current, trackLayout, useTrack } from './track.js';
import { createThings } from './things.js';
import { WORLDS } from './worlds.js';
import { createSeededRandom } from './luck.js';
import { race } from '../race/state.js';

const SHADOW = { darkness: 0.6, size: 2048, far: 62, tall: 20 }; // `tall` covers the slopes within `far` meters.

// A soft grain that repeats without a seam, for the road and the ground.
const GRAIN = 512, mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
function grain() {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = GRAIN;
  const luck = createSeededRandom(5);
  const picture = x.createImageData(GRAIN, GRAIN), layers = [[8, 0.12], [40, 0.28], [128, 0.6]].map(([n, share]) => ({ n, share, v: Float32Array.from({ length: n * n }, luck) }));
  for (let i = 0; i < GRAIN * GRAIN; i++) {
    let sum = 0;
    for (const { n, share, v } of layers) {
      const u = ((i % GRAIN) / GRAIN) * n, w = (Math.floor(i / GRAIN) / GRAIN) * n, a = Math.floor(u), b = Math.floor(w), p = ease(u - a);
      const at = (row, column) => v[((b + row) % n) * n + ((a + column) % n)];
      sum += share * mix(mix(at(0, 0), at(0, 1), p), mix(at(1, 0), at(1, 1), p), ease(w - b));
    }
    const shade = 232 + (sum - 0.5) * 60;
    picture.data.set([shade, shade, shade, 255], i * 4);
  }
  x.putImageData(picture, 0, 0);
  return c;
}

// A sphere seen from inside, that shows the picture of the sky.
function createSky(texture, parent) {
  const ACROSS = 48, UP = 24, RADIUS = 600, spots = [], uvs = [], indices = [], mesh = new pc.Mesh(device);
  for (let j = 0; j <= UP; j++) for (let i = 0; i <= ACROSS; i++) {
    const a = (i / ACROSS - 0.5) * 2 * Math.PI, e = (j / UP - 0.5) * Math.PI;
    spots.push(Math.cos(a) * Math.cos(e) * RADIUS, Math.sin(e) * RADIUS, Math.sin(a) * Math.cos(e) * RADIUS);
    uvs.push(i / ACROSS, 1 - j / UP);
    if (i < ACROSS && j < UP) { const k = j * (ACROSS + 1) + i; indices.push(k, k + 1, k + ACROSS + 2, k, k + ACROSS + 2, k + ACROSS + 1); }
  }
  mesh.setPositions(spots); mesh.setUvs(0, uvs); mesh.setIndices(indices); mesh.update();
  const look = flat({ emissiveMap: texture, cull: pc.CULLFACE_NONE, depthWrite: false, useFog: false });
  return { looks: [look], entities: skyLayers().map((layer) => show(mesh, look, { parent, solid: false, always: true, layers: [layer] })) };
}

// The light comes from where the sun, or the moon, is in the sky, but from higher up, or the shadows would cross the whole road.
function sunlight({ around, lightUp: up }) {
  const a = around * pc.math.DEG_TO_RAD, e = up * pc.math.DEG_TO_RAD;
  return new pc.Vec3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
}

// Karts shine with the sky of their track. This turns its picture into what the engine reads, a part per `yield`.
function* createReflection(picture) {
  const WIDTH = 1024, HEIGHT = 512, turned = document.createElement('canvas'), x = turned.getContext('2d');
  turned.width = WIDTH; turned.height = HEIGHT;
  // The engine goes the other way around the sky and starts at +z.
  x.scale(-1, 1);
  for (const shift of [-1.75, -0.75, 0.25]) x.drawImage(picture, shift * WIDTH, 0, WIDTH, HEIGHT);
  yield;
  const around = new pc.Texture(device, { width: WIDTH, height: HEIGHT, format: pc.PIXELFORMAT_SRGBA8, mipmaps: false, flipY: false, projection: pc.TEXTUREPROJECTION_EQUIRECT, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
  let source;
  try {
    around.setSource(turned);
    yield;
    source = pc.EnvLighting.generateLightingSource(around);
    yield;
    return pc.EnvLighting.generateAtlas(source);
  } finally {
    around.destroy();
    source?.destroy();
  }
}
let sun, relight = () => {};
function lightUp(atlas, light, place) {
  relight = () => lightUp(atlas, light, place);
  app.scene.envAtlas = atlas;
  app.scene.skyboxIntensity = light.sky;
  if (!sun) {
    sun = new pc.Entity('sun');
    sun.addComponent('light', { type: 'directional', layers: litLayers(), castShadows: true, shadowResolution: SHADOW.size, shadowDistance: SHADOW.far, numCascades: 1, shadowType: pc.SHADOW_PCF3_32F, normalOffsetBias: 0.04, shadowBias: 0.15, shadowIntensity: SHADOW.darkness });
    app.root.addChild(sun);
  }
  Object.assign(sun.light, { color: light.color, intensity: light.sun / Math.PI });
  pointSun(sunlight(place));
}
const pointSun = (from) => sun.setRotation(new pc.Quat().setFromDirections(new pc.Vec3(0, -1, 0), from.normalize().mulScalar(-1)));

// Shadows follow the first view, which leaves the mirror without them. One shadow around the kart is drawn once and serves both.
// Without a place, they follow the view again.
let around;
export function shadowAround(place) {
  if (!sun) return;
  if (place) {
    around ??= new pc.BoundingBox(new pc.Vec3(), new pc.Vec3(SHADOW.far, SHADOW.tall, SHADOW.far));
    around.center.copy(place);
  }
  sun.light.shadowBounds = place ? around : null;
}

// Takes a photo in the same white light on every track, or the faces would be dark where the sun is behind them or it is night.
// The sun itself becomes the flash, because another light would need shaders that the race does not use.
const FLASH = { sun: 4, sky: 0.7 };
export function withFlash({ x, y, z }, takePhoto) {
  Object.assign(sun.light, { color: pc.Color.WHITE, intensity: FLASH.sun / Math.PI });
  app.scene.skyboxIntensity = FLASH.sky;
  pointSun(new pc.Vec3(x, y, z));
  const photo = takePhoto();
  relight();
  return photo;
}

// The ground ignores lights, so shadows fall on a clear layer just above it, from wall to wall, in pieces to draw only the near ones.
const ROWS = 25, REACH = 85; // Meters.
function* createShadowLayer({ pos, right, grassWidths }, parent, made) {
  const dark = new pc.StandardMaterial(), pieces = [];
  Object.assign(dark, { useSkybox: false, useFog: false, shadowCatcher: true, blendType: pc.BLEND_MULTIPLICATIVE, depthWrite: false });
  made.push(() => dark.destroy());
  dark.update();
  for (let first = 0; first < pos.length; first += ROWS) {
    const spots = [], indices = [], mesh = new pc.Mesh(device), at = (i) => (first + i) % pos.length;
    for (let i = 0; i <= ROWS; i++) {
      const p = pos[at(i)], r = right[at(i)];
      for (const d of [-grassWidths[-1][at(i)], grassWidths[1][at(i)]]) spots.push(p.x + r.x * d, p.y + 0.06, p.z + r.z * d);
      if (i < ROWS) { const k = i * 2; indices.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    }
    mesh.setPositions(spots); mesh.setNormals(pc.calculateNormals(spots, indices)); mesh.setIndices(indices); mesh.update();
    const e = show(mesh, dark, { parent });
    e.render.castShadows = false;
    pieces.push({ e, middle: pos[at(ROWS >> 1)] });
    yield;
  }
  return { pieces };
}

// Building a world takes many frames of work. It is done a little per frame, out of sight, so that the menu and the music never stop.
const WORK = 4; // Milliseconds per frame.
const nextFrame = () => new Promise((done) => { requestAnimationFrame(done); });
// Runs a generator to its end, and gives what it returns, or nothing if `stopped` says so on the way. A 'drawn' waits for the next picture.
async function slowly(work, stopped = () => false) {
  let since = performance.now();
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
    if (value !== 'drawn' && performance.now() - since < WORK) continue;
    await nextFrame();
    if (stopped()) { work.return(); return; }
    since = performance.now();
  }
}

let grains, shown = null, next = null;
// Builds a downloaded world inside an entity that is still off. What must leave the memory with it goes on the list `made`.
function* build({ i, root, made }, { lap, podium, sky, reflection, ...files }) {
  const { light, air, furnish } = WORLDS[TRACKS[i].id], place = suns[TRACKS[i].id];
  grains ??= textureOf(grain(), { repeats: true });
  // Blender halves the light so that the strong one fits.
  const ground = flat({ emissiveMap: grains, emissiveVertexColor: true, emissiveIntensity: 2, cull: pc.CULLFACE_NONE });
  made.push(() => ground.destroy());
  for (const [name, { mesh }] of Object.entries(lap)) { show(mesh, files.lights?.ground(name) ?? ground, { parent: root, solid: false }); yield; }
  const heavens = createSky(sky, root);
  made.push(() => { for (const look of heavens.looks) look.destroy(); });
  yield;
  const shadows = yield* createShadowLayer(trackLayout(i), root, made);
  const things = createThings(files, root);
  made.push(things.free);
  const life = yield* furnish(things, files, heavens, root, made);
  const atlas = yield* createReflection(reflection);
  made.push(() => atlas.destroy());
  yield* rehearse(root);
  return { heavens, shadows, things, podium, move: life?.move, appear() { lightUp(atlas, light, place); setAir(air); root.enabled = true; } };
}
// The graphics chip prepares each kind of material the first time it is drawn. So everything is drawn once with no size, a few things
// per picture. The first world needs none of this, because the whole game rehearses with it (draw/rehearsal.js).
const TOGETHER = 6;
function* rehearse(root) {
  if (!shown) return;
  const parts = root.findComponents('render').map((render) => ({ e: render.entity, items: render.meshInstances.map((mi) => ({ mi, cull: mi.cull, count: mi.instancingCount })) }));
  for (const { e } of parts) e.enabled = false;
  root.setLocalScale(0, 0, 0);
  root.enabled = true;
  for (let first = 0; first < parts.length; first += TOGETHER) {
    const now = parts.slice(first, first + TOGETHER);
    for (const { e, items } of now) {
      for (const { mi, count } of items) { mi.cull = false; if (count) mi.instancingCount = 1; }
      e.enabled = true;
    }
    rehearseFlipped(true);
    try { yield 'drawn'; } finally { rehearseFlipped(false); }
    for (const { e, items } of now) {
      for (const { mi, cull, count } of items) { mi.cull = cull; if (count) mi.instancingCount = count; }
      e.enabled = false;
    }
  }
  root.enabled = false;
  root.setLocalScale(1, 1, 1);
  for (const { e } of parts) e.enabled = true;
}
function* clear({ root, made, kept }) {
  root.destroy();
  for (const free of [...made, ...kept]) { yield; free(); }
}
function change() {
  const before = shown;
  shown = next;
  next = null;
  if (before) before.root.enabled = false;
  shown.world.appear();
  useTrack(shown.i);
  if (before) slowly(clear(before));
}

// Downloads and builds a world, unless it is already here. Another choice takes the place of one in progress.
function bring(i) {
  if (next?.i === i) return next.arrival;
  forget();
  const mine = next = { i, controller: new AbortController(), kept: [], made: [], root: new pc.Entity('world') };
  mine.root.enabled = false;
  app.root.addChild(mine.root);
  mine.arrival = arrive(mine);
  return mine.arrival;
}
async function arrive(mine) {
  const { signal } = mine.controller;
  function keep(free) {
    if (signal.aborted) free();
    else mine.kept.push(free);
  }
  try {
    const files = await WORLDS[TRACKS[mine.i].id].load({ keep, signal });
    if (!signal.aborted) mine.world = await slowly(build(mine, files), () => signal.aborted);
    if (!signal.aborted && mine.wanted) change();
  } catch (error) {
    if (!signal.aborted) throw error;
  }
}
function forget() {
  if (!next) return;
  next.controller.abort();
  slowly(clear(next));
  next = null;
}

// The world that the game opens with.
export async function loadWorld() {
  showTrack(current);
  await next.arrival;
}

// Says if the world that someone chose can appear at once. If not, its download starts, and another one in progress stops.
export function worldReady(i) {
  if (shown?.i === i) { forget(); return true; }
  bring(i);
  return Boolean(next.world);
}
// Changes the world now, or as soon as it arrives.
export function showTrack(i) {
  if (shown?.i === i) return forget();
  bring(i);
  next.wanted = true;
  if (next.world) change();
}
// The track on the screen, or the one about to take its place.
export const chosenTrack = () => (next?.wanted ? next.i : current);

// The shapes of the podium of the track on the screen.
export const podiumShapes = () => shown.world.podium;

// Before each picture, after each view aims at its place. `whole` also shows the things that no view sees.
export function lookAtWorld(cameras, whole) {
  const { things, heavens, shadows, move } = shown.world, places = cameras.map(({ from }) => from);
  move?.(race.clock, places);
  things.show(cameras, whole);
  places.forEach((place, j) => moveTo(heavens.entities[j], place));
  for (const { e, middle } of shadows.pieces) e.enabled = places.some(({ x, z }) => Math.hypot(middle.x - x, middle.z - z) < REACH);
}
