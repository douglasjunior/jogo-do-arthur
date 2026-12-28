import * as THREE from 'three';
import { createSeededRandom, replay, shape, vertexColored, paintwork, roadsidePoints, offTrackPoints, distanceToTrack, BALL, SMALL_BALL } from '../workshop.js';
import { createRoad, createStartGate, barrierWallPositions } from '../road.js';
import { N, MIN_GRASS as G } from '../track.js';
import { NORTH_POLE_CROSSINGS } from '../layouts.js';
import { surface } from '../../look/look.js';

// North Pole night with snow, stars, northern lights, houses with blinking lights, reindeer, and ice tunnels.
export const sky = { backgroundColor: 0x14235c, fogColor: 0x2a4488, fogNear: 110, fogFar: 430, high: 0xc4d4ff, low: 0x5a6cb0, light: 1.75, sunIntensity: 1.3, sunColor: 0xcfdcff };
const GROUND = -3, SNOW = 0xf2f6ff;
const LIGHT_COLORS = [0xff3b3b, 0xffd23c, 0x3dff7a, 0x4db8ff];

// ---------- Tunnels ----------
const HIGH = 9.7, THICK = 0.8, SHAPE = 2.8; // Clearance inside the tunnel, ice thickness, and how square the arch is.
const archHeight = (d, wide, high) => high * Math.max(0, 1 - Math.min(1, Math.abs(d) / wide) ** SHAPE) ** (1 / SHAPE);

// Project a point beside the upper road onto the lower one to find its lateral offset and segments past the crossing.
function near({ pos }, low, p, t, trackSide) {
  const x = p.x + t.x * trackSide, z = p.z + t.z * trackSide;
  let d = Infinity, a = 0;
  for (let e = -60; e <= 60; e++) {
    const b = pos[(low + e + N) % N], q = Math.hypot(b.x - x, b.z - z);
    if (q < d) { d = q; a = e; }
  }
  return { d, a };
}

// Find the exact crossing and determine which road passes underneath.
export function findTunnels(T) {
  const { pos, right } = T; // Near the tunnels, the barrier wall always sits at G.
  return NORTH_POLE_CROSSINGS.map((pair) => {
    const [a, b] = pair.map((u) => Math.round(u * N));
    let best = Infinity, i = a, j = b;
    for (let x = a - 25; x <= a + 25; x++) for (let y = b - 25; y <= b + 25; y++) {
      const p = pos[(x + N) % N], q = pos[(y + N) % N], d = Math.hypot(p.x - q.x, p.z - q.z);
      if (d < best) { best = d; i = (x + N) % N; j = (y + N) % N; }
    }
    if (pos[i].y > pos[j].y) [i, j] = [j, i];
    // Extend the tunnel in both directions as far as the upper road covers the lower one.
    const step = T.LENGTH / N;
    let before = 0, after = 0;
    for (let e = -45; e <= 45; e++) for (const l of [-1, -0.5, 0, 0.5, 1]) {
      const { d, a } = near(T, i, pos[(j + e + N) % N], right[(j + e + N) % N], l * G);
      if (d < G + 1.5) { before = Math.min(before, a); after = Math.max(after, a); }
    }
    return { low: i, top: j, before: before * step - 2.5, after: after * step + 2.5 };
  });
}

// The arched ice shell runs between two distances in meters. Inner and outer shells differ only in size.
function arc(T, fromOffset, until, wide, high, colorAt, v, c) {
  const STEP = 3, SIDES = 16, f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() }, cr = new THREE.Color(), n = Math.ceil((until - fromOffset) / STEP);
  const ringAt = (s) => {
    T.frame(s, f);
    return Array.from({ length: SIDES + 3 }, (_, i) => {
      const foot = i === 0 || i === SIDES + 2, a = (Math.max(0, Math.min(SIDES, i - 1)) / SIDES) * Math.PI, cos = Math.cos(a);
      const d = wide * Math.sign(cos) * Math.abs(cos) ** (2 / SHAPE), y = foot ? GROUND : f.p.y + high * Math.sin(a) ** (2 / SHAPE);
      return new THREE.Vector3(f.p.x + f.r.x * d, y, f.p.z + f.r.z * d);
    });
  };
  let before = ringAt(fromOffset);
  for (let k = 1; k <= n; k++) {
    const now = ringAt(fromOffset + ((until - fromOffset) * k) / n);
    for (let i = 0; i < before.length - 1; i++) {
      cr.setHex(colorAt(k, i));
      for (const p of [before[i], now[i], now[i + 1], before[i], now[i + 1], before[i + 1]]) { v.push(p.x, p.y, p.z); c.push(cr.r, cr.g, cr.b); }
    }
    before = now;
  }
}

// ---------- Sky ----------
function* buildSky(group, luck) {
  // The sky dome brightens near the horizon.
  const dome = new THREE.SphereGeometry(470, 24, 14), colors = [], cr = new THREE.Color(), high = new THREE.Color(0x070d33), low = new THREE.Color(0x2f4c96);
  for (let i = 0; i < dome.attributes.position.count; i++) {
    cr.copy(low).lerp(high, Math.max(0, Math.min(1, dome.attributes.position.getY(i) / 260)) ** 0.7);
    colors.push(cr.r, cr.g, cr.b);
  }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const skyDome = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  skyDome.renderOrder = -3;
  group.add(skyDome);
  yield;
  const glow = paintwork(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(0.3, '#ffffffd0'); g.addColorStop(1, '#fff0');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  });
  const stars = [[420, 3.4], [220, 5], [70, 8.5]].map(([howManyRows, starSize]) => {
    const p = [];
    for (let i = 0; i < howManyRows; i++) {
      const a = luck() * Math.PI * 2, y = 0.09 + 0.9 * luck() ** 1.3, r = Math.sqrt(1 - y * y);
      p.push(Math.cos(a) * r * 455, y * 455, Math.sin(a) * r * 455);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ map: glow, color: 0xeaf1ff, size: starSize, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    m.renderOrder = -2; m.frustumCulled = false;
    group.add(m);
    return m.material;
  });
  yield;
  const moon = new THREE.Mesh(new THREE.CircleGeometry(24, 32), new THREE.MeshBasicMaterial({ color: 0xfff6d6, fog: false, depthWrite: false }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshBasicMaterial({ map: glow, color: 0x9db8ff, transparent: true, opacity: 0.45, fog: false, depthWrite: false }));
  for (const [m, finishOrder] of [[halo, -2], [moon, -1]]) { m.position.set(-130, 205, -370); m.lookAt(0, 0, 0); m.renderOrder = finishOrder; group.add(m); }
  // The aurora is made of slowly moving curtains of light.
  const veil = paintwork(512, 128, (x) => {
    for (let i = 0; i < 512; i++) {
      const force = 0.45 + 0.3 * Math.sin((i / 512) * Math.PI * 6) + 0.25 * Math.sin((i / 512) * Math.PI * 22);
      const g = x.createLinearGradient(0, 128, 0, 0);
      g.addColorStop(0, 'rgba(70,255,170,0)'); g.addColorStop(0.18, `rgba(80,255,180,${0.75 * force})`); g.addColorStop(0.55, `rgba(70,190,255,${0.35 * force})`); g.addColorStop(1, 'rgba(170,90,255,0)');
      x.fillStyle = g; x.fillRect(i, 0, 1, 128);
    }
  }, { repeats: true });
  const auroras = [[0.2, 1.9, 420, 75, 120], [2.5, 1.7, 435, 95, 130], [4.3, 1.5, 425, 70, 100]].map(([startAngle, open, radius, y, high], n) => {
    const g = new THREE.PlaneGeometry(1, 1, 40, 1), p = g.attributes.position, highlights = [];
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, top = p.getY(i) > 0, a = startAngle + u * open, r = radius - 22 * Math.sin(u * 9 + n);
      highlights.push(...Array(3).fill(Math.min(1, u * 5, (1 - u) * 5))); // Fade out at each end.
      p.setXYZ(i, Math.cos(a) * r, y + 16 * Math.sin(u * 7 + n * 2) + (top ? high : 0), Math.sin(a) * r);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(highlights, 3));
    const minimap = veil.clone();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: minimap, vertexColors: true, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.renderOrder = -1; m.frustumCulled = false;
    group.add(m);
    return m.material;
  });
  yield;
  return (time) => {
    stars[1].opacity = 0.7 + 0.3 * Math.sin(time * 1.7);
    stars[2].opacity = 0.65 + 0.35 * Math.sin(time * 2.6 + 1);
    auroras.forEach((m, n) => { m.map.offset.x = time * (n % 2 ? -0.008 : 0.01); m.opacity = 0.75 + 0.25 * Math.sin(time * 0.5 + n * 2); });
  };
}

// The GPU wraps falling snow in a box that follows the camera.
function createSnow(luck, T, tunnels) {
  const BOX = 90, p = [], inMiddle = (t) => (t.low + Math.round(((t.before + t.after) / 2 / T.LENGTH) * N) + N) % N;
  for (let i = 0; i < 1100; i++) p.push(luck() * BOX, luck() * BOX, luck() * BOX);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      time: { value: 0 },
      // Keep snow out of each tunnel using its center, direction, and half length.
      middle: { value: tunnels.map((t) => T.pos[inMiddle(t)]) },
      trackSide: { value: tunnels.map((t) => T.right[inMiddle(t)]) },
      tunnelHalfLength: { value: tunnels.map((t) => (t.after - t.before) / 2) },
    },
    vertexShader: `
      uniform float time; uniform vec3 middle[${tunnels.length}]; uniform vec3 trackSide[${tunnels.length}]; uniform float tunnelHalfLength[${tunnels.length}];
      varying float brightness;
      void main() {
        vec3 p = position + vec3(sin(time * .6 + position.y) * 1.5 + time * 1.2, -time * (4. + mod(position.x, 3.)), cos(time * .5 + position.x) * 1.5);
        p = mod(p - cameraPosition, ${BOX}.) - ${BOX / 2}. + cameraPosition;
        vec4 v = viewMatrix * vec4(p, 1.);
        brightness = smoothstep(${BOX / 2}., 18., -v.z) * smoothstep(1.5, 5., -v.z);
        for (int i = 0; i < ${tunnels.length}; i++) {
          vec3 d = p - middle[i];
          if (abs(dot(d.xz, trackSide[i].xz)) < 26. && abs(dot(d.xz, vec2(-trackSide[i].z, trackSide[i].x))) < tunnelHalfLength[i] && d.y < 11.) brightness = 0.;
        }
        gl_Position = projectionMatrix * v;
        gl_PointSize = projectionMatrix[1][1] * (190. + mod(position.z, 5.) * 34.) / max(1., -v.z);
      }`,
    fragmentShader: `
      varying float brightness;
      void main() {
        float a = smoothstep(.5, .1, length(gl_PointCoord - .5)) * brightness * .85;
        if (a < .02) discard;
        gl_FragColor = vec4(.95, .97, 1., a);
        #include <screen_color>
      }`,
  });
  const snow = new THREE.Points(g, material);
  snow.frustumCulled = false;
  snow.renderOrder = 5;
  return snow;
}

// ---------- Models merged into single shapes for instancing ----------
const cone = new THREE.ConeGeometry(1, 1, 9).translate(0, 0.5, 0), trunk = new THREE.CylinderGeometry(1, 1, 1, 7);
const thin = new THREE.SphereGeometry(1, 9, 6);

// A wooden house with a snowy roof, chimney, and lit windows. Its front faces +Z.
const L = 7.4, F = 6.4, WALL = 4.2, SUMMIT = 7.8;
function houseModel(wall, door) {
  const water = Math.atan2(SUMMIT - WALL, L / 2 + 0.7), long = Math.hypot(SUMMIT - WALL, L / 2 + 0.7);
  const figureEight = new THREE.ExtrudeGeometry(new THREE.Shape([[-L / 2, WALL], [L / 2, WALL], [0, SUMMIT - 0.5]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: F, bevelEnabled: false }).translate(0, 0, -F / 2);
  const pieces = [{ y: WALL / 2 - 1, l: L, a: WALL + 2, p: F, tint: wall }, { geo: figureEight, tint: wall }];
  // Logs on the front wall and at the corners.
  for (const y of [0.9, 1.9, 2.9, 3.9]) pieces.push({ y, z: F / 2, l: L + 0.1, a: 0.12, p: 0.12, tint: 0x4a2b1c });
  for (const x of [-1, 1]) {
    pieces.push({ x: (x * L) / 2, y: WALL / 2, z: F / 2, l: 0.4, a: WALL, tint: 0xf6f0e4 });
    // Thick snow on the roof with rounded edges.
    pieces.push({ x: (x * (L / 2 + 0.7)) / 2, y: (WALL + SUMMIT) / 2 + 0.1, rz: -x * water, l: long + 0.3, a: 0.75, p: F + 1.6, tint: SNOW });
    pieces.push({ geo: trunk, x: x * (L / 2 + 0.75), y: WALL - 0.02, rx: Math.PI / 2, l: 0.46, a: F + 1.6, p: 0.46, tint: SNOW });
    pieces.push({ x: x * 2.35, y: 2.2, z: F / 2 + 0.05, l: 1.75, a: 1.75, p: 0.2, tint: 0xf6f0e4 });
    pieces.push({ geo: thin, x: x * 2.35, y: 1.25, z: F / 2 + 0.25, l: 1, a: 0.22, p: 0.35, tint: SNOW });
  }
  pieces.push({ y: 1.45, z: F / 2 + 0.05, l: 1.6, a: 2.9, p: 0.25, tint: door });
  // A wreath and a small bow on the door.
  pieces.push({ geo: new THREE.TorusGeometry(0.42, 0.14, 6, 12), y: 2, z: F / 2 + 0.24, tint: 0x2f9e4f }, { geo: thin, y: 1.6, z: F / 2 + 0.34, l: 0.18, tint: 0xff3b3b });
  pieces.push({ x: 2, y: 7, z: -1.2, l: 1.2, a: 3, tint: 0xa8433a }, { x: 2, y: 8.6, z: -1.2, l: 1.5, a: 0.4, tint: SNOW });
  return shape(pieces);
}
const windows = () => shape([
  ...[-0.36, 0.36].flatMap((a) => [-0.36, 0.36].flatMap((b) => [
    ...[-2.35, 2.35].map((x) => ({ x: x + a, y: 2.2 + b, z: F / 2 + 0.17, l: 0.6, a: 0.6, p: 0.06 })),
    ...[-1, 1].flatMap((l) => [-1.5, 1.5].map((z) => ({ x: l * (L / 2 + 0.03), y: 2.1 + b, z: z + a, l: 0.06, a: 0.6, p: 0.6 }))), // On the sides.
    { x: a, y: 2.4 + b, z: -F / 2 - 0.03, l: 0.6, a: 0.6, p: 0.06 }, // At the back.
  ])),
  { geo: new THREE.CircleGeometry(0.62, 16), y: 5.4, z: F / 2 + 0.03 },
]);
// House lights trace the edge of the roof and the door.
const HOUSE_LIGHTS = [];
for (let i = 0; i <= 9; i++) for (const x of [-1, 1]) if (i || x > 0) { const t = i / 9; HOUSE_LIGHTS.push([x * t * (L / 2 + 0.75), SUMMIT - 0.42 - t * (SUMMIT - WALL) + 0.05, F / 2 + 0.95]); }
for (let i = 0; i < 6; i++) for (const x of [-1, 1]) HOUSE_LIGHTS.push([x * (L / 2 + 0.8), WALL - 0.5, F / 2 - 0.4 - i * 1.1]);

// Each tier of the pine is covered with snow.
const pineModel = () => shape([
  { geo: trunk, y: 0.6, l: 0.45, a: 2, tint: 0x5a3a28 },
  ...[[1.2, 2.7, 3.2], [2.9, 2.15, 2.8], [4.5, 1.55, 2.5]].flatMap(([y, l, a]) => [{ geo: cone, y, l, a, tint: 0x1f6b52 }, { geo: cone, y: y + a * 0.42, l: l * 0.66, a: a * 0.64, tint: SNOW }]),
]);

// A rounded reindeer with its head facing +Z.
const reindeerModel = (nose) => {
  const FUR = 0x9a6540, BRIGHT = 0xe9d2b4, DARK = 0x5b3a26, pieces = [
    { geo: thin, y: 1.75, l: 0.62, a: 0.62, p: 1.15, tint: FUR }, { geo: thin, y: 1.55, z: 0.05, l: 0.5, a: 0.5, p: 0.95, tint: BRIGHT },
    { geo: thin, y: 2.35, z: 1.05, rx: 0.55, l: 0.32, a: 0.85, p: 0.36, tint: FUR }, { geo: thin, y: 2.15, z: 1.25, l: 0.34, a: 0.45, p: 0.3, tint: BRIGHT },
    { geo: thin, y: 3.1, z: 1.55, l: 0.38, a: 0.38, p: 0.5, tint: FUR }, { geo: thin, y: 2.98, z: 1.98, l: 0.25, a: 0.23, p: 0.32, tint: BRIGHT },
    { geo: thin, y: 3.06, z: 2.28, l: nose ? 0.17 : 0.11, tint: nose ? 0xff2a2a : 0x2a1a16 }, { geo: thin, y: 2.05, z: -1.15, l: 0.17, a: 0.26, p: 0.2, tint: SNOW },
    { geo: new THREE.TorusGeometry(0.36, 0.09, 6, 12), y: 2.45, z: 1.18, rx: 1.05, tint: 0xe0283a }, { geo: thin, y: 2.15, z: 1.52, l: 0.13, tint: 0xffd23c },
  ];
  for (const x of [-1, 1]) {
    for (const z of [-0.72, 0.72]) pieces.push({ geo: trunk, x: x * 0.33, y: 0.75, z, l: 0.13, a: 1.5, tint: FUR }, { geo: trunk, x: x * 0.33, y: 0.12, z, l: 0.16, a: 0.26, tint: DARK });
    pieces.push({ geo: thin, x: x * 0.42, y: 3.32, z: 1.38, rz: -x * 1.05, l: 0.1, a: 0.27, p: 0.14, tint: FUR }, { geo: thin, x: x * 0.3, y: 3.22, z: 1.82, l: 0.065, tint: 0x1a1214 });
    // Antlers with one large branch and two small ones.
    pieces.push({ geo: trunk, x: x * 0.42, y: 3.85, z: 1.35, rz: -x * 0.5, l: 0.06, a: 1.05, tint: BRIGHT }, { geo: trunk, x: x * 0.68, y: 4.1, z: 1.5, rz: -x * 0.2, rx: 0.7, l: 0.05, a: 0.6, tint: BRIGHT }, { geo: trunk, x: x * 0.8, y: 4.42, z: 1.3, rz: -x * 0.95, l: 0.05, a: 0.5, tint: BRIGHT });
  }
  return shape(pieces);
};
const snowmanModel = () => shape([
  { geo: thin, y: 1, l: 1.25, a: 1.1, tint: SNOW }, { geo: thin, y: 2.55, l: 0.92, a: 0.85, tint: SNOW }, { geo: thin, y: 3.8, l: 0.66, tint: SNOW },
  { geo: cone, y: 3.8, z: 0.6, rx: Math.PI / 2, l: 0.13, a: 0.75, tint: 0xff8a2b },
  { geo: trunk, y: 4.38, l: 0.72, a: 0.1, tint: 0x23263a }, { geo: trunk, y: 4.75, l: 0.48, a: 0.75, tint: 0x23263a }, { geo: trunk, y: 4.5, l: 0.5, a: 0.18, tint: 0xe0283a },
  { geo: new THREE.TorusGeometry(0.62, 0.17, 6, 14), y: 3.25, rx: Math.PI / 2, tint: 0xe0283a }, { x: 0.35, y: 2.75, z: 0.8, rx: -0.2, l: 0.28, a: 0.95, p: 0.14, tint: 0xe0283a },
  ...[-0.22, 0.22].map((x) => ({ geo: thin, x, y: 3.98, z: 0.58, l: 0.085, tint: 0x1a1a24 })), ...[2.3, 2.75].map((y) => ({ geo: thin, y, z: 0.86, l: 0.1, tint: 0x1a1a24 })),
  ...[-1, 1].map((x) => ({ geo: trunk, x: x * 1.25, y: 2.9, rz: -x * 1.05, l: 0.06, a: 1.3, tint: 0x5a3a28 })),
]);

export function* build(group, T) {
  const luck = createSeededRandom(77), tunnels = findTunnels(T), { pos, right, grassWidths } = T, OUTSIDE = G + 0.5 + THICK;
  // The upper road's wall extends down to the ice above a tunnel and to the ground elsewhere.
  const backgrounds = { [-1]: new Map(), 1: new Map() };
  for (const t of tunnels) for (const l of [-1, 1]) for (let e = -60; e <= 60; e++) {
    const k = (t.top + e + N) % N, { d, a } = near(T, t.low, pos[k], right[k], grassWidths[l][k] * l), distant = (a * T.LENGTH) / N;
    if (d < OUTSIDE && distant > t.before && distant < t.after) backgrounds[l].set(k, pos[(t.low + a + N) % N].y + archHeight(d, OUTSIDE, HIGH + THICK) - 0.5);
  }
  yield;
  yield* createRoad(group, T, {
    edge: (i) => ((i >> 3) % 2 ? 0xf6f9ff : 0xe6eeff),
    road: (i) => ((i >> 3) % 2 ? 0x65759f : 0x5e6d97),
    curb: (i) => ((i >> 2) % 2 ? 0xffffff : 0xe0283a),
    risk: 0xfff3c4, start: [0xffffff, 0x1c2447],
    walls: (stripe, l, barrierWall) => {
      stripe(barrierWall(l), -0.06, barrierWall(l), -1, () => SNOW);
      stripe(barrierWall(l), -1, barrierWall(l), { ground: (k) => backgrounds[l].get(k) ?? GROUND }, (i) => ((i >> 2) % 2 ? 0xa9c4f2 : 0xb7cff7));
    },
  });

  // Tunnels are covered with snow outside and lined with blue ice blocks and light arches inside.
  const lights = LIGHT_COLORS.map(() => []), keepAwake = (n, x, y, z, l = 0.2) => lights[((n % 4) + 4) % 4].push({ x, y, z, l });
  const f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() };
  for (const t of tunnels) {
    const s = (t.low / N) * T.LENGTH, fromOffset = s + t.before, until = s + t.after, v = [], c = [];
    arc(T, fromOffset, until, G + 0.5, HIGH, (k, i) => ((k + i) % 2 ? 0x8fb4ee : 0xa3c4f7), v, c);
    arc(T, fromOffset, until, OUTSIDE, HIGH + THICK, () => SNOW, v, c);
    // Thick frames of snow at both entrances.
    for (const [a, b] of [[fromOffset - 0.9, fromOffset + 0.5], [until - 0.5, until + 0.9]]) {
      arc(T, a, b, OUTSIDE + 0.35, HIGH + THICK + 0.35, () => 0xffffff, v, c);
      arc(T, a, b, G + 0.35, HIGH - 0.15, () => 0xffffff, v, c);
      for (const border of [a, b]) lid(T, border, G + 0.35, HIGH - 0.15, OUTSIDE + 0.35, HIGH + THICK + 0.35, v, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, surface({ finish: 'cotton', vertexColors: true, side: THREE.DoubleSide, emissive: 0x2c4a94, emissiveIntensity: 0.55 })));
    yield;
    const arches = Math.round((until - fromOffset) / 7);
    for (let k = 0; k <= arches; k++) {
      T.frame(fromOffset - 1 + ((until - fromOffset + 2) * k) / arches, f);
      for (let i = 1; i < 24; i++) {
        const a = (i / 24) * Math.PI, cos = Math.cos(a), d = (G + 0.1) * Math.sign(cos) * Math.abs(cos) ** (2 / SHAPE), y = f.p.y + (HIGH - 0.4) * Math.sin(a) ** (2 / SHAPE);
        keepAwake(i + k, f.p.x + f.r.x * d, y, f.p.z + f.r.z * d, 0.21);
      }
    }
    yield;
  }

  // The rising road leaves room for one giant Christmas tree inside each loop.
  const trees = NORTH_POLE_CROSSINGS.map(([a, b]) => {
    const m = new THREE.Vector3(); let n = 0;
    // The midpoint of the loop is opposite the crossing, so use only the rounded stretch.
    for (let u = a + (b - a) * 0.2; u < b - (b - a) * 0.2; u += 0.001) { m.add(pos[Math.floor(u * N) % N]); n++; }
    m.divideScalar(n);
    // Search for the spot farthest from the road to center the tree in the opening.
    let x = m.x, z = m.z, clearance = -Infinity;
    for (let i = -10; i <= 10; i++) for (let k = -10; k <= 10; k++) {
      const d = distanceToTrack(T, m.x + i, m.z + k);
      if (d > clearance) { clearance = d; x = m.x + i; z = m.z + k; }
    }
    return { x, y: GROUND, z, l: Math.max(1.8, Math.min(6.4, clearance - 0.6)) };
  });
  const outsideLoops = (v) => trees.every((q) => Math.hypot(v.x - q.x, v.z - q.z) > 17);
  // Snowy ground, drifts, and mountains in the distance.
  const ground = new THREE.Mesh(new THREE.CircleGeometry(520, 40), surface({ finish: 'cotton', color: 0xe9f0ff }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = GROUND;
  group.add(ground);
  yield;
  const drifts = offTrackPoints(T, luck, { howMany: 46, area: 330, clearance: 17 }).filter(outsideLoops).map((m) => { const l = luck.between(8, 16); return { ...m, y: GROUND - 0.5, l, a: l * luck.between(0.16, 0.34), p: l * luck.between(0.8, 1.2) }; });
  replay(group, BALL, surface({ finish: 'cotton' }), drifts);
  yield;
  const peaks = Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * 6.283 + luck() * 0.15, r = luck.between(340, 400), l = luck.between(38, 66); return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: GROUND - 2, l, a: l * luck.between(0.8, 1.35), steering: luck() * 3 }; });
  replay(group, shape([{ geo: new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0), tint: 0x7f95cf }, { geo: new THREE.ConeGeometry(0.47, 0.46, 7).translate(0, 0.775, 0), tint: 0xffffff }]), vertexColored(), peaks);
  yield;

  // Snowdrifts line the edge with a light every so often.
  const barrierWall = barrierWallPositions(T, 4, 0.2);
  replay(group, SMALL_BALL, surface({ finish: 'cotton' }), barrierWall.map((m) => ({ ...m, l: 0.95, a: 0.75, p: 2.35 })));
  barrierWall.forEach((m) => { if (m.number % 2) keepAwake(m.number >> 1, m.x, m.y + 0.85, m.z, 0.24); });
  yield;

  // Place objects along the track. Where the road is elevated, give each object a small snow hill.
  const hills = [];
  const placeOnSnow = (v, wide) => {
    let y = GROUND;
    if (v.trackHeight > 4) {
      if (distanceToTrack(T, v.x, v.z) < wide + 2.2) return null;
      y = v.trackHeight - 1;
      hills.push({ x: v.x, y: (y + GROUND) / 2, z: v.z, l: wide + 1.6, a: y - GROUND });
    }
    return { ...v, y };
  };
  const slots = roadsidePoints(T, luck, { each: 17, fromOffset: 8.5, until: 11, clearance: 8.5, startPoint: 9 }).filter(outsideLoops);
  const houses = [], pines = [], reindeer = [], figures = [];
  slots.forEach((v, i) => {
    const kind = ['house', 'pine', 'reindeer', 'house', 'snowman', 'pine'][(i * 5 + (i >> 2)) % 6], q = placeOnSnow(v, kind === 'house' ? 6.2 : 3.4);
    if (!q) return;
    // Face the house toward the track and angle it a little toward approaching karts.
    const facing = v.facingTrack + (v.trackSide * Math.PI) / 2;
    if (kind === 'house') houses.push({ ...q, steering: facing - v.trackSide * 0.75, l: luck.between(0.95, 1.12) });
    else if (kind === 'pine') pines.push({ ...q, l: luck.between(1.1, 1.6), steering: luck() * 6 });
    else if (kind === 'reindeer') reindeer.push({ ...q, steering: facing + luck.between(-0.9, 0.9), l: luck.between(1.15, 1.4) });
    else figures.push({ ...q, steering: facing - v.trackSide * 0.8, l: luck.between(1, 1.25) });
  });
  yield;
  const freeSlots = offTrackPoints(T, luck, { howMany: 120, area: 260, clearance: 9 }).filter(outsideLoops).map((l) => ({ ...l, y: GROUND }));
  freeSlots.forEach((l, i) => {
    if (i % 12 === 0) reindeer.push({ ...l, steering: luck() * 6, l: 1.3 });
    else pines.push({ ...l, steering: luck() * 6, l: luck.between(1.3, 2.5) });
  });
  yield;
  replay(group, new THREE.CylinderGeometry(1, 1.35, 1, 14), surface({ finish: 'cotton' }), hills);
  replay(group, pineModel(), vertexColored(), pines);
  yield;
  const paintworks = [[0x9a5a36, 0xc92f3a], [0xb8483c, 0x2f7d4f], [0x4f7a9a, 0xe0a030]];
  for (const [n, pair] of paintworks.entries()) { replay(group, houseModel(...pair), vertexColored(), houses.filter((_, i) => i % 3 === n)); yield; }
  replay(group, windows(), new THREE.MeshBasicMaterial({ color: 0xffd873 }), houses);
  yield;
  replay(group, reindeerModel(false), vertexColored(), reindeer.filter((_, i) => i % 4));
  replay(group, reindeerModel(true), vertexColored(), reindeer.filter((_, i) => i % 4 === 0));
  yield;
  replay(group, snowmanModel(), vertexColored(), figures);
  const point = new THREE.Vector3(), AXIS = new THREE.Vector3(0, 1, 0);
  houses.forEach((k) => HOUSE_LIGHTS.forEach(([a, b, d], n) => { point.set(a, b, d).multiplyScalar(k.l).applyAxisAngle(AXIS, k.steering); keepAwake(n, k.x + point.x, k.y + point.y, k.z + point.z, 0.19); }));
  yield;

  // A giant Christmas tree in the middle of each loop.
  const branches = [[0, 1, 7.5], [4.6, 0.84, 6.8], [8.8, 0.66, 6.2], [12.6, 0.47, 5.6]];
  for (const q of trees) {
    const g = shape(branches.flatMap(([y, l, a]) => [{ geo: cone, y: y + 1, l: l * q.l, a, tint: 0x1a6b4a }, { geo: cone, y: y + 1 + a * 0.5, l: l * q.l * 0.56, a: a * 0.52, tint: SNOW }]));
    const m = new THREE.Mesh(g, vertexColored());
    m.position.set(q.x, q.y, q.z);
    group.add(m);
    let n = 0;
    for (const [y, l, a] of branches) for (const t of [0.06, 0.3]) for (let k = 0; k < 16; k++) {
      const g2 = (k / 16) * 6.283 + t * 4, r = l * q.l * (1 - t) + 0.12;
      keepAwake(n++, q.x + Math.cos(g2) * r, q.y + y + 1 + a * t, q.z + Math.sin(g2) * r, 0.3);
    }
  }
  yield;
  const tips = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.8 : 1.9, a = Math.PI / 2 + (i * Math.PI) / 5; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); }));
  replay(group, new THREE.ExtrudeGeometry(tips, { depth: 0.4, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: 0xffe25a }), trees.map((q) => ({ x: q.x, y: q.y + 20.2, z: q.z, l: 1 })));
  yield;

  // Lights of the same color blink together.
  const glass = new THREE.OctahedronGeometry(1, 1), materials = lights.map((list, i) => {
    const m = new THREE.MeshBasicMaterial({ color: LIGHT_COLORS[i] });
    replay(group, glass, m, list);
    return m;
  });
  yield;
  const moveSky = yield* buildSky(group, luck);
  const snow = createSnow(luck, T, tunnels);
  group.add(snow);
  const isAwake = LIGHT_COLORS.map((tint) => new THREE.Color(tint));
  group.userData.animate = (time) => {
    materials.forEach((m, i) => { const wave = Math.sin(time * 4.2 + (i * Math.PI) / 2); m.color.copy(isAwake[i]).multiplyScalar(0.28 + 0.72 * Math.min(1, Math.max(0, 0.5 + wave * 1.4))); });
    snow.material.uniforms.time.value = time;
    moveSky(time);
  };
  yield;
  // Candy canes hold up the start banner.
  createStartGate(group, T, (gate, x) => {
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(trunk, surface({ color: i % 2 ? 0xe0283a : 0xffffff }));
      b.scale.set(0.95, 1.5, 0.95); b.position.set(x, 0.75 + i * 1.5, 0); b.castShadow = true;
      gate.add(b);
    }
  }, [0xffffff, 0xe0283a]);
}

// Close the gap between the inner and outer shells at the mouth of the tunnel.
function lid(T, s, l1, a1, l2, a2, v, c) {
  const f = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() }, SIDES = 16;
  T.frame(s, f);
  const knot = (i, wide, high) => {
    const foot = i === 0 || i === SIDES + 2, a = (Math.max(0, Math.min(SIDES, i - 1)) / SIDES) * Math.PI, cos = Math.cos(a), d = wide * Math.sign(cos) * Math.abs(cos) ** (2 / SHAPE);
    return [f.p.x + f.r.x * d, foot ? GROUND : f.p.y + high * Math.sin(a) ** (2 / SHAPE), f.p.z + f.r.z * d];
  };
  for (let i = 0; i < SIDES + 2; i++) {
    const [p, q, r, t] = [knot(i, l1, a1), knot(i + 1, l1, a1), knot(i + 1, l2, a2), knot(i, l2, a2)];
    for (const n of [p, q, r, p, r, t]) { v.push(...n); c.push(1, 1, 1); }
  }
}
