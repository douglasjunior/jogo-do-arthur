// The light of the headlights: a halo around each lamp and a beam on the ground. The lamps themselves are part of the model.
import * as pc from 'playcanvas';
import { device } from '../draw/screen.js';
import { colorOf, flat, show, textureOf } from '../draw/materials.js';

// How far to the side, how high and how far forward the lamps shine, as modeled in art/.
const LAMP = [0.52, 1, 1.94];
const LAMPS = { dinoboy: [0.5, 1.03, 1.87], santaClaus: [0.62, 0.98, 2.03], kartodactyl: [0.5, 0.98, 1.93], nightMonkey: [0.74, 1, 1.87], astrocar: [0.72, 0.9, 1.86], adventurer: [0.62, 0.96, 2.17], dartkart: [1.18, 0.7, 2.39], mechamelow: [0.583, 0.748, 2.07] };
const HALO = 1.25, BEAM_WIDTH = 3.4, BEAM_START = 2.1, BEAM_END = 10.1, BEAM_HEIGHT = 0.09; // Meters.

// A white picture that is more or less see-through at each point, so that the same one serves every color.
function lightPicture(width, height, force) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = width; c.height = height;
  const image = x.createImageData(width, height);
  image.data.fill(255);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) image.data[(j * width + i) * 4 + 3] = Math.round(255 * force((i + 0.5) / width, (j + 0.5) / height));
  x.putImageData(image, 0, 0);
  return textureOf(c);
}
const soft = (v) => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };

let pictures;
const looks = new Map(); // By color.
function looksOf(color) {
  pictures ??= {
    halo: lightPicture(128, 128, (x, y) => soft(1 - Math.hypot(x - 0.5, y - 0.5) * 2) ** 1.6),
    // It widens and fades from the kart, at y = 0, to its tip.
    beam: lightPicture(128, 256, (x, y) => soft(1 - Math.abs(x - 0.5) / (0.16 + 0.32 * y)) * soft(y / 0.08) * soft(1 - y)),
  };
  if (!looks.has(color)) {
    const light = (picture, options) => flat({ emissive: colorOf(color), opacityMap: picture, opacityMapChannel: 'a', blendType: pc.BLEND_NORMAL, depthWrite: false, cull: pc.CULLFACE_NONE, useFog: false, ...options });
    // The bias keeps the beam and the road from flickering where they nearly touch.
    looks.set(color, { halo: light(pictures.halo), beam: light(pictures.beam, { opacity: 0.6, depthBias: -4, slopeDepthBias: -4 }) });
  }
  return looks.get(color);
}

// One shape with a rectangle per lamp. `corners` gives the four of each, from the start of the picture.
function pair(corners) {
  const mesh = new pc.Mesh(device);
  mesh.setPositions([-1, 1].flatMap((side) => corners(side).flat()));
  mesh.setUvs(0, [0, 1].flatMap(() => [0, 0, 1, 0, 1, 1, 0, 1]));
  mesh.setIndices([0, 4].flatMap((k) => [k, k + 1, k + 2, k, k + 2, k + 3]));
  mesh.update();
  return mesh;
}

// The halo moves with the body of the kart, and the beam stays on the ground. `beams` is false where there is no ground ahead.
export function addHeadlights(group, body, hero, beams) {
  const [x, y, z] = LAMPS[hero.id] ?? LAMP, half = HALO / 2, wide = BEAM_WIDTH / 2, { halo, beam } = looksOf(hero.colors.headlight ?? 0xffe878);
  show(pair((s) => [[s * x - half, y + half, z], [s * x + half, y + half, z], [s * x + half, y - half, z], [s * x - half, y - half, z]]), halo, { parent: body, solid: false });
  if (beams) show(pair((s) => [[s * x * 1.3 - wide, BEAM_HEIGHT, BEAM_START], [s * x * 1.3 + wide, BEAM_HEIGHT, BEAM_START], [s * x * 1.3 + wide, BEAM_HEIGHT, BEAM_END], [s * x * 1.3 - wide, BEAM_HEIGHT, BEAM_END]]), beam, { parent: group, solid: false });
}
