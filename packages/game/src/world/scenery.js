// The world of the track. Its light was worked out in Blender (art/lap.py) and is already in the colors of the ground.
// Only one world stays in the memory: a new one downloads when someone chooses it, and the one before leaves when the new one appears.
import * as pc from 'playcanvas';
import { app, device, litLayers, setAir, skyLayers } from '../draw/screen.js';
import { flat, show, textureOf } from '../draw/materials.js';
import { moveTo } from '../draw/turns.js';
import suns from './suns.json';
import { TRACKS } from './tracks.js';
import { current, trackLayout, useTrack } from './track.js';
import { createThings } from './things.js';
import { WORLDS } from './worlds.js';
import { race } from '../race/state.js';

const SHADOW = { darkness: 0.6, size: 2048, far: 62 };

// A soft grain that repeats without a seam, for the road and the ground.
const GRAIN = 512, mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
function grain() {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = GRAIN;
  let seed = 5;
  const luck = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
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
function createSky(texture) {
  const ACROSS = 48, UP = 24, RADIUS = 600, spots = [], uvs = [], indices = [], mesh = new pc.Mesh(device);
  for (let j = 0; j <= UP; j++) for (let i = 0; i <= ACROSS; i++) {
    const a = (i / ACROSS - 0.5) * 2 * Math.PI, e = (j / UP - 0.5) * Math.PI;
    spots.push(Math.cos(a) * Math.cos(e) * RADIUS, Math.sin(e) * RADIUS, Math.sin(a) * Math.cos(e) * RADIUS);
    uvs.push(i / ACROSS, 1 - j / UP);
    if (i < ACROSS && j < UP) { const k = j * (ACROSS + 1) + i; indices.push(k, k + 1, k + ACROSS + 2, k, k + ACROSS + 2, k + ACROSS + 1); }
  }
  mesh.setPositions(spots); mesh.setUvs(0, uvs); mesh.setIndices(indices); mesh.update();
  const look = flat({ emissiveMap: texture, cull: pc.CULLFACE_NONE, depthWrite: false, useFog: false });
  return { looks: [look], entities: skyLayers().map((layer) => show(mesh, look, { solid: false, always: true, layers: [layer] })) };
}

// The light comes from where the sun, or the moon, is in the sky, but from higher up, or the shadows would cross the whole road.
function sunlight({ around, lightUp: up }) {
  const a = around * pc.math.DEG_TO_RAD, e = up * pc.math.DEG_TO_RAD;
  return new pc.Vec3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
}

// Karts shine with the sky of their track.
let sun;
function lightUp(picture, light, place) {
  const WIDTH = 1024, HEIGHT = 512, turned = document.createElement('canvas'), x = turned.getContext('2d');
  turned.width = WIDTH; turned.height = HEIGHT;
  // The engine goes the other way around the sky and starts at +z.
  x.scale(-1, 1);
  for (const shift of [-1.75, -0.75, 0.25]) x.drawImage(picture, shift * WIDTH, 0, WIDTH, HEIGHT);
  const around = new pc.Texture(device, { width: WIDTH, height: HEIGHT, format: pc.PIXELFORMAT_SRGBA8, mipmaps: false, flipY: false, projection: pc.TEXTUREPROJECTION_EQUIRECT, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
  around.setSource(turned);
  const source = pc.EnvLighting.generateLightingSource(around), before = app.scene.envAtlas;
  app.scene.envAtlas = pc.EnvLighting.generateAtlas(source);
  app.scene.skyboxIntensity = light.sky;
  for (const texture of [around, source, before]) texture?.destroy();
  if (!sun) {
    sun = new pc.Entity('sun');
    sun.addComponent('light', { type: 'directional', layers: litLayers(), castShadows: true, shadowResolution: SHADOW.size, shadowDistance: SHADOW.far, numCascades: 1, shadowType: pc.SHADOW_PCF3_32F, normalOffsetBias: 0.04, shadowBias: 0.15, shadowIntensity: SHADOW.darkness });
    app.root.addChild(sun);
  }
  Object.assign(sun.light, { color: light.color, intensity: light.sun / Math.PI });
  sun.setRotation(new pc.Quat().setFromDirections(new pc.Vec3(0, -1, 0), sunlight(place).mulScalar(-1)));
}

// The road ignores lights, so shadows fall on a clear layer just above it, in pieces to draw only the near ones.
const ROWS = 25, HALF_WIDTH = 23, REACH = 85; // Meters.
function createShadowLayer({ pos, right }) {
  const dark = new pc.StandardMaterial(), pieces = [];
  Object.assign(dark, { useSkybox: false, useFog: false, shadowCatcher: true, blendType: pc.BLEND_MULTIPLICATIVE, depthWrite: false });
  dark.update();
  for (let first = 0; first < pos.length; first += ROWS) {
    const spots = [], indices = [], mesh = new pc.Mesh(device), at = (i) => (first + i) % pos.length;
    for (let i = 0; i <= ROWS; i++) {
      const p = pos[at(i)], r = right[at(i)];
      for (const d of [-HALF_WIDTH, HALF_WIDTH]) spots.push(p.x + r.x * d, p.y + 0.06, p.z + r.z * d);
      if (i < ROWS) { const k = i * 2; indices.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    }
    mesh.setPositions(spots); mesh.setNormals(pc.calculateNormals(spots, indices)); mesh.setIndices(indices); mesh.update();
    const e = show(mesh, dark);
    e.render.castShadows = false;
    pieces.push({ e, middle: pos[at(ROWS >> 1)] });
  }
  return { pieces, looks: [dark] };
}

let grains, shown = null, next = null;
// Puts a downloaded world on the screen.
function build(i, { lap, sky, reflection, ...files }, kept) {
  const { light, air, furnish } = WORLDS[TRACKS[i].id], place = suns[TRACKS[i].id];
  grains ??= textureOf(grain(), { repeats: true });
  // Blender halves the light so that the strong one fits.
  const ground = flat({ emissiveMap: grains, emissiveVertexColor: true, emissiveIntensity: 2, cull: pc.CULLFACE_NONE });
  const land = Object.values(lap).map(({ mesh }) => show(mesh, ground, { solid: false })), heavens = createSky(sky), shadows = createShadowLayer(trackLayout(i)), things = createThings(files);
  const life = furnish(things, files);
  lightUp(reflection, light, place);
  setAir(air);
  return {
    i, heavens, shadows, things, move: life?.move,
    remove() {
      life?.remove();
      things.remove();
      for (const e of [...land, ...heavens.entities, ...shadows.pieces.map((piece) => piece.e)]) e.destroy();
      for (const look of [ground, ...heavens.looks, ...shadows.looks]) look.destroy();
      for (const free of kept) free();
    },
  };
}
function change() {
  const { i, files, kept } = next, before = shown;
  next = null;
  shown = build(i, files, kept);
  before?.remove();
  useTrack(i);
}

// Downloads a world, unless it is already here. Another choice takes the place of a download in progress.
function bring(i) {
  if (next?.i === i) return next.arrival;
  forget();
  const mine = next = { i, kept: [] };
  mine.arrival = WORLDS[TRACKS[i].id].load(mine.kept).then((files) => {
    if (next !== mine) return free(mine);
    mine.files = files;
    if (mine.wanted) change();
  });
  return mine.arrival;
}
const free = ({ kept }) => { for (const release of kept) release(); };
function forget() {
  if (next?.files) free(next);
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
  return Boolean(next.files);
}
// Changes the world now, or as soon as it arrives.
export function showTrack(i) {
  if (shown?.i === i) return forget();
  bring(i);
  next.wanted = true;
  if (next.files) change();
}
// The track on the screen, or the one about to take its place.
export const chosenTrack = () => (next?.wanted ? next.i : current);

// Before each picture: where the views are and the point that each one looks at.
export function lookAtWorld(cameras) {
  const { things, heavens, shadows, move } = shown, places = cameras.map(({ from }) => from);
  move?.(race.clock);
  things.show(cameras);
  places.forEach((place, j) => moveTo(heavens.entities[j], place));
  for (const { e, middle } of shadows.pieces) e.enabled = places.some(({ x, z }) => Math.hypot(middle.x - x, middle.z - z) < REACH);
}
