// Entry point for the presentation film: opens PlayCanvas on WebGPU without starting the game loop.
import * as pc from 'playcanvas';
import * as THREE from 'three';
import { openScreen } from '../../packages/game/src/draw/screen.js';
import { loadItems } from '../../packages/game/src/draw/models.js';

// Deterministic PRNG scoped to simulation steps so PlayCanvas entity GUIDs and async track loads
// stay on native Math.random and never collide or shift simulation state.
const nativeRandom = Math.random;
let rng = 12345;
function simRandom() {
  rng = (rng + 0x6D2B79F5) | 0;
  let t = Math.imul(rng ^ (rng >>> 15), 1 | rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function resetRandom(seed = 12345) {
  rng = seed;
}
function withSimRandom(fn) {
  const prev = Math.random;
  Math.random = simRandom;
  try { return fn(); } finally { Math.random = prev; }
}

// Keep only the PlayCanvas screen visible; none of the game's UI or loop runs here.
for (const el of [...document.body.children]) {
  if (el.id !== 'screen') el.hidden = true;
}

window.filmReady = (async () => {
  await openScreen();
  await loadItems();

  // Capture the three instanced smoke groups added by smoke.js before animation.js imports it.
  const screenMod = await import('../../packages/game/src/draw/screen.js');
  const beforeSmoke = new Set(screenMod.app.root.children);
  const smokeMod = await import('../../packages/game/src/world/smoke.js');
  const smokeGroups = screenMod.app.root.children.filter((e) => !beforeSmoke.has(e));

  // Modules that allocate GPU buffers at import time must load after openScreen().
  const [
    turnsMod,
    trackMod,
    tracksMod,
    sceneryMod,
    particlesMod,
    kartMod,
    flagMod,
    heroesMod,
    animationMod,
    stateMod,
    transformationsMod,
    missileMod,
    utilMod,
    pageMod,
  ] = await Promise.all([
    import('../../packages/game/src/draw/turns.js'),
    import('../../packages/game/src/world/track.js'),
    import('../../packages/game/src/world/tracks.js'),
    import('../../packages/game/src/world/scenery.js'),
    import('../../packages/game/src/world/particles.js'),
    import('../../packages/game/src/kart/kart.js'),
    import('../../packages/game/src/kart/flag.js'),
    import('../../packages/game/src/heroes.js'),
    import('../../packages/game/src/race/animation.js'),
    import('../../packages/game/src/race/state.js'),
    import('../../packages/game/src/powers/transformations.js'),
    import('../../packages/game/src/powers/effects/missile.js'),
    import('../../packages/game/src/util.js'),
    import('./page.js'),
  ]);

  window.teaser = pageMod.createTeaser({
    pc,
    THREE,
    resetRandom,
    withSimRandom,
    screenMod,
    turnsMod,
    trackMod,
    tracksMod,
    sceneryMod,
    particlesMod,
    smokeMod,
    smokeGroups,
    kartMod,
    flagMod,
    heroesMod,
    animationMod,
    stateMod,
    transformationsMod,
    missileMod,
    utilMod,
  });

  return { webgpu: Boolean(screenMod.device.isWebGPU) };
})();
