// Each character's face, photographed from its 3D model. Lists and name tags use it to show who is who.
import { photograph, studioLayer } from '../draw/screen.js';
import { colorOf } from '../draw/materials.js';
import { withFlash } from '../world/scenery.js';
import { createHead, headBox, loadHero } from '../kart/kart.js';

const SIZE = 128, FOV = 24; // Pixels and degrees.
const FLASH_FROM = { x: 0.05, y: 0.3, z: 1 }; // Beside and above the camera, so that the face keeps some volume.
const pictures = new Map(), faces = new Map(); // The photos, and their addresses for the page.

export function buildPortrait(hero) {
  if (pictures.has(hero)) return;
  const head = createHead(hero, { layers: [studioLayer()] }), { center: to, halfExtents: half } = headBox(hero);
  const distance = (Math.max(half.x, half.y) * 1.02) / Math.tan((FOV * Math.PI) / 360) + half.z;
  const from = { x: to.x + distance * 0.22, y: to.y + distance * 0.06, z: to.z + distance };
  const picture = withFlash(FLASH_FROM, () => photograph(SIZE, { from, to, fov: FOV, color: colorOf(hero.colors.kart) }));
  head.destroy();
  pictures.set(hero, picture);
  picture.toBlob((file) => faces.set(hero, `url(${URL.createObjectURL(file)})`));
}
export const hasPortrait = (hero) => faces.has(hero);
export function portraitPicture(hero) {
  buildPortrait(hero);
  return pictures.get(hero);
}

// A round portrait. It stays plain until the hero is downloaded and the picture is ready.
export function createPortrait(hero) {
  const face = document.createElement('i');
  face.className = 'portrait';
  if (hero) {
    face.style.backgroundColor = `#${hero.colors.kart.toString(16).padStart(6, '0')}`;
    loadHero(hero);
  }
  if (hasPortrait(hero)) face.style.backgroundImage = faces.get(hero);
  return face;
}
