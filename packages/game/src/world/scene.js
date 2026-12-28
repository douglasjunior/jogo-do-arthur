import * as THREE from 'three';
import { $ } from '../util.js';
import { current, useTrack } from './track.js';
import { look } from '../look/look.js';
import { buildWorldUntil, worldSky, worldGroup } from './scenery.js';

export const screen = $('screen');
export const render = new THREE.WebGLRenderer({ canvas: screen, antialias: true });
look.prepare(render);

export const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.Fog(0xffffff);
const skyLight = new THREE.HemisphereLight(0xffffff, 0xffffff, 2.1);
scene.add(skyLight);

export const sun = new THREE.DirectionalLight(0xfff1d0, 2.4);
sun.castShadow = true;
// A large shadow map over a small area keeps shadows crisp and steady near the headlights.
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 160 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 2.5;
scene.add(sun, sun.target);

const sunOffset = new THREE.Vector3(); // From the lit spot to the shadow light.

// Switch the track and its world, including the sky and fog.
let world = null;
export function showTrack(i) {
  useTrack(i);
  buildWorldUntil(i);
  if (world) scene.remove(world);
  world = worldGroup(i);
  scene.add(world);
  const sky = worldSky(i), { backgroundColor, fogColor, fogNear, fogFar, sunOffset: offset = [35, 70, 25] } = sky;
  scene.background.setHex(backgroundColor);
  scene.fog.color.setHex(fogColor);
  scene.fog.near = fogNear; scene.fog.far = fogFar;
  look.light(scene, { skyLight, sun }, sky);
  sunOffset.set(...offset);
}
showTrack(current);

export function illuminate(p) {
  sun.target.position.copy(p);
  sun.position.copy(p).add(sunOffset);
}
