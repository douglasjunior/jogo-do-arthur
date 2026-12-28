import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { flamesOnSkin } from './paintwork-rock.js';
import { finishInUse, surface } from '../look/look.js';

const geos = new Map(), mats = new Map();
export const box = (x, y, z) => {
  const k = `${x},${y},${z}`;
  if (!geos.has(k)) geos.set(k, new RoundedBoxGeometry(x, y, z, Math.min(x, y, z) < 0.2 ? 1 : 2, Math.min(x, y, z) * 0.22));
  return geos.get(k);
};
// A part takes the finish of whatever is being built.
export const materialForColor = (c, finish = finishInUse()) => {
  const key = `${c} ${finish}`;
  if (!mats.has(key)) mats.set(key, surface({ color: c, finish }));
  return mats.get(key);
};
export const cylinder = new THREE.CylinderGeometry(1, 1, 1, 40).rotateZ(Math.PI / 2);
export const sphere = new THREE.SphereGeometry(1, 28, 20);
export const hoodShape = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
export const capsule = new THREE.CapsuleGeometry(1, 3, 8, 18);
export const ring = new THREE.TorusGeometry(1, 0.3, 12, 32);
export const thinRing = new THREE.TorusGeometry(1, 0.06, 10, 40);
export const wheelRim = new THREE.TorusGeometry(1, 0.15, 12, 36);
export const smile = new THREE.TorusGeometry(0.2, 0.045, 10, 20, Math.PI).rotateZ(Math.PI);

export function addMesh(parent, geo, c, x, y, z) {
  const m = new THREE.Mesh(geo, materialForColor(c));
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// Connect two points with an arm or a leg.
const AXIS_Y = new THREE.Vector3(0, 1, 0);
export function limb(parent, h, partColor, fromOffset, until, thickness) {
  const a = new THREE.Vector3(...fromOffset), b = new THREE.Vector3(...until), middle = a.clone().add(b).multiplyScalar(0.5);
  const direction = b.sub(a), size = direction.length();
  const m = addMesh(parent, h.round ? capsule : box(1, 1, 1), partColor, middle.x, middle.y, middle.z);
  if (h.round) m.scale.set(thickness, size / 3, thickness);
  else m.scale.set(thickness * 1.8, size + thickness, thickness * 1.8);
  m.quaternion.setFromUnitVectors(AXIS_Y, direction.normalize());
  return m;
}

// A roll of fur at the end of the sleeve.
export const furCuff = (parent, partColor, x, y, z) => addMesh(parent, sphere, partColor, x, y, z).scale.setScalar(0.26);

// A ring around a joint of a padded suit, partway from one end of a limb segment to the other.
const AXIS_Z = new THREE.Vector3(0, 0, 1);
export function jointRing(parent, partColor, fromOffset, until, along, radius) {
  const from = new THREE.Vector3(...fromOffset), to = new THREE.Vector3(...until);
  const m = addMesh(parent, ring, partColor, 0, 0, 0);
  m.position.lerpVectors(from, to, along);
  m.scale.setScalar(radius);
  m.quaternion.setFromUnitVectors(AXIS_Z, to.sub(from).normalize());
}

// Tattooed drivers get flames on their forearms and hands.
export function drawTattoo(m, h) {
  if (h.tattoo) m.material = flamesOnSkin(h.colors.skin);
  return m;
}

// Body proportions cover head and shoulder height, shoulder width,
// arm and leg thickness, and head size.
export const bodyProportions = (h) => ({ high: 0, wide: 0, thick: 1, head: 1, ...h.proportions });

// Every driver reaches for the wheel and folds their legs into the kart.
// Return the right arm separately so it can let go of the wheel.
export function seatedLimbs(p, h) {
  const c = h.colors, pants = c.pants ?? (h.antennas ? c.accentDetail : c.clothing);
  const forearm = h.shortSleeves ? c.skin : c.clothing;
  const cuff = h.ptero || h.spino ? [0.47, 0.66, 0.74] : [0.45, 0.66, 0.92];
  const { high, wide, thick } = bodyProportions(h);
  const right = new THREE.Group();
  p.add(right);
  for (const x of [-1, 1]) {
    const parent = x < 0 ? right : p, elbow = [x * (0.62 + wide), 0.6 + high * 0.3, 0.5];
    limb(parent, h, c.clothing, [x * (0.56 + wide), 0.88 + high * 0.7, 0.05], elbow, 0.17 * thick);
    drawTattoo(limb(parent, h, forearm, elbow, [x * cuff[0], cuff[1], cuff[2]], 0.15 * thick), h);
    if (c.fur) furCuff(parent, c.fur, x * cuff[0] * 1.06, cuff[1], cuff[2] - 0.13);
    if (c.joint) {
      const wrist = [x * cuff[0], cuff[1], cuff[2]];
      jointRing(parent, c.joint, elbow, wrist, 0, 0.17 * thick);
      jointRing(parent, c.joint, elbow, wrist, 0.68, 0.155 * thick);
    }
    limb(p, h, pants, [x * 0.24, 0.16, 0.05], [x * 0.3, 0.36, 0.6], 0.21 * thick);
    limb(p, h, pants, [x * 0.3, 0.36, 0.6], [x * 0.3, 0.05, 1.0], 0.19 * thick);
  }
  return right;
}
