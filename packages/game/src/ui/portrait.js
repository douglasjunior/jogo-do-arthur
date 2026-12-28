// Each character's face, photographed from its 3D model. Lists and name tags use it to show who is who.
import * as THREE from 'three';
import { createStandingDriver } from '../kart/driver-standing.js';
import { look } from '../look/look.js';
import { render } from '../world/scene.js';

const SIZE = 128; // Pixels.
const pictures = new Map();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
// The same kinds of light and fog as the race, so the materials reuse their shaders.
scene.fog = new THREE.Fog(0xffffff, 500, 1000);
const sun = new THREE.DirectionalLight(), skyLight = new THREE.HemisphereLight();
sun.position.set(3, 6, 8);
sun.castShadow = true;
scene.add(skyLight, sun);
look.light(scene, { skyLight, sun }, { high: 0xffffff, low: 0xb9b2d6, backgroundColor: 0xffffff, light: 2.4, sunIntensity: 2.2, sunOffset: [3, 6, 8] });
const bounds = new THREE.Box3(), center = new THREE.Vector3(), size = new THREE.Vector3();

function photograph(hero) {
  const { group, head } = createStandingDriver(hero);
  scene.add(group);
  scene.background = new THREE.Color(hero.colors.kart);
  group.updateMatrixWorld(true);
  bounds.setFromObject(head);
  bounds.getCenter(center);
  bounds.getSize(size);
  const distance = (Math.max(size.x, size.y) * 0.51) / Math.tan((camera.fov * Math.PI) / 360) + size.z / 2;
  camera.position.set(center.x + distance * 0.22, center.y + distance * 0.06, center.z + distance);
  camera.lookAt(center);
  // Drawn in a corner of the game's canvas and copied at once. The next frame covers it.
  const side = SIZE / render.getPixelRatio(), picture = document.createElement('canvas');
  picture.width = picture.height = SIZE;
  render.setScissorTest(true);
  render.setViewport(0, 0, side, side); render.setScissor(0, 0, side, side);
  look.draw(render, scene, camera);
  picture.getContext('2d').drawImage(render.domElement, 0, render.domElement.height - SIZE, SIZE, SIZE, 0, 0, SIZE, SIZE);
  scene.remove(group);
  return { picture, url: `url(${picture.toDataURL()})` };
}

// Work on a portrait until the deadline. Returns true once it is ready.
export function buildPortrait(hero, until) {
  if (!pictures.has(hero) && createStandingDriver.buildUntil(hero, until)) pictures.set(hero, photograph(hero));
  return pictures.has(hero);
}
export const hasPortrait = (hero) => pictures.has(hero);
export function portraitPicture(hero) {
  buildPortrait(hero, Infinity);
  return pictures.get(hero).picture;
}

// A round portrait. It stays plain until the picture is ready.
export function createPortrait(hero) {
  const face = document.createElement('i');
  face.className = 'portrait';
  if (hero) face.style.backgroundColor = `#${hero.colors.kart.toString(16).padStart(6, '0')}`;
  if (hasPortrait(hero)) face.style.backgroundImage = pictures.get(hero).url;
  return face;
}
