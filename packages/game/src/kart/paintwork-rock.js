// Rocker paintwork includes flames for the skin and kart and a lightning decal for the hood.
import * as THREE from 'three';

const toHex = (n) => `#${n.toString(16).padStart(6, '0')}`;
function createTexture(l, a, paint) {
  const screen = document.createElement('canvas');
  screen.width = l; screen.height = a;
  paint(screen.getContext('2d'));
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Flames span the full width from y = 0 down to their individual heights.
function flameTips(x, flameWidth, heights, fillColor, outline) {
  const step = flameWidth / heights.length;
  x.beginPath();
  x.moveTo(-step, -40);
  x.lineTo(-step, 10);
  for (let i = -1; i <= heights.length; i++) {
    const a = heights[(i + heights.length) % heights.length], e = i * step;
    // Each tongue of fire follows an S-curve with a tip that droops sideways.
    x.bezierCurveTo(e + step * 0.05, a * 0.45, e + step * 0.42, a * 0.55, e + step * 0.22, a);
    x.bezierCurveTo(e + step * 0.95, a * 0.72, e + step * 0.62, a * 0.3, e + step, 10);
  }
  x.lineTo(flameWidth + step, -40);
  x.closePath();
  x.fillStyle = fillColor; x.fill();
  if (outline) { x.strokeStyle = outline; x.lineWidth = 7; x.lineJoin = 'round'; x.stroke(); }
}
function fire(x, flameWidth, heights, outline) {
  flameTips(x, flameWidth, heights, '#d9281c', outline);
  flameTips(x, flameWidth, heights.map((a) => a * 0.74), '#ff7a1c');
  flameTips(x, flameWidth, heights.map((a) => a * 0.46), '#ffd23c');
}

// Tattoo flames start at the cuff, at the top of the image, and climb along the arm or hand.
const skins = new Map();
export function flamesOnSkin(skin) {
  if (!skins.has(skin)) skins.set(skin, new THREE.MeshLambertMaterial({ map: createTexture(512, 256, (x) => {
    x.fillStyle = toHex(skin); x.fillRect(0, 0, 512, 256);
    fire(x, 512, [205, 160, 215, 175, 200, 150], '#1d1416');
  }) }));
  return skins.get(skin);
}

// Flames run along the sides of the kart from front to back.
const doors = new Map();
export function flamesOnDoor(side) {
  if (!doors.has(side)) doors.set(side, new THREE.MeshLambertMaterial({ transparent: true, map: createTexture(1024, 156, (x) => {
    if (side > 0) { x.translate(0, 156); x.rotate(-Math.PI / 2); } else { x.translate(1024, 0); x.rotate(Math.PI / 2); }
    fire(x, 156, [900, 640, 980, 560]);
  }) }));
  return doors.get(side);
}

// The hood decal puts a lightning bolt inside a star.
export const lightningDrawing = () => createTexture(256, 256, (x) => {
  x.lineJoin = 'round';
  x.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 62 : 118, a = -Math.PI / 2 + (i * Math.PI) / 5; x.lineTo(128 + Math.cos(a) * r, 134 + Math.sin(a) * r); }
  x.closePath();
  x.fillStyle = '#d8262c'; x.fill();
  x.strokeStyle = '#f2f4fa'; x.lineWidth = 9; x.stroke();
  x.beginPath();
  for (const [a, b] of [[150, 40], [84, 146], [124, 146], [104, 226], [176, 112], [134, 112]]) x.lineTo(a, b);
  x.closePath();
  x.strokeStyle = '#17171d'; x.lineWidth = 14; x.stroke();
  x.fillStyle = '#ffd93b'; x.fill();
});
