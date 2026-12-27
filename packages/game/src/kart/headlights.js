import * as THREE from 'three';
import { box, addMesh } from './parts.js';

// Lit headlights are made of a glowing lens, a halo, and a beam on the ground.
// The texture is white with opacity calculated for each pixel,
// so the gradient stays smooth on all devices. The material supplies the color.
function lightTexture(l, a, force) {
  const data = new Uint8Array(l * a * 4).fill(255);
  for (let y = 0; y < a; y++)
    for (let x = 0; x < l; x++)
      data[(y * l + x) * 4 + 3] = Math.round(255 * force((x + 0.5) / l, (y + 0.5) / a));
  const t = new THREE.DataTexture(data, l, a);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const soft = (v) => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };
const glowTexture = lightTexture(128, 128, (x, y) => soft(1 - Math.hypot(x - 0.5, y - 0.5) * 2) ** 1.6);
// The beam widens and fades from y = 0 by the kart to y = 1 at its tip.
const beamTexture = lightTexture(128, 256, (x, y) =>
  soft(1 - Math.abs(x - 0.5) / (0.16 + 0.32 * y)) * soft(y / 0.08) * soft(1 - y));

const lights = new Map(); // Cache one light per color.
function lightMaterials(lightColor) {
  if (lights.has(lightColor)) return lights.get(lightColor);
  const common = { color: lightColor, transparent: true, depthWrite: false, fog: false };
  const light = {
    lens: new THREE.MeshBasicMaterial({ color: new THREE.Color(lightColor).lerp(new THREE.Color(0xffffff), 0.35) }),
    flash: new THREE.SpriteMaterial({ map: glowTexture, ...common }),
    // The offset prevents the beam and asphalt from flickering where they overlap.
    beam: new THREE.MeshBasicMaterial({ map: beamTexture, opacity: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...common }),
  };
  lights.set(lightColor, light);
  return light;
}
const groundBeam = new THREE.PlaneGeometry(3.4, 8).rotateX(-Math.PI / 2).rotateY(Math.PI);

export function addHeadlights(g, body, lightColor = 0xffe878) {
  const light = lightMaterials(lightColor);
  for (const x of [-0.55, 0.55]) {
    addMesh(body, box(0.46, 0.46, 0.1), 0x3c4260, x, 0.98, 1.79);
    const lens = addMesh(body, box(0.36, 0.36, 0.12), 0xffffff, x, 0.98, 1.83);
    lens.material = light.lens;
    lens.castShadow = false;
    const glow = new THREE.Sprite(light.flash);
    glow.position.set(x, 0.98, 2.0);
    glow.scale.setScalar(1.25);
    body.add(glow);
    const beam = new THREE.Mesh(groundBeam, light.beam);
    beam.position.set(x * 1.3, 0.09, 6.1);
    g.add(beam);
  }
}
