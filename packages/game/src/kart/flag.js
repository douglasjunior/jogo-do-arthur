import * as pc from 'playcanvas';
import * as THREE from 'three';
import { device } from '../draw/screen.js';
import { ball, cloth, rod, show, toy } from '../draw/materials.js';
import { turn } from '../draw/turns.js';

// The flag defaults to the headlight color. The minimap uses the same flag color.
export const flagColor = ({ colors }) => colors.flag ?? colors.headlight ?? 0xffe878;

export const FLAG_HEIGHT = 4.2; // Meters.
const LONG = 1.9, STARTS = 1.05, COLUMNS = 12, SOCKET = [0.98, 0.72, -1.94];
const INDICES = Array.from({ length: COLUMNS }, (_, i) => [i, i + COLUMNS + 1, i + 1, i + 1, i + COLUMNS + 1, i + COLUMNS + 2]).flat();

// A toy-kart flag with a long pole and a colorful pennant behind the kart.
// Returns the pole and the function that animates the flag each frame.
export function createFlag(parent, flagTint) {
  const pole = new pc.Entity('flag');
  pole.setLocalPosition(...SOCKET);
  parent.addChild(pole);
  show(rod(0.035, FLAG_HEIGHT), toy(0xf4f6ff), { parent: pole }).setLocalPosition(0, FLAG_HEIGHT / 2, 0);
  show(ball(0.09, 10), toy(0xffffff), { parent: pole }).setLocalPosition(0, FLAG_HEIGHT, 0);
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
  let releases = false, previousSpeed = 0, time = Math.random() * 9;

  function paint(size) {
    local.copy(world).invert();
    for (let i = 0; i <= COLUMNS; i++) {
      heading.subVectors(strand[Math.max(1, i)].p, strand[Math.max(1, i) - 1].p).normalize();
      // The fabric's width stays upright and tilts backward as the fabric droops.
      width.set(0, 1, 0).addScaledVector(backward, 0.4).addScaledVector(heading, -heading.y - 0.4 * backward.dot(heading)).normalize();
      const half = (STARTS / 2) * (1 - (i / COLUMNS) * 0.9) * size;
      for (const l of [1, -1]) point.copy(strand[i].p).addScaledVector(width, l * half).applyMatrix4(local).toArray(spots, (i + (l > 0 ? 0 : COLUMNS + 1)) * 3);
    }
    mesh.setPositions(spots);
    mesh.setNormals(pc.calculateNormals(spots, INDICES));
    mesh.update(pc.PRIMITIVE_TRIANGLES, false);
  }

  // Speed and turning bend the pole. Breeze is extra wind from the front of the kart.
  const wave = (dt, speed, bend, breeze = 0) => {
    if (dt > 0) {
      const t = Math.min(dt, 0.05), skidAngle = Math.max(-60, Math.min(60, (speed - previousSpeed) / t));
      previousSpeed = speed;
      // The flexible pole overshoots and springs back.
      const target = { x: -speed * 0.004 - skidAngle * 0.005, z: -bend * Math.min(1, Math.abs(speed) / 20) * 0.24 };
      for (const e of ['x', 'z']) {
        swing[e] += ((target[e] - lean[e]) * 130 - swing[e] * 7) * t;
        lean[e] = Math.max(-0.5, Math.min(0.5, lean[e] + swing[e] * t));
      }
      turn(pole, lean.x, 0, lean.z);
    }
    const e = world.fromArray(pole.getWorldTransform().data).elements, size = Math.hypot(e[8], e[9], e[10]), link = (LONG / COLUMNS) * size;
    backward.set(-e[8], -e[9], -e[10]).normalize();
    top.set(0, FLAG_HEIGHT - 0.12 - STARTS / 2, 0).applyMatrix4(world);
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
  return { pole, wave };
}
