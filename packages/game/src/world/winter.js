// The life of the North Pole: strings of lights that blink, northern lights, stars that twinkle, falling snow and
// Santa Claus passing overhead.
// Every pose comes straight from the clock of the race, which may stop, jump or start again.
import * as pc from 'playcanvas';
import * as THREE from 'three';
import { device, skyLayers, viewLayer, viewRotation } from '../draw/screen.js';
import { flat, show, textureOf } from '../draw/materials.js';
import { createLamps } from './lamps.js';
import { createSeededRandom } from './workshop.js';

const { smoothstep } = THREE.MathUtils, fraction = (v) => v - Math.floor(v);

export function createStrings() {
  const { lamp, move, free } = createLamps({ rest: 0.42 });
  return { lamp, move, free, ground: () => null };
}
function meshOf(spots, uvs, colors, indices) {
  const mesh = new pc.Mesh(device);
  mesh.setPositions(spots);
  if (uvs) mesh.setUvs(0, uvs);
  if (colors) mesh.setColors(colors);
  mesh.setIndices(indices);
  mesh.update();
  return mesh;
}
const paint = (width, height, draw) => {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  draw(c.getContext('2d'));
  return c;
};

// ---------- Northern lights ----------
// Curtains of light around the sky, away from the moon: where each one starts, how much of the circle it takes, and its height in meters.
const CURTAINS = [[0.2, 1.9, 420, 70, 135], [2.5, 1.6, 435, 90, 150], [4.8, 1.3, 425, 64, 115]], FOLDS = 64;
// Tall rays, green at the foot and violet at the tip.
function drawRays(x) {
  const WIDE = 512, HIGH = 128;
  for (let i = 0; i < WIDE; i++) {
    const u = (i / WIDE) * Math.PI * 2, force = 0.5 + 0.24 * Math.sin(u * 2 + Math.sin(u) * 2) + 0.16 * Math.sin(u * 7 + 3 * Math.sin(u * 2)) + 0.1 * Math.sin(u * 23 + 4 * Math.sin(u * 3)), g = x.createLinearGradient(0, HIGH, 0, 0);
    g.addColorStop(0, 'rgb(0,0,0)');
    [[0.1, 50, 255, 120, 0.8], [0.32, 30, 215, 130, 0.5], [0.6, 70, 90, 190, 0.24], [0.8, 130, 60, 200, 0.13]].forEach(([at, r, green, b, share]) => g.addColorStop(at, `rgb(${[r, green, b].map((c) => Math.round(c * share * force)).join()})`));
    g.addColorStop(1, 'rgb(0,0,0)');
    x.fillStyle = g; x.fillRect(i, 0, 1, HIGH);
  }
}
function createCurtains({ entities }) {
  const picture = textureOf(paint(512, 128, drawRays), { repeats: true });
  const looks = CURTAINS.map(([start, open, radius, foot, high], n) => {
    const spots = [], uvs = [], colors = [], indices = [];
    for (let i = 0; i <= FOLDS; i++) for (const top of [0, 1]) {
      const u = i / FOLDS, a = start + u * open, r = radius - 24 * Math.sin(u * 9 + n), fade = Math.min(1, u * 5, (1 - u) * 5);
      spots.push(Math.cos(a) * r, foot + 16 * Math.sin(u * 7 + n * 2) + top * high, Math.sin(a) * r);
      uvs.push(u * 1.5, 1 - top);
      colors.push(fade, fade, fade, 1);
      if (i < FOLDS && top) { const k = i * 2; indices.push(k, k + 2, k + 3, k, k + 3, k + 1); }
    }
    const look = flat({ emissiveMap: picture, emissiveVertexColor: true, cull: pc.CULLFACE_NONE, useFog: false, blendType: pc.BLEND_ADDITIVE, depthWrite: false }), mesh = meshOf(spots, uvs, colors, indices);
    entities.forEach((parent, j) => show(mesh, look, { parent, solid: false, always: true, layers: [skyLayers()[j]] }));
    return look;
  });
  return {
    move(time) {
      looks.forEach((look, n) => {
        look.emissiveMapOffset.x = 1 + fraction(time * (n % 2 ? -0.008 : 0.01)) * 0.999 + 0.0005;
        look.emissiveIntensity = 0.8 + 0.2 * Math.sin(time * 0.5 + n * 2);
        look.update();
      });
    },
    free() { for (const look of looks) look.destroy(); picture.destroy(); },
  };
}

// ---------- The large stars ----------
const STARS = [[46, 2.1], [24, 3.1]], STARS_AWAY = 455; // How many, and their size in meters.
function createStars({ entities }, luck) {
  const looks = STARS.map(([count, size]) => {
    const spots = [], indices = [], place = new THREE.Object3D(), tip = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const a = luck() * Math.PI * 2, y = 0.3 + 0.65 * luck() ** 1.3, r = Math.sqrt(1 - y * y), first = i * 9;
      place.position.set(Math.cos(a) * r * STARS_AWAY, y * STARS_AWAY, Math.sin(a) * r * STARS_AWAY);
      place.lookAt(0, 0, 0);
      place.updateMatrix();
      const add = (x, up) => spots.push(...tip.set(x, up, 0).applyMatrix4(place.matrix).toArray());
      add(0, 0);
      for (let k = 0; k < 8; k++) { const b = (k * Math.PI) / 4, long = size * (k % 2 ? 0.34 : 1); add(Math.sin(b) * long, Math.cos(b) * long); indices.push(first, first + 1 + k, first + 1 + ((k + 1) % 8)); }
    }
    const look = flat({ cull: pc.CULLFACE_NONE, useFog: false, blendType: pc.BLEND_ADDITIVE, depthWrite: false }), mesh = meshOf(spots, null, null, indices);
    entities.forEach((parent, j) => show(mesh, look, { parent, solid: false, always: true, layers: [skyLayers()[j]] }));
    return look;
  });
  return {
    move(time) {
      looks.forEach((look, n) => { look.emissiveIntensity = 0.62 + 0.38 * Math.sin(time * (1.7 + n * 0.9) + n); look.update(); });
    },
    free() { for (const look of looks) look.destroy(); },
  };
}

// ---------- Falling snow ----------
// The flakes fill a box that goes with each camera, and none falls inside a tunnel.
const FLAKES = 1100, BOX = 90, ROOF = 11, HALF_TUNNEL = 24;
const drawFlake = (x) => {
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0.2, '#fff'); g.addColorStop(1, '#fff0');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
};
function createSnow(tunnels, luck, root) {
  const flakes = Array.from({ length: FLAKES }, () => ({ x: luck() * BOX, y: luck() * BOX, z: luck() * BOX, falls: luck.between(4, 7), size: luck.between(0.1, 0.19) }));
  const picture = textureOf(paint(32, 32, drawFlake)), look = flat({ opacityMap: picture, opacityMapChannel: 'a', blendType: pc.BLEND_NORMAL, depthWrite: false, cull: pc.CULLFACE_NONE });
  const uvs = flakes.flatMap(() => [0, 1, 1, 1, 1, 0, 0, 0]), indices = flakes.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
  const views = skyLayers().map((_, j) => {
    const spots = new Float32Array(FLAKES * 12), mesh = new pc.Mesh(device);
    mesh.clear(true, false);
    mesh.setPositions(spots); mesh.setUvs(0, uvs); mesh.setIndices(indices); mesh.update();
    return { spots, mesh, entity: show(mesh, look, { parent: root, solid: false, always: true, layers: [viewLayer(j)] }) };
  });
  const inTunnel = (x, y, z) => tunnels.some(([a, b, c, alongX, alongZ, half]) => {
    const u = x - a, w = z - c;
    return y - b < ROOF && Math.abs(u * alongX + w * alongZ) < half && Math.abs(u * alongZ - w * alongX) < HALF_TUNNEL;
  });
  const wrap = (v, middle) => { const u = v - middle + BOX / 2; return u - Math.floor(u / BOX) * BOX + middle - BOX / 2; };
  const right = new pc.Vec3(), up = new pc.Vec3();
  return {
    move(time, eyes) {
      views.forEach(({ spots, mesh, entity }, j) => {
        const eye = eyes[j];
        entity.enabled = Boolean(eye);
        if (!eye) return;
        const turned = viewRotation(j);
        turned.transformVector(pc.Vec3.RIGHT, right);
        turned.transformVector(pc.Vec3.UP, up);
        flakes.forEach((f, i) => {
          const x = wrap(f.x + Math.sin(time * 0.6 + f.y) * 1.5 + time * 1.2, eye.x), y = wrap(f.y - time * f.falls, eye.y), z = wrap(f.z + Math.cos(time * 0.5 + f.x) * 1.5, eye.z);
          const away = Math.hypot(x - eye.x, y - eye.y, z - eye.z), size = inTunnel(x, y, z) ? 0 : f.size * smoothstep(away, 2, 6) * (1 - smoothstep(away, 26, BOX / 2));
          const a = right.x * size, b = right.y * size, c = right.z * size, d = up.x * size, e = up.y * size, g = up.z * size;
          spots.set([x - a - d, y - b - e, z - c - g, x + a - d, y + b - e, z + c - g, x + a + d, y + b + e, z + c + g, x - a + d, y - b + e, z - c + g], i * 12);
        });
        mesh.setPositions(spots);
        mesh.update(pc.PRIMITIVE_TRIANGLES, false);
      });
    },
    free() { look.destroy(); picture.destroy(); },
  };
}

// ---------- The sleigh ----------
// Santa Claus goes around the sky above the track, pulled by four reindeer that gallop in turns. The one with the red nose leads.
const ROUND_TIME = 70, SLEIGH_SIZE = 3.4, ROUND = { x: 20, z: 0, wide: 200, long: 240, high: 72, wave: 4, from: 4.3 }; // It crosses in front of the karts at the start.
const ASIDE = 1.8, AHEAD = [7.6, 12.8]; // Meters from the sleigh to the reindeer. The reins in art/village.py have the same.
const GALLOP = 7, HOP = 0.07, ROCK = 0.03, STRIDE = 0.6, REACH = 0.5; // The front legs reach forward and the back ones backward.
const HIPS = [-1, 1].flatMap((side) => [{ x: side * 0.38, z: 0.65, rest: -REACH, beat: side * 0.25 }, { x: side * 0.38, z: -0.85, rest: REACH, beat: Math.PI + side * 0.25 }]);
function createSleigh(things) {
  const far = { fog: false }, [sleigh] = things.actors('sleigh', 1, far), [nose] = things.actors('redNose', 1, far), legs = things.actors('leg', 4 * HIPS.length, far);
  const team = things.actors('flyer', 4, far).map((move, i) => ({ move, x: i % 2 ? ASIDE : -ASIDE, z: AHEAD[i >> 1], beat: i * 1.9, legs: legs.slice(i * HIPS.length, (i + 1) * HIPS.length) }));
  const o = new THREE.Object3D(), deer = new THREE.Object3D(), leg = new THREE.Object3D(), here = new THREE.Vector3(), next = new THREE.Vector3();
  o.rotation.order = 'YXZ';
  const spot = (a, v) => v.set(ROUND.x + Math.cos(a) * ROUND.wide, ROUND.high + ROUND.wave * Math.sin(a * 3), ROUND.z + Math.sin(a) * ROUND.long);
  return (time) => {
    const a = ROUND.from + (time / ROUND_TIME) * Math.PI * 2;
    spot(a, here);
    spot(a + 0.01, next).sub(here).normalize();
    o.position.copy(here);
    o.rotation.set(-Math.asin(next.y), Math.atan2(next.x, next.z), 0.12); // It leans into its own turn.
    o.scale.setScalar(SLEIGH_SIZE);
    o.updateMatrix();
    sleigh(o.matrix);
    team.forEach(({ move, x, z, beat, legs }, i) => {
      const stride = time * GALLOP + beat;
      deer.position.set(x, HOP * Math.sin(stride), z);
      deer.rotation.x = ROCK * Math.cos(stride);
      deer.updateMatrix();
      deer.matrix.premultiply(o.matrix);
      move(deer.matrix);
      if (i === 3) nose(deer.matrix);
      HIPS.forEach((hip, k) => {
        leg.position.set(hip.x, 1.5, hip.z);
        leg.rotation.x = hip.rest + STRIDE * Math.sin(stride + hip.beat);
        leg.updateMatrix();
        legs[k](leg.matrix.premultiply(deer.matrix));
      });
    });
  };
}

// Puts everything in place, a part per `yield`, and returns what moves it to a moment of the clock.
export function* createWinter(things, { places: { tunnels, ...still }, lights }, heavens, root) {
  const luck = createSeededRandom(77);
  yield* things.stand(still);
  const curtains = createCurtains(heavens);
  yield;
  const stars = createStars(heavens, luck);
  yield;
  const snow = createSnow(tunnels, luck, root), parts = [lights, curtains, stars, snow, { move: createSleigh(things) }];
  return {
    move(time, eyes) { for (const part of parts) part.move(time, eyes); },
    free() { for (const part of [curtains, stars, snow]) part.free(); },
  };
}
