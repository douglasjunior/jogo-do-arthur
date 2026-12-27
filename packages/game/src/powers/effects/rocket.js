import * as THREE from 'three';
import { sounds } from '../../sound/sound.js';
import { ROCKET_WIDTH, ROCKET_SIZE } from '../rocket.js';

const TRANSFORMS = 0.55; // Seconds spent spinning and growing into a rocket.
const BURST_COLORS = [0xfffaf0, 0xffd23f, 0xff6a2b, 0x4cc3ff];

const profile = [[0, -1.9], [0.5, -1.9], [0.78, -1.5], [1, -0.5], [1, 0.4], [0.86, 1.3]].map(([x, y]) => new THREE.Vector2(x, y));
const hull = new THREE.LatheGeometry(profile, 32).rotateX(Math.PI / 2);
const beak = new THREE.LatheGeometry([[0.87, 1.28], [0.62, 2.1], [0.28, 2.7], [0, 2.95]].map(([x, y]) => new THREE.Vector2(x, y)), 32).rotateX(Math.PI / 2);
const band = new THREE.TorusGeometry(1.0, 0.09, 10, 36), tube = new THREE.CylinderGeometry(0.5, 0.72, 0.5, 28).rotateX(Math.PI / 2);
const cockpit = new THREE.TorusGeometry(0.62, 0.14, 12, 30).rotateX(Math.PI / 2);
const wing = new THREE.ExtrudeGeometry(new THREE.Shape([[0.7, -0.4], [1.75, -1.7], [1.75, -2.3], [0.6, -1.6]].map(([x, y]) => new THREE.Vector2(x, y))),
  { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).translate(0, 0, -0.07).rotateX(Math.PI / 2);
const flameGeometry = new THREE.ConeGeometry(0.55, 1, 20).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
const white = new THREE.MeshLambertMaterial({ color: 0xfffaf0, side: THREE.DoubleSide }), gray = new THREE.MeshLambertMaterial({ color: 0x4a5270 });
const fire = new THREE.MeshBasicMaterial({ color: 0xff7a2b }), brightFlame = new THREE.MeshBasicMaterial({ color: 0xffe36a });

// The cockpit carries the driver's head during flight.
export function createRockets(ctx) {
  const flying = new Map(), trails = new Map(), point = new THREE.Vector3();

  function build(k) {
    const { colors } = k.hero, mesh = new THREE.Group(), body = new THREE.Group();
    const ink = new THREE.MeshLambertMaterial({ color: colors.kart, side: THREE.DoubleSide });
    const accent = new THREE.MeshLambertMaterial({ color: colors.bumper ?? colors.accentDetail });
    mesh.add(body);
    ctx.addMesh(body, hull, white).castShadow = true;
    ctx.addMesh(body, beak, ink).castShadow = true;
    ctx.addMesh(body, band, accent, 0, 0, 0.35);
    ctx.addMesh(body, tube, gray, 0, 0, -2);
    for (let i = 0; i < 4; i++) ctx.addMesh(body, wing, ink).rotation.z = Math.PI / 4 + (i * Math.PI) / 2;
    // The open cockpit leaves the driver's head visible.
    ctx.addMesh(body, cockpit, accent, 0, 0.88, 0.1);
    const head = k.m.head.clone();
    head.position.set(0, 1.5, 0.1);
    head.rotation.set(0, 0, 0);
    body.add(head);
    const flames = [ctx.addMesh(body, flameGeometry, fire, 0, 0, -2.2), ctx.addMesh(body, flameGeometry, brightFlame, 0, 0, -2.2)];
    return { mesh, body, flames, inks: [ink, accent] };
  }
  function burst(e) {
    ctx.trackToWorld(e.s, e.d, e.h, point);
    for (const sparkColor of BURST_COLORS) ctx.release(point, sparkColor, 9, 20);
  }
  function getOrCreate(k) {
    if (!flying.has(k)) {
      const f = build(k);
      ctx.group.add(f.mesh);
      flying.set(k, f);
    }
    return flying.get(k);
  }
  function removeEffect(k) {
    const f = flying.get(k);
    if (!f) return;
    ctx.group.remove(f.mesh);
    f.inks.forEach((ink) => ink.dispose());
    flying.delete(k);
  }
  function update(k, time, finished, emitTrail) {
    if (!(k.rocket > 0)) {
      removeEffect(k);
      trails.delete(k);
      if (finished && emitTrail) {
        burst(finished);
        if (k.local) sounds.unsquash();
      }
      return;
    }
    const f = getOrCreate(k);
    const t = Math.min(1, (time - (k.rocketStartedAt ?? time)) / TRANSFORMS), lap = 1 - t;
    ctx.place(f.mesh, k, 3 + Math.sin(time * 9) * 0.08);
    // Overshoot the final size slightly as the spin comes to a stop.
    const grows = 0.25 + 0.75 * (1 - lap ** 3) + 0.35 * Math.sin(Math.PI * t) * t;
    f.mesh.scale.set(ROCKET_WIDTH * grows, ROCKET_WIDTH * grows, ROCKET_SIZE * grows);
    f.body.rotation.set(0, lap ** 2 * Math.PI * 4, t < 1 ? 0 : Math.sin(time * 5) * 0.07);
    const pulses = 1.7 + Math.sin(time * 50) * 0.35;
    f.flames[0].scale.set(1, 1, pulses);
    f.flames[1].scale.set(0.55, 0.55, pulses * 0.75);
    if (emitTrail && (trails.get(k) ?? 0) <= time) {
      trails.set(k, time + 0.04);
      ctx.trackToWorld(k.s - 5.8, k.d, 2.8, point);
      ctx.release(point, Math.random() < 0.5 ? 0xffd23f : 0xff6a2b, 2, 6, 0.5);
    }
  }

  function reset(raceOver) {
    if (raceOver) trails.clear();
    for (const k of flying.keys()) removeEffect(k);
  }
  return { burst, update, removeEffect, reset };
}
