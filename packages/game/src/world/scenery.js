import * as THREE from 'three';
import { TRACKS } from './tracks.js';
import { trackLayout } from './track.js';
import * as clouds from './themes/clouds.js';
import * as candy from './themes/candy.js';
import * as blocks from './themes/blocks.js';
import * as northPole from './themes/north-pole.js';
import * as stars from './themes/stars.js';
import * as motherboard from './themes/motherboard.js';

// Build each track's world once in small pieces and keep it cached.
const THEMES = { clouds, candy, blocks, northPole, stars, motherboard };
const worlds = TRACKS.map((p) => ({ theme: THEMES[p.theme], group: new THREE.Group(), buildIterator: null, ready: false }));

export const worldSky = (i) => worlds[i].theme.sky;
export const worldGroup = (i) => worlds[i].group;

// Animate blinking lights and falling snow in worlds that have them.
export const animateWorld = (i, time) => worlds[i].group.userData.animate?.(time);

// Work on the world until the deadline. Returns true when it is ready.
export function buildWorldUntil(i, until = Infinity) {
  const m = worlds[i];
  if (m.ready) return true;
  m.buildIterator ??= m.theme.build(m.group, trackLayout(i));
  do m.ready = m.buildIterator.next().done; while (!m.ready && performance.now() < until);
  if (m.ready) {
    m.buildIterator = null;
    // Static scenery can reuse its world transforms across frames.
    m.group.updateMatrixWorld(true);
    m.group.traverse((o) => { o.matrixAutoUpdate = false; });
  }
  return m.ready;
}
