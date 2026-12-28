// Hull paint for the rocket kart: plates in slightly different whites with seams, rivets, and a few colored patches.
import * as THREE from 'three';
import { surface } from '../look/look.js';

const toHex = (n) => `#${n.toString(16).padStart(6, '0')}`;
// Plates as [left, top, width, height, shade] on a tile split into 16 units each way. Negative shades are colored patches.
const PLATES = [
  [0, 0, 6, 4, 0], [6, 0, 4, 4, 1], [10, 0, 6, 3, 2], [10, 3, 3, 3, 0], [13, 3, 3, 3, -2],
  [0, 4, 3, 5, 2], [3, 4, 5, 3, 1], [8, 4, 2, 3, -1], [3, 7, 7, 4, 0], [10, 6, 6, 5, 1],
  [0, 9, 3, 7, 1], [3, 11, 4, 2, -1], [3, 13, 4, 3, 2], [7, 11, 5, 5, 1], [12, 11, 4, 5, 0],
];

let material;
export function hullTexture([base, shade, light, seam, ...patches]) {
  if (material) return material;
  const T = 512, unit = T / 16, screen = document.createElement('canvas');
  screen.width = screen.height = T;
  const x = screen.getContext('2d'), whites = [base, shade, light];
  for (const [a, b, l, t, tone] of PLATES) {
    x.fillStyle = toHex(tone < 0 ? patches[-tone - 1] : whites[tone]);
    x.fillRect(a * unit, b * unit, l * unit, t * unit);
    x.strokeStyle = toHex(seam); x.lineWidth = 5;
    x.strokeRect(a * unit, b * unit, l * unit, t * unit);
    x.fillStyle = toHex(seam);
    for (const u of [a * unit + 12, (a + l) * unit - 12])
      for (const v of [b * unit + 12, (b + t) * unit - 12]) { x.beginPath(); x.arc(u, v, 4, 0, 7); x.fill(); }
  }
  const t = new THREE.CanvasTexture(screen);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  material = surface({ map: t });
  return material;
}
