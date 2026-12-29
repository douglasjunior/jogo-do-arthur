import * as pc from 'playcanvas';
import * as THREE from 'three';
import { device } from '../draw/screen.js';
import { ball, cloth, show, toy } from '../draw/materials.js';
import { turn } from '../draw/turns.js';

// The flag defaults to the headlight color. The minimap uses the same flag color.
export const flagColor = ({ colors }) => colors.flag ?? colors.headlight ?? 0xffe878;

const HEIGHT = 4.2, THICK = 0.035, JOINTS = 10, SIDES = 8; // The pole, in meters, and how many pieces it bends in.
// It stands behind the spoilers and beside the curls of the sleigh, and leans back to stay clear of them.
const SOCKET = [0.93, 0.72, -2.2], REST = -0.13;
const LONG = 1.9, STARTS = 1.05, COLUMNS = 12, HANGS = HEIGHT - 0.12; // The fabric, and the height of its top corner.
const INDICES = Array.from({ length: COLUMNS }, (_, i) => [i, i + COLUMNS + 1, i + 1, i + 1, i + COLUMNS + 1, i + COLUMNS + 2]).flat();
const POLE_INDICES = Array.from({ length: JOINTS * SIDES }, (_, i) => {
  const next = i - (i % SIDES) + ((i + 1) % SIDES);
  return [i, i + SIDES, next, next, i + SIDES, next + SIDES];
}).flat();
const RING = Array.from({ length: SIDES }, (_, i) => [Math.cos((i / SIDES) * 2 * Math.PI), Math.sin((i / SIDES) * 2 * Math.PI)]);

// A toy-kart flag with a long pole and a colorful pennant behind the kart.
// Returns the tip of the pole and the function that animates the flag each frame.
export function createFlag(parent, flagTint) {
  const pole = new pc.Entity('flag');
  pole.setLocalPosition(...SOCKET);
  parent.addChild(pole);
  turn(pole, REST);
  const rod = new pc.Mesh(device), rings = new Float32Array((JOINTS + 1) * SIDES * 3);
  rod.clear(true, false);
  rod.setPositions(rings); rod.setNormals(Array.from({ length: JOINTS + 1 }, () => RING.flatMap(([x, z]) => [x, 0, z])).flat()); rod.setIndices(POLE_INDICES); rod.update();
  show(rod, toy(0xf4f6ff), { parent: pole, always: true });
  const tip = show(ball(0.09, 10), toy(0xffffff), { parent: pole });
  const mesh = new pc.Mesh(device), spots = new Float32Array((COLUMNS + 1) * 6);
  mesh.clear(true, false);
  mesh.setPositions(spots); mesh.setNormals(spots); mesh.setIndices(INDICES); mesh.update();
  show(mesh, cloth(flagTint), { parent: pole, always: true });

  // The fabric is a chain of free points in world space attached only to the pole. Air holds the points up,
  // the kart pulls them along, and gravity makes the flag droop when it stops.
  const strand = Array.from({ length: COLUMNS + 1 }, () => ({ p: new THREE.Vector3(), before: new THREE.Vector3() }));
  const top = new THREE.Vector3(), heading = new THREE.Vector3(), width = new THREE.Vector3(), lateral = new THREE.Vector3();
  const backward = new THREE.Vector3(), point = new THREE.Vector3(), world = new THREE.Matrix4(), local = new THREE.Matrix4();
  const lean = { x: 0, z: 0 }, swing = { x: 0, z: 0 };
  const joints = Array.from({ length: JOINTS + 1 }, () => new THREE.Vector3());
  const upper = new THREE.Vector3(), lower = new THREE.Vector3(), along = new THREE.Vector3();
  let releases = false, previousSpeed = 0, time = Math.random() * 9;

  // The pole is firm at the foot and soft at the tip, like a fishing rod, so it never swings into the kart.
  function bend() {
    for (let i = 1; i <= JOINTS; i++) {
      const soft = 3 * ((i - 0.5) / JOINTS) ** 2, x = lean.x * soft, z = lean.z * soft;
      joints[i].set(-Math.sin(z), Math.cos(x) * Math.cos(z), Math.sin(x) * Math.cos(z)).multiplyScalar(HEIGHT / JOINTS).add(joints[i - 1]);
    }
    joints.forEach((at, i) => RING.forEach(([x, z], k) => point.set(at.x + x * THICK, at.y, at.z + z * THICK).toArray(rings, (i * SIDES + k) * 3)));
    rod.setPositions(rings);
    rod.update(pc.PRIMITIVE_TRIANGLES, false);
    tip.setLocalPosition(joints[JOINTS].x, joints[JOINTS].y, joints[JOINTS].z);
  }
  function onPole(height, out) {
    const at = (height / HEIGHT) * JOINTS, i = Math.floor(at);
    return out.lerpVectors(joints[i], joints[i + 1], at - i);
  }

  function paint(size) {
    local.copy(world).invert();
    upper.toArray(spots, 0);
    lower.toArray(spots, (COLUMNS + 1) * 3);
    for (let i = 1; i <= COLUMNS; i++) {
      heading.subVectors(strand[i].p, strand[i - 1].p).normalize();
      // The fabric follows the pole where it is tied, and stays upright toward the tip, tilting backward as it droops.
      width.set(0, 1, 0).addScaledVector(backward, 0.4).lerp(along, 1 - i / COLUMNS);
      width.addScaledVector(heading, -heading.dot(width)).normalize();
      const half = (STARTS / 2) * (1 - (i / COLUMNS) * 0.9) * size;
      for (const l of [1, -1]) point.copy(strand[i].p).addScaledVector(width, l * half).applyMatrix4(local).toArray(spots, (i + (l > 0 ? 0 : COLUMNS + 1)) * 3);
    }
    mesh.setPositions(spots);
    mesh.setNormals(pc.calculateNormals(spots, INDICES));
    mesh.update(pc.PRIMITIVE_TRIANGLES, false);
  }

  // Speed and turning pull the pole. Breeze is extra wind from the front of the kart.
  const wave = (dt, speed, steering, breeze = 0) => {
    if (dt > 0) {
      const t = Math.min(dt, 0.05), skidAngle = Math.max(-60, Math.min(60, (speed - previousSpeed) / t));
      previousSpeed = speed;
      // The flexible pole overshoots and springs back.
      const target = { x: -speed * 0.0065 - skidAngle * 0.0075, z: -steering * Math.min(1, Math.abs(speed) / 20) * 0.34 };
      for (const e of ['x', 'z']) {
        swing[e] += ((target[e] - lean[e]) * 100 - swing[e] * 5) * t;
        lean[e] = Math.max(-0.45, Math.min(0.45, lean[e] + swing[e] * t));
      }
    }
    bend();
    const e = world.fromArray(pole.getWorldTransform().data).elements, size = Math.hypot(e[8], e[9], e[10]), link = (LONG / COLUMNS) * size;
    backward.set(-e[8], -e[9], -e[10]).normalize();
    top.addVectors(onPole(HANGS, upper), onPole(HANGS - STARTS, lower)).multiplyScalar(0.5).applyMatrix4(world);
    along.subVectors(upper, lower).transformDirection(world);
    if (!releases || top.distanceTo(strand[0].p) > 12) {
      strand.forEach((f, i) => { f.p.copy(top).addScaledVector(backward, i * link); f.before.copy(f.p); });
      releases = true;
    }
    for (let remainder = Math.min(dt, 0.05), n = Math.ceil(remainder * 90), h = remainder / n, j = 1; j <= n; j++) {
      time += h;
      strand[0].p.lerp(top, 1 / (n - j + 1));
      const air = Math.min(40, Math.abs(speed) + breeze);
      lateral.set(-backward.z, 0, backward.x);
      for (let i = 1; i <= COLUMNS; i++) {
        const f = strand[i], u = i / COLUMNS;
        point.copy(f.p);
        f.p.addScaledVector(heading.subVectors(f.p, f.before), Math.exp(-9 * h));
        f.before.copy(point);
        f.p.y -= 26 * h * h;
        f.p.addScaledVector(backward, breeze * 9 * h * h);
        // Wind sends waves toward the tip.
        f.p.addScaledVector(lateral, Math.sin(time * (5 + air * 0.45) - u * 5) * (3 + air * 2.2) * u * h * h * 3);
        heading.subVectors(f.p, strand[i - 1].p);
        f.p.copy(strand[i - 1].p).addScaledVector(heading, link / (heading.length() || 1));
      }
    }
    paint(size);
  };
  return { tip, wave };
}
