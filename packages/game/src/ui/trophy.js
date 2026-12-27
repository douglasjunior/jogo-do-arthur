import * as THREE from 'three';

// The game's original trophy is a two-handled cup with a star on the front and back.
const METALS = { 1: [0xffc21a, 0x7a4300], 2: [0xcdd7e6, 0x3d4660], 3: [0xd07a3c, 0x5a2408] };
const profile = [[0, 0.62], [0.16, 0.62], [0.2, 0.9], [0.34, 1.02], [0.66, 1.3], [0.84, 1.75], [0.9, 2.3], [0.98, 2.36], [0.94, 2.44], [0.82, 2.4], [0.74, 1.8], [0, 1.3]];
const cup = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 40);
const handle = new THREE.TorusGeometry(0.4, 0.09, 12, 30, Math.PI * 1.25);
const foot = new THREE.CylinderGeometry(0.42, 0.62, 0.24, 40), base = new THREE.BoxGeometry(1.3, 0.42, 1.3);
const shape = new THREE.Shape();
for (let i = 0; i < 10; i++) {
  const r = i % 2 ? 0.16 : 0.36, a = Math.PI / 2 + (i * Math.PI) / 5;
  shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
}
const star = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });

export const metalColor = (place) => METALS[place][0];

export function createTrophy(place) {
  const [cupColor, shadow] = METALS[place], g = new THREE.Group();
  const metal = new THREE.MeshPhongMaterial({ color: cupColor, emissive: shadow, emissiveIntensity: 0.45, specular: 0xffffff, shininess: 70, side: THREE.DoubleSide });
  const brightness = new THREE.MeshPhongMaterial({ color: 0xfffaf0, emissive: cupColor, emissiveIntensity: 0.35, specular: 0xffffff, shininess: 60 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x3b2a78 });
  const put = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  put(base, dark, 0, 0.21, 0);
  put(foot, metal, 0, 0.54, 0);
  put(cup, metal, 0, 0, 0);
  put(handle, metal, 0.95, 1.85, 0).rotation.z = -Math.PI * 0.62;
  put(handle, metal, -0.95, 1.85, 0).rotation.set(0, Math.PI, -Math.PI * 0.62);
  put(star, brightness, 0, 1.82, 0.78);
  put(star, brightness, 0, 1.82, -0.78).rotation.y = Math.PI;
  return g;
}
