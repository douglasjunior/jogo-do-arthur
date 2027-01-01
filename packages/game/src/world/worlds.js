// What each track downloads and the colors of its light and air. The direction of the light is in suns.json, which the Blender scripts read too.
import * as pc from 'playcanvas';
import { loadModel, loadPicture, loadPlaces, loadTexture } from '../draw/models.js';
import { createBattle } from './battle.js';
import { createComputer, createLights } from './computer.js';
import { createMeadow } from './meadow.js';
import { createMorning } from './morning.js';
import { createWater } from './waterfalls.js';
import { createStrings, createWinter } from './winter.js';

// Every file goes on the list `kept`, so that the track can leave the memory.
async function loadThings(name, places, kept) {
  const [list, near, nearPicture, far, farPicture] = await Promise.all([loadPlaces(places, kept), loadModel(`${name}-near.glb`, kept), loadTexture(`${name}-near.ktx2`, kept), loadModel(`${name}-far.glb`, kept), loadTexture(`${name}-far.ktx2`, kept)]);
  return { places: list, versions: [{ shapes: near, picture: nearPicture }, { shapes: far, picture: farPicture }] };
}
async function loadGround(track, kept) {
  const [lap, podium, sky, reflection, shade] = await Promise.all([
    loadModel(`${track}-lap.glb`, kept), loadModel(`podium-${track}.glb`, kept),
    loadTexture(`${track}-sky.ktx2`, kept), loadPicture(`${track}-reflection.webp`, kept),
    loadTexture(`${track}-shade.ktx2`, kept, 'clamp', false),
  ]);
  return { lap, podium, sky, reflection, shade };
}

export const WORLDS = {
  clouds: {
    light: { color: new pc.Color(1, 0.96, 0.88), sun: 3.3, sky: 1.35 },
    air: { color: new pc.Color(0.812, 0.918, 1), near: 150, far: 560 },
    async load(kept) {
      const [ground, things, lamps] = await Promise.all([loadGround('clouds', kept), loadThings('kingdom', 'clouds-things', kept), loadModel('kingdom-lamps.glb', kept)]);
      return { ...ground, ...things, lamps };
    },
    furnish: createMorning,
  },
  candy: {
    light: { color: new pc.Color(1, 0.967, 0.906), sun: 3.2, sky: 1.25 },
    air: { color: new pc.Color(1, 0.863, 0.926), near: 150, far: 520 },
    async load(kept) {
      const [ground, things] = await Promise.all([loadGround('candy', kept), loadThings('sweets', 'candy-sweets', kept)]);
      return { ...ground, ...things };
    },
    * furnish(things, { places }) { yield* things.stand(places); },
  },
  blocks: {
    light: { color: new pc.Color(1, 0.86, 0.66), sun: 3.4, sky: 1.7 },
    air: { color: new pc.Color(1, 0.682, 0.486), near: 150, far: 500 },
    async load(kept) {
      const [ground, things, lamps] = await Promise.all([loadGround('blocks', kept), loadThings('meadow', 'blocks-things', kept), loadModel('meadow-lamps.glb', kept)]);
      return { ...ground, ...things, lamps };
    },
    furnish: createMeadow,
  },
  stars: {
    light: { color: new pc.Color(1, 0.84, 0.64), sun: 3.4, sky: 2.1 },
    air: { color: new pc.Color(0.549, 0.416, 0.384), near: 170, far: 560 },
    async load(kept) {
      const [ground, things, lamps] = await Promise.all([loadGround('stars', kept), loadThings('outpost', 'stars-things', kept), loadModel('outpost-lamps.glb', kept)]);
      return { ...ground, ...things, lamps };
    },
    furnish: createBattle,
  },
  motherboard: {
    light: { color: new pc.Color(1, 0.96, 0.88), sun: 3.2, sky: 1.9 },
    air: { color: new pc.Color(0.498, 0.89, 0.863), near: 170, far: 600 },
    async load(kept) {
      const [ground, things, lamps, board, room] = await Promise.all([loadGround('motherboard', kept), loadThings('computer', 'motherboard-things', kept), loadModel('computer-lamps.glb', kept), loadTexture('motherboard-board.ktx2', kept, 'repeat'), loadTexture('motherboard-room.ktx2', kept)]);
      const lights = createLights(board, room, ground.shade);
      kept.keep(lights.free);
      return { ...ground, ...things, lamps, lights };
    },
    furnish: createComputer,
  },
  mushrooms: {
    light: { color: new pc.Color(1, 0.95, 0.86), sun: 3.2, sky: 1.35 },
    air: { color: new pc.Color(0.745, 0.961, 1), near: 200, far: 520 },
    async load(kept) {
      const [ground, places, near, far, lamps] = await Promise.all([
        loadGround('mushrooms', kept), loadPlaces('mushrooms-things', kept),
        loadModel('town-near.glb', kept), loadModel('town-far.glb', kept), loadModel('town-lamps.glb', kept),
      ]);
      // Warm reflected light keeps the painted caps bright on the side facing away from the sun.
      const paint = {
        diffuseVertexColor: true, emissiveVertexColor: true, emissive: new pc.Color(1, 0.91, 0.86), emissiveIntensity: 0.71,
        specular: new pc.Color(0.14, 0.14, 0.14), gloss: 0.62,
      };
      return { ...ground, places, lamps, versions: [near, far].map((shapes) => ({ shapes, paint, shade: 0.72 })) };
    },
    * furnish(things, { places }) { yield* things.stand(places); },
  },
  waterfalls: {
    light: { color: new pc.Color(1, 0.94, 0.82), sun: 3, sky: 1.4 },
    air: { color: new pc.Color(0.808, 0.941, 0.98), near: 125, far: 520 },
    async load(kept) {
      const [ground, things, lamps, current, sheet, haze, threads] = await Promise.all([loadGround('waterfalls', kept), loadThings('citadel', 'waterfalls-things', kept), loadModel('citadel-lamps.glb', kept), ...['current', 'sheet', 'haze', 'threads'].map((name) => loadTexture(`waterfalls-${name}.ktx2`, kept, 'repeat'))]);
      const lights = createWater(current, sheet, haze, threads);
      kept.keep(lights.free);
      return { ...ground, ...things, lamps, lights };
    },
    * furnish(things, { places, lights }) {
      yield* things.stand(places);
      return { move: lights.move };
    },
  },
  northPole: {
    light: { color: new pc.Color(0.93, 0.95, 1), sun: 3.6, sky: 2.4 },
    air: { color: new pc.Color(0.267, 0.396, 0.69), near: 130, far: 620 },
    async load(kept) {
      const [ground, things, lamps] = await Promise.all([loadGround('northPole', kept), loadThings('village', 'northPole-things', kept), loadModel('village-lamps.glb', kept)]);
      const lights = createStrings();
      kept.keep(lights.free);
      return { ...ground, ...things, lamps, lights };
    },
    furnish: createWinter,
  },
};
