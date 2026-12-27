import * as THREE from 'three';
import { BALL, CUBE, paintwork, replay, shape } from '../workshop.js';

export const HORIZON = 0xffdcec;
// The sun stands ahead of the start line, a little to the right of the gate and low enough to be seen from behind a kart.
const YAW = -2.53, HEIGHT = 0.21;
const SUN = new THREE.Vector3(Math.sin(YAW) * Math.cos(HEIGHT), Math.sin(HEIGHT), Math.cos(YAW) * Math.cos(HEIGHT));

// The sky and its lollipop sun are painted by direction, so they stay infinitely far behind everything.
function candySky() {
  const uniforms = { sun: { value: SUN }, time: { value: 0 } };
  for (const [name, tint] of Object.entries({ horizon: HORIZON, pink: 0xffa3d2, lilac: 0xc3a0ff, blue: 0x78b4ff, glow: 0xfff0b0, syrup: 0xffa60d, cream: 0xffe886, honey: 0xffa03a })) uniforms[name] = { value: new THREE.Color(tint) };
  const dome = new THREE.Mesh(CUBE, new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww;
      }`,
    fragmentShader: `
      uniform vec3 sun, horizon, pink, lilac, blue, glow, syrup, cream, honey;
      uniform float time;
      varying vec3 direction;
      const float SIZE = 0.135; // Radius of the lollipop, as a tangent.
      void main() {
        vec3 d = normalize(direction);
        vec3 color = mix(horizon, pink, smoothstep(0.0, 0.2, d.y));
        color = mix(color, lilac, smoothstep(0.14, 0.42, d.y));
        color = mix(color, blue, smoothstep(0.36, 0.85, d.y));
        float facing = dot(d, sun);
        if (facing > 0.0) {
          vec3 right = normalize(cross(sun, vec3(0.0, 1.0, 0.0)));
          vec2 p = vec2(dot(d, right), dot(d, cross(right, sun))) / facing / SIZE;
          float r = length(p), angle = atan(p.y, p.x), soft = fwidth(r) + 0.002;
          color = mix(color, glow, 0.8 * exp(-max(r - 1.0, 0.0) * 1.9) + 0.2 * exp(-r * 0.45));
          // Two flavors swirl out from the middle to the very edge.
          float swirl = sin(angle * 6.0 - r * 5.0 + time * 0.25), edge = 6.0 * soft / max(r, 0.05) + 0.05;
          vec3 candy = mix(syrup, cream, smoothstep(-edge, edge, swirl));
          // A plump sweet: it curves away at the edge, where the sugar looks deeper, and light shines through the middle.
          float plump = sqrt(max(1.0 - r * r, 0.0));
          vec3 normal = vec3(p * 0.9, plump + 0.25);
          float light = dot(normalize(normal), normalize(vec3(-0.45, 0.65, 0.75)));
          candy = mix(candy, candy * honey * 1.25, max(0.6 * smoothstep(0.75, 0.1, light), 0.45 * smoothstep(0.72, 1.0, r)));
          candy = mix(candy, vec3(1.0, 0.98, 0.86), 0.45 * exp(-r * r * 3.5));
          // Glazed sugar: a long curved shine, a small one beside it and a faint reflection below.
          float turn = abs(angle - 2.2);
          float shine = smoothstep(0.085, 0.03, abs(r - 0.74)) * smoothstep(0.55, 0.4, turn);
          shine = max(shine, smoothstep(0.075, 0.045, length(p - 0.74 * vec2(cos(1.42), sin(1.42)))));
          float below = smoothstep(0.1, 0.0, abs(r - 0.86)) * smoothstep(0.8, 0.1, abs(angle + 0.95));
          candy = mix(candy, vec3(1.0), max(0.92 * shine, 0.4 * below));
          color = mix(color, candy, 1.0 - smoothstep(1.0 - soft, 1.0 + soft, r));
        }
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  return { dome, uniforms };
}

// Spun sugar: soft pale strands wrap around every puff.
const strands = () => paintwork(256, 128, (x) => {
  x.fillStyle = '#f4e9f1'; x.fillRect(0, 0, 256, 128);
  x.lineCap = 'round'; x.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  // Three passes, each thinner, soften the edge of a strand.
  for (const extra of [5, 2.5, 0]) for (let i = 0; i < 30; i++) {
    const y = (i * 37) % 128, sway = 4 + (i * 7) % 7, phase = i * 1.7;
    x.lineWidth = 1.5 + (i % 4) * 1.5 + extra;
    x.beginPath();
    // Whole waves around the puff, so the strands meet at the seam.
    for (let u = 0; u <= 256; u += 8) x.lineTo(u, y + Math.sin(u / 256 * Math.PI * 4 + phase) * sway);
    x.stroke();
  }
}, { repeats: true });

// Each cloud is a fluffy heap, wide at the base, that fades from one flavor to another.
const HEAPS = [
  [[0, 0.5, 0, 1], [-1.15, 0.28, 0.15, 0.78], [1.2, 0.3, -0.1, 0.82], [-2.05, 0.05, -0.05, 0.5], [2.1, 0.08, 0.1, 0.54], [0.5, 1.18, 0.05, 0.66], [-0.5, 1, -0.3, 0.6], [0.2, 0.1, 0.75, 0.68]],
  [[-0.6, 0.45, 0, 0.92], [0.75, 0.62, 0.05, 1.02], [1.9, 0.2, 0, 0.66], [-1.75, 0.15, 0.1, 0.62], [0.35, 1.45, -0.05, 0.6], [1.15, 1.25, 0.1, 0.5], [0, 0.05, 0.75, 0.66]],
];
function heap(balls, low, high) {
  const geo = shape(balls.map(([x, y, z, l]) => ({ geo: BALL, x, y, z, l, a: l * 0.92 }))), { position, normal, color } = geo.attributes;
  const uv = BALL.toNonIndexed().attributes.uv.array, a = new THREE.Color(low), b = new THREE.Color(high), c = new THREE.Color();
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(balls.flatMap(() => [...uv]), 2));
  // The light is painted on: every puff is pale on top, and so is the whole heap.
  for (let i = 0; i < position.count; i++) { c.copy(a).lerp(b, THREE.MathUtils.clamp(0.28 + position.getY(i) * 0.24 + normal.getY(i) * 0.42, 0, 1)); color.setXYZ(i, c.r, c.g, c.b); }
  return geo;
}

export function* buildCandySky(group, T, luck) {
  const { dome, uniforms } = candySky();
  group.add(dome);
  yield;
  // Nothing hides the lollipop, wherever a kart is on the lap.
  const toCloud = new THREE.Vector3();
  const hidesSun = (q) => T.pos.some((p, i) => i % 12 === 0 && toCloud.set(q.x, q.y + q.l * 0.4, q.z).sub(p).angleTo(SUN) < 0.17 + 2.6 * q.l / toCloud.length());
  // Low clouds far away, a middle ring and a few big ones overhead.
  const RINGS = [{ howMany: 18, far: [390, 450], high: [48, 100], size: [15, 23] }, { howMany: 12, far: [270, 340], high: [70, 115], size: [14, 20] }, { howMany: 8, far: [120, 210], high: [75, 100], size: [10, 14] }];
  const flavors = [[0xff86c4, 0xfff0f8], [0x86ccff, 0xffe9f6], [0xc79bff, 0xfff0fb]], places = flavors.map(() => []);
  for (const { howMany, far, high, size } of RINGS) {
    for (let i = 0; i < howMany; i++) for (let attempt = 0; attempt < 8; attempt++) {
      const a = (i + luck.between(-0.4, 0.4)) * Math.PI * 2 / howMany, r = luck.between(...far), l = luck.between(...size);
      const cloud = { x: Math.cos(a) * r, y: luck.between(...high), z: Math.sin(a) * r, l, a: l * luck.between(0.75, 0.95), p: l * 0.8, steering: -a - Math.PI / 2 + luck.between(-0.35, 0.35) };
      if (hidesSun(cloud)) continue;
      places[i % 3].push(cloud);
      break;
    }
    yield;
  }
  // The clouds have no fog, so their colors stay as vivid as the sweets below.
  const material = new THREE.MeshBasicMaterial({ map: strands(), vertexColors: true, fog: false }), layers = [];
  for (const [i, [low, high]] of flavors.entries()) { layers.push(replay(group, heap(HEAPS[i % 2], low, high), material, places[i])); yield; }
  return (time) => {
    uniforms.time.value = time;
    layers.forEach((m, i) => { m.position.x = Math.sin(time * 0.035 + i * 2.1) * 8; m.position.z = Math.cos(time * 0.035 + i * 2.1) * 8; m.updateMatrix(); });
  };
}
