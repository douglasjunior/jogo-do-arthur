// The new look: every kart, hero and track is a handmade toy under one warm light.
// Its identity is the short table of finishes below. Nothing sets its own shine or texture, so no part of the
// game can look more realistic than another.
import * as THREE from 'three';
import { drawThroughLens } from './lens.js';

// How rough the surface is, how much of a metal, how strong its grain is, and how many times the grain repeats per meter.
const FINISHES = {
  plastic: [0.2, 0, 0, 1],
  vinyl: [0.42, 0, 0, 1], // Heroes.
  rubber: [0.78, 0, 0.5, 1.6],
  metal: [0.24, 0.85, 0, 1],
  gold: [0.2, 0.9, 0, 1],
  cloth: [0.96, 0, 0.9, 1.2],
  felt: [0.96, 0, 0.9, 0.3],
  cotton: [1, 0, 0.4, 0.06],
  stone: [0.92, 0, 0.8, 0.12],
  road: [0.8, 0, 0.55, 0.3],
};

// One tile of soft bumps, shared by every grain. Drawn from repeating waves, so its edges meet.
function grainTexture(size = 256) {
  let seed = 11;
  const luck = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const height = new Float32Array(size * size);
  for (const [cells, strength] of [[16, 0.12], [64, 0.33], [128, 0.55]]) {
    const values = Array.from({ length: cells * cells }, luck), at = (x, y) => values[(y % cells) * cells + (x % cells)];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x / size) * cells, v = (y / size) * cells, i = Math.floor(u), j = Math.floor(v);
      const a = THREE.MathUtils.smoothstep(u - i, 0, 1), b = THREE.MathUtils.smoothstep(v - j, 0, 1);
      height[y * size + x] += strength * THREE.MathUtils.lerp(THREE.MathUtils.lerp(at(i, j), at(i + 1, j), a), THREE.MathUtils.lerp(at(i, j + 1), at(i + 1, j + 1), a), b);
    }
  }
  const data = new Uint8Array(size * size * 4);
  height.forEach((h, i) => data.set([h * 255, h * 255, h * 255, 255], i * 4));
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const grain = { value: grainTexture() };

// The grain lies on the surface along the axis it faces most, so no shape needs texture coordinates.
function addGrain(material, finish) {
  const perPoint = finish === null;
  material.onBeforeCompile = (program) => {
    Object.assign(program.uniforms, { grain, finishUsed: { value: new THREE.Vector4(...(FINISHES[finish] ?? FINISHES.plastic)) } });
    program.vertexShader = `
      ${perPoint ? 'attribute vec4 finish; varying vec4 vFinish;' : ''}
      varying vec3 vSpot, vFacing;
      varying mat3 vTilt;
      ${program.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        ${perPoint ? 'vFinish = finish;' : ''}
        vec4 spot = vec4(position, 1.);
        vFacing = objectNormal;
        #ifdef USE_INSTANCING
          spot = instanceMatrix * spot;
          vFacing = mat3(instanceMatrix) * vFacing;
        #endif
        vSpot = spot.xyz;
        vTilt = mat3(modelViewMatrix);`)}`;
    program.fragmentShader = `
      uniform sampler2D grain;
      ${perPoint ? 'varying vec4 vFinish;' : 'uniform vec4 finishUsed;'}
      varying vec3 vSpot, vFacing;
      varying mat3 vTilt;
      ${program.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec4 made = ${perPoint ? 'vFinish' : 'finishUsed'};
          vec3 axis = abs(vFacing);
          vec2 weave = axis.y > max(axis.x, axis.z) ? vSpot.xz : axis.x > axis.z ? vSpot.zy : vSpot.xy;
          float bump = texture2D(grain, weave * made.w).r - .5;
          vec2 slope = vec2(texture2D(grain, weave * made.w + vec2(.008, 0.)).r, texture2D(grain, weave * made.w + vec2(0., .008)).r) - .5 - bump;
          diffuseColor.rgb *= 1. + bump * made.z * .7;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec3 lean = axis.y > max(axis.x, axis.z) ? vec3(slope.x, 0., slope.y) : axis.x > axis.z ? vec3(0., slope.y, slope.x) : vec3(slope, 0.);
          normal = normalize(normal - normalize(vTilt * lean + vec3(1e-6)) * length(lean) * made.z * 2.2);`)
        // Soft things such as felt and cotton catch the light along their edges.
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float edge = 1. - saturate(dot(normal, normalize(vViewPosition)));
          totalEmissiveRadiance += diffuseColor.rgb * smoothstep(.85, .96, made.x) * edge * edge * .6;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(made.x - bump * made.z * .5, .05, 1.);')
        // Rough toys never turn into mirrors at a low angle.
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90 *= 1. - .85 * smoothstep(.5, .8, made.x);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = made.y;')}`;
  };
  material.customProgramCacheKey = () => (perPoint ? 'toy per point' : 'toy');
  return material;
}

// What shines on the toys: the sky of the track, its ground and a large soft lamp where the sun is.
const environments = new Map();
let generator = null;
function environmentOf(sky) {
  if (environments.has(sky)) return environments.get(sky);
  const [x, y, z] = sky.sunOffset ?? [35, 70, 25];
  const color = (hex) => ({ value: new THREE.Color(hex) });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      high: color(sky.high), horizon: color(sky.backgroundColor), low: color(sky.low), lamp: color(sky.sunColor ?? 0xfff1d0),
      sun: { value: new THREE.Vector3(x, y, z).normalize() },
    },
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform vec3 high, horizon, low, lamp, sun;
      varying vec3 way;
      void main() {
        vec3 d = normalize(way);
        vec3 c = mix(horizon, high, smoothstep(.0, .7, d.y));
        c = mix(low * .3, c, smoothstep(-.12, .04, d.y));
        c += lamp * 7. * smoothstep(.93, .975, dot(d, sun));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  const studio = new THREE.Scene();
  studio.add(dome);
  const map = generator.fromScene(studio, 0.02).texture;
  dome.geometry.dispose(); dome.material.dispose();
  environments.set(sky, map);
  return map;
}

export const toy = {
  screenColor: 'gl_FragColor.rgb = sRGBTransferEOTF(gl_FragColor).rgb;', // The lens works with light, not with screen colors.
  rehearsal: new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }),
  roundness: 2,
  prepare(render) {
    render.shadowMap.enabled = true;
    render.shadowMap.type = THREE.PCFShadowMap;
    generator = new THREE.PMREMGenerator(render);
  },
  surface(finish, { shininess, emissiveIntensity = 1, ...options }) {
    // Glow only stood in for the light that the sky now gives.
    return addGrain(new THREE.MeshStandardMaterial({ ...options, emissiveIntensity: emissiveIntensity * (finish === 'cotton' ? 2 : 0.5) }), finish);
  },
  merged: () => addGrain(new THREE.MeshStandardMaterial({ vertexColors: true }), null),
  finishOf: (finish) => FINISHES[finish],
  light(scene, { skyLight, sun }, sky) {
    const { high, low, light = 2.1, sunIntensity = 2.4, sunColor = 0xfff1d0 } = sky;
    scene.environment = environmentOf(sky);
    scene.environmentIntensity = 0.17 * light;
    skyLight.color.setHex(high); skyLight.groundColor.setHex(low);
    skyLight.intensity = 0.17 * light;
    sun.intensity = 1.7 * sunIntensity; sun.color.setHex(sunColor);
  },
  draw: drawThroughLens,
};
