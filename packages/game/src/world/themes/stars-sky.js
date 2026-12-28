import * as THREE from 'three';
import { CUBE, createSeededRandom } from '../workshop.js';

// The dusk sky of the outpost moon: stars, a faint nebula, near and far planets, and dust over the horizon.
export const HAZE = 0x8c6a62; // The fog and the sky's horizon share it, so the edge of the ground never shows.
// Where the ringed planet hangs, in degrees. It backs the podium, beside the start gate.
export const PLANET_YAW = 111;
const PLANET_HEIGHT = 7.5;

// Smooth value noise for the nebula.
function noise(x, y, z) {
  const hash = (a, b, c) => { const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return n - Math.floor(n); };
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), ease = (t) => t * t * (3 - 2 * t), u = ease(x - i), v = ease(y - j), w = ease(z - k), mix = THREE.MathUtils.lerp;
  const face = (c) => mix(mix(hash(i, j, c), hash(i + 1, j, c), u), mix(hash(i, j + 1, c), hash(i + 1, j + 1, c), u), v);
  return mix(face(k), face(k + 1), w);
}
const LOWEST = -0.05; // The sine of the lowest height the sky texture covers.

// Screen colors, matching the fog, which is applied after the color space conversion.
const rgb = (hex) => [hex >> 16, (hex >> 8) & 255, hex & 255].map((v) => v / 255);
const SKY = { ember: rgb(0xd98a4e), steel: rgb(0x4a5574), navy: rgb(0x0d132e), haze: rgb(HAZE) };

// The dusk colors, the banks of dust and the nebula never change, so they are baked once into a map of
// directions. Its rows crowd toward the horizon, where the colors change fastest.
export function* bakeSky() {
  const WIDE = 512, HIGH = 256, data = new Uint8Array(WIDE * HIGH * 4), smooth = THREE.MathUtils.smoothstep, mix = THREE.MathUtils.lerp;
  for (let row = 0; row < HIGH; row++) {
    const y = LOWEST + ((row + 0.5) / HIGH) ** 2 * (1 - LOWEST), flat = Math.sqrt(1 - y * y);
    for (let column = 0; column < WIDE; column++) {
      const a = ((column + 0.5) / WIDE - 0.5) * Math.PI * 2, x = Math.sin(a) * flat, z = Math.cos(a) * flat;
      // Long banks of dust lie over the horizon.
      const bank = Math.sin(x * 5 + z * 3) * 0.012 + Math.sin(z * 11 - x * 7) * 0.007;
      const low = (1 - smooth(Math.abs(y - 0.075 - bank), 0.004, 0.02)) * 0.45, up = (1 - smooth(Math.abs(y - 0.13 + bank), 0.002, 0.012)) * 0.3;
      const band = Math.exp(-(((y - 0.34 - 0.2 * x + 0.12 * z) * 3.2) ** 2)) * smooth(y, 0.05, 0.22);
      let glow = 0, hue = 0;
      if (band > 0.004) {
        const clouds = 0.55 * noise(x * 3.6, y * 3.6, z * 3.6) + 0.3 * noise(x * 7.6, y * 7.6, z * 7.6) + 0.15 * noise(x * 15.5, y * 15.5, z * 15.5);
        glow = smooth(clouds, 0.34, 0.85) * band * 0.85;
        hue = smooth(noise(x * 2.2 + 5, y * 2.2 + 5, z * 2.2 + 5), 0.35, 0.65);
      }
      const nebula = [0.04 + 0.34 * hue, 0.2 - 0.06 * hue, 0.3 - 0.18 * hue];
      for (let c = 0; c < 3; c++) {
        let v = mix(SKY.haze[c], SKY.ember[c], smooth(y, 0, 0.05));
        v = mix(v, SKY.steel[c], smooth(y, 0.035, 0.24));
        v = mix(v, SKY.navy[c], smooth(y, 0.2, 0.55));
        v = mix(mix(v, SKY.haze[c] * 0.72, low), SKY.haze[c] * 0.8, up);
        data[(row * WIDE + column) * 4 + c] = Math.min(1, v + nebula[c] * glow) * 255;
      }
      data[(row * WIDE + column) * 4 + 3] = 255;
    }
    if (row % 4 === 3) yield;
  }
  const map = new THREE.DataTexture(data, WIDE, HIGH);
  map.wrapS = THREE.RepeatWrapping;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// Puts a direction on the far plane, wherever the camera is.
const FAR_AWAY = '(projectionMatrix * vec4(mat3(viewMatrix) * direction, 1.0)).xyww';

function dome(map) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { map: { value: map } },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = ${FAR_AWAY};
      }`,
    fragmentShader: `
      uniform sampler2D map;
      varying vec3 direction;
      void main() {
        vec3 d = normalize(direction);
        float row = sqrt(max(0.0, d.y - (${LOWEST})) / (1.0 - (${LOWEST})));
        gl_FragColor = vec4(texture2D(map, vec2(atan(d.x, d.z) / 6.283185 + 0.5, row)).rgb, 1.0);
        #include <screen_color>
      }`,
  });
  const mesh = new THREE.Mesh(CUBE, material);
  mesh.renderOrder = 1; // After the solid scenery, so only the visible sky is painted.
  return mesh;
}

// Stars are single points, so they cost only the pixels they light. Some twinkle.
function stars(uniforms) {
  const luck = createSeededRandom(97), at = [], tint = [], beat = [], size = [];
  const colors = [[1, 1, 1], [1, 1, 1], [0.66, 0.84, 1], [1, 0.92, 0.66], [1, 0.72, 0.88]];
  // How many of each size, and their radius in radians.
  for (const [howMany, radius, bright] of [[1300, 0.0016, 0.75], [190, 0.0031, 0.9], [26, 0.005, 1]]) {
    for (let i = 0; i < howMany; i++) {
      const y = luck.between(0.04, 1), a = luck() * Math.PI * 2, flat = Math.sqrt(1 - y * y), color = luck.one(colors);
      const light = bright * (0.55 + 0.45 * luck()) * THREE.MathUtils.smoothstep(y, 0.03, 0.2);
      at.push(Math.sin(a) * flat, y, Math.cos(a) * flat);
      tint.push(color[0] * light, color[1] * light, color[2] * light);
      beat.push(luck());
      size.push(radius);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, values, width] of [['position', at, 3], ['tint', tint, 3], ['beat', beat, 1], ['size', size, 1]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, width));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float time, tall;
      attribute vec3 tint;
      attribute float beat, size;
      varying vec3 light;
      varying float radius;
      void main() {
        vec3 direction = position;
        gl_Position = ${FAR_AWAY};
        light = tint * (beat > 0.55 ? 0.72 + 0.28 * sin(time * (1.5 + beat * 2.0) + beat * 40.0) : 1.0);
        radius = size * projectionMatrix[1][1] * tall * 0.5;
        gl_PointSize = max(2.0, radius * 5.0);
      }`,
    fragmentShader: `
      varying vec3 light;
      varying float radius;
      void main() {
        // The distance from the middle, in radiuses of the star: a sharp core and a short glow.
        float away = length(gl_PointCoord - 0.5) * 5.0, soft = 0.8 / max(1.0, radius);
        float glow = (1.0 - smoothstep(1.0 - soft, 1.0 + soft, away)) + 0.3 * exp(-away * 1.6);
        gl_FragColor = vec4(light * glow, 1.0);
        #include <screen_color>
      }`,
  }));
  const viewport = new THREE.Vector4();
  points.onBeforeRender = (renderer) => { uniforms.tall.value = renderer.getCurrentViewport(viewport).w; };
  points.renderOrder = -2;
  return points;
}

// Every world is a square facing the viewer, all in one mesh, so only the pixels around a world are painted.
function worlds() {
  // Bearing and height in degrees, radius in radians, what kind of world, and how far its glow and ring reach.
  const list = [
    [22, 14, 0.026, 0, 1.6], [64, 27, 0.015, 1, 1.6], [172, 13, 0.022, 2, 1.6], [-96, 28, 0.018, 3, 1.6], [-12, 31, 0.012, 4, 1.6],
    [-52, 17, 0.096, 5, 1.8], [-142, 19, 0.068, 6, 1.8], [PLANET_YAW, PLANET_HEIGHT, 0.128, 7, 2.6],
  ];
  const at = [], corner = [], kind = [], size = [], index = [];
  list.forEach(([yaw, up, radius, which, reach], n) => {
    const a = THREE.MathUtils.degToRad(yaw), b = THREE.MathUtils.degToRad(up);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      at.push(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
      size.push(radius);
      corner.push(x * reach, y * reach);
      kind.push(which);
    }
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => n * 4 + k));
  });
  const geometry = new THREE.BufferGeometry();
  for (const [name, values, width] of [['position', at, 3], ['corner', corner, 2], ['kind', kind, 1], ['radius', size, 1]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, width));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    depthWrite: false, transparent: true, side: THREE.DoubleSide,
    // The color comes already weighted by how much it covers, and glows add to the sky behind.
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `
      attribute vec2 corner;
      attribute float kind, radius;
      varying vec3 direction;
      varying vec2 p;
      varying float size, which;
      void main() {
        vec3 middle = position, right = normalize(cross(middle, vec3(0.0, 1.0, 0.0)));
        size = radius;
        direction = middle + (right * corner.x + cross(right, middle) * corner.y) * radius;
        p = corner;
        which = kind;
        gl_Position = ${FAR_AWAY};
      }`,
    fragmentShader: `
      uniform vec3 haze;
      varying vec3 direction;
      varying vec2 p;
      varying float size, which;
      vec4 color = vec4(0.0);
      void paint(vec3 tint, float cover) { color = color * (1.0 - cover) + vec4(tint, 1.0) * cover; }
      float disk(float r, float soft) { return 1.0 - smoothstep(1.0 - soft, 1.0 + soft, r); }
      // Daylight comes from the upper left, and the night side turns a deep violet.
      vec3 shaded(vec3 skin, vec3 n) {
        float lit = clamp(dot(n, normalize(vec3(-0.55, 0.5, 0.66))), 0.0, 1.0);
        vec3 ball = mix(skin * vec3(0.5, 0.34, 0.66), skin, smoothstep(0.0, 0.75, lit));
        return ball + vec3(0.32, 0.14, 0.34) * pow(1.0 - n.z, 3.0);
      }
      void halo(inout vec3 color, float r, vec3 tint) { color += tint * exp(-max(0.0, r - 1.0) * 6.0) * 0.4 * step(1.0, r); }
      void halo(float r, vec3 tint) { color.rgb += tint * exp(-max(0.0, r - 1.0) * 6.0) * 0.4 * step(1.0, r); }
      // A distant world is small, plain and washed out by the air.
      void distantWorld(float r, float soft, vec3 tint, vec3 stripe, float stripes) {
        halo(r, tint * 0.35);
        if (r > 1.1) return;
        vec3 n = vec3(p, sqrt(max(0.0, 1.0 - r * r)));
        paint(shaded(mix(tint, stripe, smoothstep(0.2, 0.7, sin((p.y + 0.25 * p.x) * stripes))), n), disk(r, soft) * 0.72);
      }
      // Round hollows with a bright lip, placed on the ball.
      float crater(vec3 n, vec3 middle, float wide) {
        float away = length(n - normalize(middle)) / wide;
        return away > 1.3 ? 0.0 : -0.2 * (1.0 - smoothstep(0.7, 0.95, away)) + 0.16 * (smoothstep(0.8, 0.98, away) - smoothstep(1.0, 1.25, away));
      }
      void main() {
        vec3 d = normalize(direction);
        float pixel = length(fwidth(d)) * 0.7;
        float r = length(p), air = 0.45 * (1.0 - smoothstep(0.0, 0.11, d.y));
        if (which < 0.5) distantWorld(r, pixel / size, vec3(0.98, 0.72, 0.56), vec3(1.0, 0.88, 0.74), 7.0);
        else if (which < 1.5) distantWorld(r, pixel / size, vec3(0.66, 0.9, 0.92), vec3(0.9, 0.98, 1.0), 4.0);
        else if (which < 2.5) distantWorld(r, pixel / size, vec3(0.78, 0.68, 0.98), vec3(0.95, 0.75, 0.9), 9.0);
        else if (which < 3.5) distantWorld(r, pixel / size, vec3(0.99, 0.66, 0.74), vec3(0.99, 0.66, 0.74), 1.0);
        else if (which < 4.5) distantWorld(r, pixel / size, vec3(0.94, 0.95, 0.82), vec3(0.8, 0.86, 0.72), 5.0);
        else if (which < 5.5) {
          // A turquoise giant with swirling weather and one great storm.
          halo(r, vec3(0.2, 0.6, 0.7));
          if (r < 1.1) {
            vec3 n = vec3(p, sqrt(max(0.0, 1.0 - r * r)));
            vec2 storm = p - vec2(0.24, -0.26);
            float eye = length(storm * vec2(1.0, 1.55)), turn = atan(storm.y, storm.x);
            float flow = p.y * 0.95 - p.x * 0.3 + 0.11 * sin(p.x * 5.0 + p.y * 3.0) + 0.05 * sin(p.x * 13.0 - p.y * 7.0) + 0.16 * exp(-eye * 4.0) * sin(turn * 2.0);
            vec3 skin = mix(vec3(0.12, 0.62, 0.68), vec3(0.45, 0.88, 0.76), smoothstep(-0.3, 0.3, sin(flow * 12.0)));
            skin = mix(skin, vec3(0.86, 0.99, 0.9), smoothstep(0.6, 0.9, sin(flow * 7.0 + 2.0)));
            skin = mix(skin, vec3(0.16, 0.32, 0.66), smoothstep(0.55, 0.85, abs(flow)));
            float spiral = 0.5 + 0.5 * sin(turn * 2.0 + eye * 30.0);
            skin = mix(skin, mix(vec3(1.0, 0.97, 0.88), vec3(1.0, 0.68, 0.6), spiral), 1.0 - smoothstep(0.24, 0.36, eye));
            paint(mix(shaded(skin, n), haze, air), disk(r, pixel / size));
          }
        } else if (which < 6.5) {
          // A rusty coral world full of craters.
          halo(r, vec3(0.6, 0.3, 0.25));
          if (r < 1.1) {
            vec3 n = vec3(p, sqrt(max(0.0, 1.0 - r * r)));
            vec3 skin = mix(vec3(0.96, 0.52, 0.42), vec3(0.99, 0.7, 0.46), smoothstep(-0.4, 0.5, sin(p.x * 4.0 + 1.7 * sin(p.y * 5.0))));
            skin = mix(skin, vec3(0.7, 0.34, 0.45), smoothstep(0.45, 0.8, sin(p.y * 4.0 - p.x * 2.0 + 1.0)) * 0.7);
            skin *= 1.0 + crater(n, vec3(-0.4, 0.3, 0.8), 0.3) + crater(n, vec3(0.35, -0.1, 0.9), 0.2) + crater(n, vec3(-0.15, -0.55, 0.75), 0.24)
              + crater(n, vec3(0.45, 0.55, 0.65), 0.17) + crater(n, vec3(0.0, 0.12, 1.0), 0.1) + crater(n, vec3(-0.7, -0.15, 0.6), 0.16) + crater(n, vec3(0.75, -0.45, 0.45), 0.2);
            paint(mix(shaded(skin, n), haze, air), disk(r, pixel / size));
          }
        } else {
          // The ringed planet.
          halo(r, vec3(0.45, 0.24, 0.4));
          // The ring is a tilted ellipse, which passes behind the planet above and in front of it below.
          vec2 q = vec2(p.x * 0.956 + p.y * 0.292, p.y * 0.956 - p.x * 0.292);
          float ring = length(vec2(q.x, q.y / 0.27)), soft = fwidth(ring) * 0.7;
          float inRing = smoothstep(1.34 - soft, 1.34 + soft, ring) * (1.0 - smoothstep(2.12 - soft, 2.12 + soft, ring));
          inRing *= 1.0 - 0.85 * (smoothstep(1.77 - soft, 1.77 + soft, ring) - smoothstep(1.86 - soft, 1.86 + soft, ring));
          vec3 ringColor = mix(vec3(1.0, 0.87, 0.72), vec3(0.62, 0.86, 0.94), smoothstep(1.5, 2.0, ring)) * (0.92 + 0.08 * sin(ring * 34.0));
          if (q.y > 0.0) paint(ringColor, inRing * 0.9);
          if (r < 1.1) {
            vec3 n = vec3(p, sqrt(max(0.0, 1.0 - r * r)));
            float lat = q.y + 0.1 * q.x * q.x + 0.05 * sin(q.x * 6.0 + q.y * 9.0);
            vec3 skin = mix(vec3(1.0, 0.72, 0.66), vec3(1.0, 0.88, 0.7), smoothstep(-0.2, 0.2, sin(lat * 11.0)));
            skin = mix(skin, vec3(0.74, 0.66, 0.96), smoothstep(0.35, 0.75, sin(lat * 6.0 + 1.3)));
            skin = mix(skin, vec3(0.6, 0.88, 0.9), smoothstep(0.55, 0.8, lat));
            paint(mix(shaded(skin, n), haze, air), disk(r, pixel / size));
          }
          if (q.y <= 0.0) paint(ringColor, inRing * 0.95);
        }
        if (color == vec4(0.0)) discard;
        gl_FragColor = color;
        #include <screen_color>
      }`,
  });
  material.uniforms.haze = { value: new THREE.Vector3(...rgb(HAZE)) };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -1;
  return mesh;
}

// The sky stays infinitely far behind everything. `time` makes the stars twinkle.
export function duskSky(map) {
  const uniforms = { time: { value: 0 }, tall: { value: 800 } };
  const meshes = [dome(map), stars(uniforms), worlds()];
  for (const mesh of meshes) mesh.frustumCulled = false;
  return { meshes, time: uniforms.time };
}
