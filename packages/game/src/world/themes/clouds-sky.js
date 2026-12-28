import * as THREE from 'three';
import { BALL, CUBE, replay } from '../workshop.js';
import { puff } from './clouds-scenery.js';
import { surface } from '../../look/look.js';

export const HORIZON = 0xcdebff;

function daylight() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      horizon: { value: new THREE.Color(HORIZON) },
      zenith: { value: new THREE.Color(0x3f9bef) },
      glow: { value: new THREE.Color(0xffe3a3) },
      sun: { value: new THREE.Vector3(-0.51, 0.36, -0.78).normalize() },
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        // The sky stays behind the course from every position on the lap.
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww;
      }`,
    fragmentShader: `
      uniform vec3 horizon, zenith, glow, sun;
      varying vec3 direction;
      void main() {
        vec3 d = normalize(direction);
        vec3 color = mix(horizon, zenith, pow(smoothstep(0.0, 0.83, d.y), 0.62));
        float angle = 1.0 - dot(d, sun);
        color = mix(color, glow, 0.42 * exp(-angle * 60.0));
        color = mix(color, vec3(1.0, 0.98, 0.85), 1.0 - smoothstep(0.002, 0.0044, angle));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(CUBE, material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  return dome;
}

export function* buildCloudSky(group, luck) {
  group.add(daylight());
  yield;
  const geo = BALL.clone(), position = geo.attributes.position, colors = [];
  const peach = new THREE.Color(0xffd9c7), white = new THREE.Color(0xffffff), color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    color.copy(peach).lerp(white, THREE.MathUtils.smoothstep(position.getY(i), -0.96, 0.05));
    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = surface({ finish: 'cotton', vertexColors: true, emissive: 0xffe5d6, emissiveIntensity: 0.29 });
  const layers = [];
  for (let band = 0; band < 2; band++) {
    const places = [];
    for (let i = 0; i < 13; i++) {
      const angle = (i + band * 0.5 + luck.between(-0.27, 0.27)) * Math.PI * 2 / 13;
      const distance = luck.between(108, 272), l = luck.between(11, 24);
      puff(places, Math.cos(angle) * distance, luck.between(40, 70) + 25 * band,
        Math.sin(angle) * distance, l, luck.between(5.6, 10.5), l * 0.68, luck.between(-1, 1));
    }
    if (band === 0) {
      // Lower banks soften the open horizon while the islands anchor the roadside.
      puff(places, 149, 23, -203, 27, 9, 17, -0.2);
      puff(places, -288, 27, 107, 29, 10, 17, 0.5);
      puff(places, -105, 20, 209, 28, 8, 16, 0.7);
    }
    layers.push(replay(group, geo, material, places));
    yield;
  }
  return (time) => {
    const phase = (time % 180) * Math.PI / 90;
    layers[0].position.x = Math.sin(phase) * 15;
    layers[0].position.z = Math.cos(phase) * 8;
    layers[1].position.x = Math.sin(phase + 1.5) * 25;
    layers[1].position.z = Math.cos(phase + 1.5) * 13;
    layers[0].updateMatrix();
    layers[1].updateMatrix();
  };
}
