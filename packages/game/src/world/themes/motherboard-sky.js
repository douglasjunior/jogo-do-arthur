import * as THREE from 'three';
import { CUBE } from '../workshop.js';
import { RAINBOW } from './motherboard-kit.js';

const HAZE = 0x7fe3dc;
const yaw = THREE.MathUtils.degToRad(-151), elevation = THREE.MathUtils.degToRad(13.4);
export const FAN = new THREE.Vector3(Math.sin(yaw) * Math.cos(elevation), Math.sin(elevation), Math.cos(yaw) * Math.cos(elevation));
export const sky = {
  backgroundColor: HAZE, fogColor: HAZE, fogNear: 170, fogFar: 640,
  high: 0xffffff, low: 0xd9f5e6, light: 2.0, sunIntensity: 2.3, sunColor: 0xfff6e2,
  sunOffset: [FAN.x * 55, 52, FAN.z * 55],
};

// Nothing tall may stand between the starting grid and the fan.
export function hidesFan(x, z, top, radius = 0) {
  const dx = x + 58, dz = z - 178, along = dx * FAN.x + dz * FAN.z, across = dx * FAN.z - dz * FAN.x;
  return along > -radius && Math.abs(across) < Math.max(0, along) * 0.23 + radius && top > 4 + Math.max(0, along - radius) * 0.06;
}

// The processor cooler at the center of the board is the first thing seen beside the road, so only low parts stand before it.
export function hidesCooler(x, z, top, radius = 0) {
  const u = Math.min(1, Math.max(0, ((x + 62) * 62 - (z - 160) * 160) / (62 ** 2 + 160 ** 2)));
  return top > 12 && Math.hypot(x + 62 - u * 62, z - 160 + u * 160) < radius + 20 * u;
}

// The inside of the computer case, painted by direction, with an RGB fan shining as the sun.
export function buildSky(group, time) {
  const paint = (hex) => ({ value: new THREE.Color(hex) });
  const dome = new THREE.Mesh(CUBE, new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { time, fan: { value: FAN }, haze: paint(HAZE), middle: paint(0x1fa6c4), high: paint(0x0c5b8f), top: paint(0x083a68) },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
      }`,
    fragmentShader: `
      uniform float time;
      uniform vec3 fan, haze, middle, high, top;
      varying vec3 direction;
      const float TAU = 6.2831853;
      ${RAINBOW}
      float ink(float sdf) { float w = fwidth(sdf) + .0005; return 1. - smoothstep(-w, w, sdf); }
      float roundedBox(vec2 p, vec2 size, float radius) {
        vec2 q = abs(p) - size + radius;
        return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - radius;
      }

      vec3 caseWalls(vec3 d) {
        vec3 color = mix(haze, middle, smoothstep(.0, .22, d.y));
        color = mix(color, high, smoothstep(.16, .48, d.y));
        color = mix(color, top, smoothstep(.45, .95, d.y));
        // Eight tall panels stand around the board, each with a rounded window of ventilation holes.
        float turn = atan(d.x, d.z) / TAU * 8. + .16, panel = fract(turn) - .5, height = d.y / length(d.xz);
        vec2 p = vec2(panel * .785, height);
        float up = smoothstep(.03, .16, d.y) * (1. - smoothstep(.95, 1.5, height));
        color = mix(color, color * .82, ink(.385 - abs(p.x)) * up);
        color += vec3(.30, .55, .55) * ink(abs(abs(p.x) - .372) - .0035) * up * .5;
        float window = roundedBox(p - vec2(0., .62), vec2(.30, .29), .07);
        color = mix(color, color * .86, ink(window) * up);
        vec2 lattice = vec2(1., 1.73205), q = p * 26.;
        vec2 a = mod(q + lattice * .5, lattice) - lattice * .5, b = mod(q, lattice) - lattice * .5;
        float hole = min(length(a), length(b)) - .30;
        color = mix(color, color * .62, ink(hole) * ink(window + .02) * up);
        // One light line runs along the foot of the panels and the rainbow travels through it.
        vec3 wave = rainbow(turn / 8. * 2. - time * .06);
        float line = abs(height - .245);
        color += wave * (.55 * exp(-line * 34.) + .8 * ink(line - .0055));
        return color;
      }

      vec3 drawFan(vec3 color, vec2 p) {
        float r = length(p), angle = atan(p.y, p.x);
        vec3 rgb = rainbow(angle / TAU - time * .10);
        float frame = roundedBox(p, vec2(1.10), .26);
        color = mix(color, vec3(.028, .055, .095), ink(frame));
        color = mix(color, vec3(.085, .15, .22), ink(abs(frame + .045) - .018));
        // Looking through the blades, the light behind them is almost white.
        color = mix(color, mix(vec3(1., .97, .86), rgb, smoothstep(.15, .95, r) * .75), ink(r - .86));
        float swirl = fract(angle / TAU * 9. + r * .85 - time * .9);
        float span = smoothstep(.22, .30, r) * (1. - smoothstep(.80, .84, r));
        float blade = ink((abs(swirl - .5) - .33) * .5 * r) * span;
        color = mix(color, mix(rgb * .55, vec3(.02, .10, .20), .35) + rgb * .5 * swirl, blade * .92);
        color = mix(color, rgb * 1.15 + .12, ink(abs(r - .935) - .075));
        color = mix(color, vec3(1.), ink(abs(r - .935) - .016) * .85);
        vec2 bolt = abs(p) - vec2(.90);
        color = mix(color, vec3(.62, .74, .80), ink(length(bolt) - .085));
        color = mix(color, vec3(.12, .20, .28), ink(max(abs(bolt.y) - .014, abs(bolt.x) - .055)));
        color = mix(color, vec3(.035, .07, .115), ink(r - .27));
        color = mix(color, rgb + .1, ink(abs(r - .235) - .014));
        float star = r - mix(.066, .165, abs(fract((angle - 1.5708) / TAU * 5. + .5) - .5) * 2.);
        return mix(color, vec3(1., .86, .28), ink(star));
      }

      void main() {
        vec3 d = normalize(direction), color = caseWalls(d);
        vec3 right = normalize(cross(fan, vec3(0., 1., 0.))), above = cross(right, fan);
        float facing = dot(d, fan);
        vec2 p = vec2(dot(d, right), dot(d, above)) / (.142 * max(facing, .05));
        if (facing > 0.) {
          float r = length(p), angle = atan(p.y, p.x);
          vec3 rgb = rainbow(angle / TAU - time * .10);
          // Soft rays of colored light fan out from behind the frame.
          float rays = .5 + .5 * sin(angle * 9. + time * .35);
          float glow = exp(-max(r - 1., 0.) * .62) * smoothstep(-.06, .05, d.y);
          color += (rgb * .42 + .20) * glow * (.55 + .45 * rays);
          if (r < 1.8) color = drawFan(color, p);
        }
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  dome.name = 'RGB sky fan';
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  group.add(dome);
}
