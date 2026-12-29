// The world of the track. Its light was worked out in Blender (art/candy_lap.py) and is already in the colors of its points.
import * as pc from 'playcanvas';
import { app, device, litLayers, setAir, skyLayers } from '../draw/screen.js';
import { flat, show, textureOf } from '../draw/materials.js';
import { loadModel, loadPicture, loadTexture } from '../draw/models.js';
import { moveTo } from '../draw/turns.js';
import suns from './suns.json';
import { TRACKS } from './tracks.js';
import { trackLayout, useTrack } from './track.js';
import { createSweets, loadSweets } from './sweets.js';

const LIGHT = { color: new pc.Color(1, 0.967, 0.906), sun: 3.2, sky: 1.25 };
const AIR = { color: new pc.Color(1, 0.863, 0.926), near: 150, far: 520 };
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
  return skyLayers().map((layer) => show(mesh, look, { solid: false, always: true, layers: [layer] }));
}

// The light comes from where the sun, or the moon, is in the sky, but from higher up, or the shadows would cross the whole road.
function sunlight({ around, lightUp: up }) {
  const a = around * pc.math.DEG_TO_RAD, e = up * pc.math.DEG_TO_RAD;
  return new pc.Vec3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
}

// Karts shine with the sky of their track.
function lightUp(picture) {
  const WIDTH = 1024, HEIGHT = 512, turned = document.createElement('canvas'), x = turned.getContext('2d');
  turned.width = WIDTH; turned.height = HEIGHT;
  // The engine goes the other way around the sky and starts at +z.
  x.scale(-1, 1);
  for (const shift of [-1.75, -0.75, 0.25]) x.drawImage(picture, shift * WIDTH, 0, WIDTH, HEIGHT);
  const around = new pc.Texture(device, { width: WIDTH, height: HEIGHT, format: pc.PIXELFORMAT_SRGBA8, mipmaps: false, flipY: false, projection: pc.TEXTUREPROJECTION_EQUIRECT, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
  around.setSource(turned);
  app.scene.envAtlas = pc.EnvLighting.generateAtlas(pc.EnvLighting.generateLightingSource(around));
  app.scene.skyboxIntensity = LIGHT.sky;
  const sun = new pc.Entity('sun'), towards = sunlight(suns.candy);
  sun.addComponent('light', { type: 'directional', color: LIGHT.color, intensity: LIGHT.sun / Math.PI, layers: litLayers(), castShadows: true, shadowResolution: SHADOW.size, shadowDistance: SHADOW.far, numCascades: 1, shadowType: pc.SHADOW_PCF3_32F, normalOffsetBias: 0.04, shadowBias: 0.15, shadowIntensity: SHADOW.darkness });
  sun.setRotation(new pc.Quat().setFromDirections(new pc.Vec3(0, -1, 0), towards.mulScalar(-1)));
  app.root.addChild(sun);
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
  return pieces;
}

let shadows = [], skies = [], showSweets;
export async function loadWorld() {
  const [lap, sweets, sky, reflection] = await Promise.all([loadModel('candy-lap.glb'), loadSweets(), loadTexture('candy-sky.ktx2'), loadPicture('candy-reflection.webp')]);
  // Blender halves the light so that the strong one fits.
  const ground = flat({ emissiveMap: textureOf(grain(), { repeats: true }), emissiveVertexColor: true, emissiveIntensity: 2, cull: pc.CULLFACE_NONE });
  for (const { mesh } of Object.values(lap)) show(mesh, ground, { solid: false });
  showSweets = createSweets(sweets);
  skies = createSky(sky);
  lightUp(reflection);
  setAir(AIR);
  shadows = createShadowLayer(trackLayout(0));
}

// A track can be shown once its world is loaded.
export const worldReady = (i) => TRACKS[i].id === 'candy';
export const showTrack = (i) => useTrack(i);

// Before each picture: where the views are and the point that each one looks at.
export function lookAtWorld(cameras) {
  const places = cameras.map(({ from }) => from);
  showSweets(cameras);
  places.forEach((place, j) => moveTo(skies[j], place));
  for (const { e, middle } of shadows) e.enabled = places.some(({ x, z }) => Math.hypot(middle.x - x, middle.z - z) < REACH);
}
