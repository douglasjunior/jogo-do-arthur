import * as THREE from 'three';
import { shape, createSeededRandom } from '../workshop.js';
import { surface } from '../../look/look.js';

// Shared parts of the outpost: its colors, its worn materials and the geometry the other files build with.
export const GUNMETAL = 0x565d66, DARK = 0x2a2d33, STEEL = 0x8b9098, BONE = 0xcfc8b6, RUST = 0x8c4a2f, SAND = 0xa89272, OLIVE = 0x666a48,
  CONCRETE = 0x8d877c, RED = 0xb0332a, AMBER = 0xffa62b, ENGINE = 0x6fd0ff, WARM = 0xffd28a, GLASS = 0x1c2a3c;

export const tube = new THREE.CylinderGeometry(1, 1, 1, 10), hex = new THREE.CylinderGeometry(1, 1, 1, 6), cone = new THREE.ConeGeometry(1, 1, 8);
export const block = new THREE.BoxGeometry(1, 1, 1);
// A box whose top is smaller than its base, for sloped armor.
export const slope = (top) => new THREE.CylinderGeometry(top * Math.SQRT1_2, Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);

export const glowing = (options) => new THREE.MeshBasicMaterial({ vertexColors: true, ...options });

// Tileable grime, baked once. Its mipmaps fade it out by themselves where it would be smaller than a pixel.
const GRIME_SIZE = 64;
function grimeTexture() {
  const luck = createSeededRandom(83), grid = (cells) => Array.from({ length: cells * cells }, () => luck());
  const smooth = (values, cells, u, v) => {
    const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y), a = (x - i) ** 2 * (3 - 2 * (x - i)), b = (y - j) ** 2 * (3 - 2 * (y - j));
    const at = (p, q) => values[(q % cells) * cells + (p % cells)];
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
  const broad = grid(8), fine = grid(32), data = new Uint8Array(GRIME_SIZE * GRIME_SIZE * 4);
  for (let y = 0; y < GRIME_SIZE; y++) for (let x = 0; x < GRIME_SIZE; x++) {
    const value = (smooth(broad, 8, x / GRIME_SIZE, y / GRIME_SIZE) * 0.7 + smooth(fine, 32, x / GRIME_SIZE, y / GRIME_SIZE) * 0.3) * 255;
    data.set([value, value, value, 255], (y * GRIME_SIZE + x) * 4);
  }
  const texture = new THREE.DataTexture(data, GRIME_SIZE, GRIME_SIZE);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// A lit material with hull plates, panel seams and grime, computed from the model's own coordinates.
// Plates are `plate` meters wide. Closed shapes need only their front faces.
export function worn(plate = 1.4, options) {
  const material = surface({ vertexColors: true, flatShading: true, ...options });
  const grime = grimeTexture();
  material.onBeforeCompile = (program) => {
    program.uniforms.plate = { value: plate };
    program.uniforms.grime = { value: grime };
    program.vertexShader = `varying vec3 hullPoint;\n${program.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nhullPoint = position;')}`;
    program.fragmentShader = `
      uniform float plate;
      uniform sampler2D grime;
      varying vec3 hullPoint;
      ${program.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 p = hullPoint / plate + vec3(0.37, 0.19, 0.61), width = fwidth(p) + 0.001;
          // The face's own direction, so no seam ever covers a whole face.
          vec3 face = abs(normalize(cross(dFdx(hullPoint), dFdy(hullPoint))));
          vec3 seam = (1.0 - smoothstep(vec3(0.018), vec3(0.018) + width, min(fract(p), 1.0 - fract(p)))) * step(face, vec3(0.7));
          float near = clamp(1.4 - 3.0 * max(width.x, max(width.y, width.z)), 0.0, 1.0);
          float dirt = smoothstep(0.45, 0.8, texture2D(grime, vec2(p.x + p.z * 0.71, p.y + p.z * 0.37) * 0.21).r);
          float shade = 0.9 + 0.2 * fract(dot(floor(p), vec3(0.137, 0.269, 0.419)));
          diffuseColor.rgb *= shade * (1.0 - 0.42 * near * max(seam.x, max(seam.y, seam.z)));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.45, 0.38), dirt * 0.7);
        }`)}`;
  };
  material.customProgramCacheKey = () => 'worn';
  return material;
}

// Store a finished shape in less memory: whole-number colors and normals are as good on screen.
export function pack(geometry) {
  const { color, normal } = geometry.attributes;
  if (color?.array instanceof Float32Array) geometry.setAttribute('color', new THREE.BufferAttribute(Uint16Array.from(color.array, (v) => Math.round(Math.min(1, v) * 65535)), color.itemSize, true));
  if (normal?.array instanceof Float32Array) geometry.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(normal.array, (v) => Math.round(v * 127)), 3, true));
}

// Share the corners of a mesh made of loose quads, six corners each.
export function indexQuads(geometry) {
  const corners = geometry.attributes.position.count, quads = corners / 6, index = new (quads * 4 > 65535 ? Uint32Array : Uint16Array)(corners);
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const size = attribute.itemSize, from = attribute.array, to = new from.constructor(quads * 4 * size);
    for (let q = 0; q < quads; q++) [0, 1, 2, 5].forEach((corner, n) => {
      for (let k = 0; k < size; k++) to[(q * 4 + n) * size + k] = from[(q * 6 + corner) * size + k];
    });
    geometry.setAttribute(name, new THREE.BufferAttribute(to, size, attribute.normalized));
  }
  for (let q = 0; q < quads; q++) index.set([0, 1, 2, 0, 2, 3].map((n) => q * 4 + n), q * 6);
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
}

// Join shapes that already carry positions and colors.
export function join(...geometries) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) g.setAttribute(name, new THREE.Float32BufferAttribute(geometries.flatMap((q) => Array.from(q.attributes[name].array)), 3));
  return g;
}

export function darken(geometry, amount) {
  const paint = geometry.attributes.color;
  for (let i = 0; i < paint.array.length; i++) paint.array[i] *= amount;
  return geometry;
}

// A flat part, such as a wing or a fin, from an outline of [x, z] points. It is centered in its thickness.
export function slab(points, thick, bevel = 0.06) {
  const outline = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)));
  return new THREE.ExtrudeGeometry(outline, { depth: thick, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 })
    .translate(0, 0, -thick / 2).rotateX(Math.PI / 2);
}

// A hull lofted through cross sections [z, half width, bottom, top], with chamfered corners.
export function hull(sections, tint) {
  const ring = ([z, w, low, high]) => {
    const bevel = (high - low) * 0.28;
    return [[-w * 0.6, low], [w * 0.6, low], [w, low + bevel], [w, high - bevel], [w * 0.55, high], [-w * 0.55, high], [-w, high - bevel], [-w, low + bevel]].map(([x, y]) => [x, y, z]);
  };
  const positions = [], rings = sections.map(ring), face = (a, b, c) => positions.push(...a, ...b, ...c);
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < 8; k++) {
    const a = rings[i][k], b = rings[i][(k + 1) % 8], c = rings[i + 1][(k + 1) % 8], d = rings[i + 1][k];
    face(a, b, c); face(a, c, d);
  }
  for (let k = 1; k < 7; k++) {
    face(rings[0][0], rings[0][k + 1], rings[0][k]);
    face(rings.at(-1)[0], rings.at(-1)[k], rings.at(-1)[k + 1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return shape([{ geo: g, tint }]);
}

// Small boxes scattered over a rectangle of a surface, the machinery that breaks up large plates.
export function greebles(luck, howMany, { x, y, z, wide, long }, tints = [GUNMETAL, STEEL, DARK]) {
  return Array.from({ length: howMany }, () => ({
    x: x + (luck() - 0.5) * wide, y, z: z + (luck() - 0.5) * long,
    l: 0.3 + luck() * 1.2, a: 0.15 + luck() * 0.55, p: 0.3 + luck() * 1.8, tint: luck.one(tints),
  }));
}
