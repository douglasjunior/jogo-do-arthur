import * as THREE from 'three';
import { paintwork } from '../workshop.js';
import { surface } from '../../look/look.js';

// Shared pieces of the giant computer: its colors, its one material and the rounded shapes the other files build with.
export const GROUND = -2.4;
export const BLACK = 0x26313c, INK = 0x141c25, IVORY = 0xfff0cf, SILVER = 0xe9f1f5, STEEL = 0x9fb0bd, GOLD = 0xffc83d, COPPER = 0xff9a5c,
  BLUE = 0x1f6dff, AQUA = 0x12c9bd, RED = 0xff3346, LIME = 0xa5e635, PINK = 0xff6fa8, TAN = 0xe0a468, BOARD = 0x17a366, WHITE = 0xffffff;

// How a surface answers to light. LAMP keeps its tint, BLINK switches it on and off and WAVE carries the rainbow across the computer.
export const PLASTIC = 0, METAL = 1, LAMP = 2, BLINK = 3, WAVE = 4;

// Everything printed on the parts lives in one sheet. The first cell stays empty for surfaces without print.
const COLUMNS = 4, ROWS = 8, CELL = [256, 128];
const text = (words, { ink = '#eef6f8', size = 58, paper } = {}) => (ctx, w, h) => {
  if (paper) { ctx.fillStyle = paper; ctx.fillRect(0, 0, w, h); }
  ctx.fillStyle = ink;
  const lines = words.split('\n');
  lines.forEach((line, i) => {
    ctx.font = `900 ${size}px "Arial Rounded MT Bold", Arial, sans-serif`;
    ctx.fillText(line, w / 2, h * (i + 0.5) / lines.length + 2, w - 16);
  });
};
const PRINTS = {
  none: () => {},
  karthur: text('KARTHUR', { size: 62 }),
  karthurDark: text('KARTHUR', { size: 62, ink: '#3c4d5c' }),
  chip: text('KART-6\n★ 2612', { size: 50 }),
  brain: text('TURBO\nX-10', { size: 54 }),
  r30: text('R30', { size: 92, ink: '#26313c' }),
  r47: text('R47', { size: 92, ink: '#26313c' }),
  code103: text('103', { size: 100 }),
  code472: text('472', { size: 100 }),
  crystal: text('24.000', { size: 64, ink: '#3c4d5c' }),
  volts: text('16V\n1000µF', { size: 50, ink: '#1f4fb8', paper: '#f7fbff' }),
  battery: text('+ 3V', { size: 100, ink: '#3c4d5c' }),
  memory: text('KARTHUR DDR', { size: 40, ink: '#26313c', paper: '#ffffff' }),
  bios: text('BIOS', { size: 84, ink: '#26313c', paper: '#ffd23f' }),
  gpu: text('TURBO GPU', { size: 48 }),
  moon: (ctx, w, h) => {
    ctx.fillStyle = '#1f6dff';
    ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w * 0.47, h * 0.47, 0, 0, Math.PI); ctx.fill();
  },
  barcode: (ctx, w, h) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#26313c';
    for (let x = 16, i = 0; x < w - 18; i++) { const wide = [3, 6, 3, 9, 4][(i * 7) % 5]; ctx.fillRect(x, 12, wide, h * 0.55); x += wide + [4, 7, 3][i % 3]; }
    ctx.font = '900 30px Arial, sans-serif'; ctx.fillText('4 8 1516 23', w / 2, h * 0.84);
  },
};
const NAMES = Object.keys(PRINTS);

function printSheet() {
  return paintwork(COLUMNS * CELL[0], ROWS * CELL[1], (ctx) => {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    NAMES.forEach((name, i) => {
      ctx.save();
      ctx.translate((i % COLUMNS) * CELL[0], Math.floor(i / COLUMNS) * CELL[1]);
      ctx.beginPath(); ctx.rect(2, 2, CELL[0] - 4, CELL[1] - 4); ctx.clip();
      PRINTS[name](ctx, ...CELL);
      ctx.restore();
    });
  });
}

export const RAINBOW = `
  vec3 rainbow(float u) {
    vec3 c = clamp(abs(fract(u + vec3(0., .6667, .3333)) * 6. - 3.) - 1., 0., 1.);
    return c * c * (3. - 2. * c);
  }`;

// One lit material for the whole computer. Metal mirrors a painted sky and board, and plastic keeps a soft toy shine.
export function computerMaterial(time, fan) {
  const material = surface({ vertexColors: true });
  const sheet = printSheet();
  material.onBeforeCompile = (program) => {
    Object.assign(program.uniforms, { time, fan: { value: fan }, sheet: { value: sheet } });
    program.vertexShader = `
      attribute float finish;
      attribute vec2 print;
      varying float vFinish;
      varying vec2 vPrint;
      varying vec3 vPlace;
      ${program.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vFinish = finish;
        vPrint = print;
        vec4 place = vec4(position, 1.);
        #ifdef USE_INSTANCING
          place = instanceMatrix * place;
        #endif
        vPlace = (modelMatrix * place).xyz;`)}`;
    program.fragmentShader = `
      uniform float time;
      uniform vec3 fan;
      uniform sampler2D sheet;
      varying float vFinish;
      varying vec2 vPrint;
      varying vec3 vPlace;
      ${RAINBOW}
      vec3 mirrored(vec3 r) {
        vec3 c = mix(vec3(.07, .34, .25), vec3(.16, .30, .34), smoothstep(-.7, -.05, r.y));
        c = mix(c, vec3(1.25, 1.32, 1.3), smoothstep(-.03, .10, r.y));
        c = mix(c, vec3(.42, .72, .84), smoothstep(.16, .62, r.y));
        return mix(c, vec3(1.2), smoothstep(.80, .90, r.y));
      }
      ${program.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec4 ink = texture2D(sheet, vPrint);
          diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb / max(ink.a, .001), ink.a);`)
        .replace('#include <opaque_fragment>', `
          vec3 towards = normalize(vViewPosition);
          vec3 bounce = inverseTransformDirection(reflect(-towards, normal), viewMatrix);
          float rim = pow(1. - max(dot(normal, towards), 0.), 3.);
          float shine = max(dot(bounce, fan), 0.);
          if (vFinish < .5) {
            outgoingLight += vec3(.75, 1., 1.) * (rim * .16 + smoothstep(.90, .97, shine) * .30);
          } else if (vFinish < 1.5) {
            outgoingLight = outgoingLight * .42 + diffuseColor.rgb * mirrored(bounce) * .62 + vec3(smoothstep(.93, .98, shine) * .5);
          } else if (vFinish < 2.5) {
            outgoingLight = diffuseColor.rgb;
          } else if (vFinish < 3.5) {
            outgoingLight = diffuseColor.rgb * (.22 + .95 * smoothstep(-.1, .3, sin(time * 5. + vPlace.x * 1.7 + vPlace.z)));
          } else {
            outgoingLight = rainbow((vPlace.x + vPlace.z * .8 + vPlace.y) * .009 - time * .22) * .95 + .10;
          }
          #include <opaque_fragment>`)}`;
  };
  return material;
}

// A box with softened edges. The bevel keeps its size in meters however the box is stretched.
export function block(w, h, d, bevel = Math.min(w, h, d) * 0.16) {
  const half = [w / 2, h / 2, d / 2], positions = [], normals = [], index = [];
  for (let corner = 0; corner < 8; corner++) for (let axis = 0; axis < 3; axis++) for (let k = 0; k < 3; k++) {
    const sign = corner & (1 << k) ? 1 : -1;
    positions.push(sign * (k === axis ? half[k] : half[k] - bevel));
    normals.push(k === axis ? sign : 0);
  }
  const at = (i) => new THREE.Vector3().fromArray(positions, i * 3);
  const face = (a, b, c, e) => {
    const p = at(a), outward = at(b).sub(p).cross(at(c).sub(p)).dot(at(a).add(at(b)).add(at(c))) > 0;
    index.push(...(outward ? [a, b, c] : [a, c, b]));
    if (e !== undefined) face(a, c, e);
  };
  for (let i = 0; i < 8; i++) {
    face(i * 3, i * 3 + 1, i * 3 + 2);
    for (let k = 0; k < 3; k++) {
      const a = (k + 1) % 3, b = (k + 2) % 3;
      if (i & (1 << k)) continue;
      const end = i | (1 << k);
      face(i * 3 + a, i * 3 + b, end * 3 + b, end * 3 + a);
    }
  }
  for (let k = 0; k < 3; k++) for (const base of [0, 1 << k]) {
    const a = 1 << ((k + 1) % 3), b = 1 << ((k + 2) % 3);
    face(base * 3 + k, (base + a) * 3 + k, (base + a + b) * 3 + k, (base + b) * 3 + k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(index);
  return g;
}

// A round can standing on y = 0, with a softened rim.
export function can(r, h, rim = Math.min(r, h) * 0.16, sides = 18) {
  const profile = [[r, 0], [r, h - rim - 0.01], [r, h - rim], [r - rim * 0.3, h - rim * 0.3], [r - rim, h], [r - rim - 0.01, h], [0, h]];
  return new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides);
}

export const hose = (points, r, steps = 24, sides = 8) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps, r, sides);

const o = new THREE.Object3D(), color = new THREE.Color(), m3 = new THREE.Matrix3(), v = new THREE.Vector3();
const EMPTY = [0.5 / COLUMNS, 1 - 0.5 / ROWS];

// A part of a model. Set x, y, z, rx, ry, rz, tint and finish.
export const part = (geo, tint, x = 0, y = 0, z = 0, more = {}) => ({ geo, tint, x, y, z, ...more });
// Print laid on a surface facing +z. Use ry and rx to turn it.
export const print = (name, w, h, x, y, z, more = {}) => ({ geo: new THREE.PlaneGeometry(w, h), tint: WHITE, name, x, y, z, ...more });

// Join parts into one geometry. The colors darken toward the board, like a painted contact shadow.
export function assemble(parts) {
  const positions = [], normals = [], colors = [], finishes = [], prints = [], index = [];
  for (const p of parts) {
    o.position.set(p.x, p.y, p.z);
    o.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'YXZ');
    o.updateMatrix();
    m3.getNormalMatrix(o.matrix);
    const start = positions.length / 3, { position, normal, uv } = p.geo.attributes, cell = NAMES.indexOf(p.name);
    color.setHex(p.tint);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(o.matrix);
      positions.push(v.x, v.y, v.z);
      const lit = p.finish >= LAMP ? 1 : 0.62 + 0.43 * Math.min(1, Math.sqrt(Math.max(0, v.y) / 9));
      colors.push(color.r * lit, color.g * lit, color.b * lit);
      v.fromBufferAttribute(normal, i).applyMatrix3(m3).normalize();
      normals.push(v.x, v.y, v.z);
      finishes.push(p.finish ?? PLASTIC);
      if (p.name) prints.push((cell % COLUMNS + 0.01 + uv.getX(i) * 0.98) / COLUMNS, 1 - (Math.floor(cell / COLUMNS) + 0.99 - uv.getY(i) * 0.98) / ROWS);
      else prints.push(...EMPTY);
    }
    if (p.geo.index) for (const i of p.geo.index.array) index.push(start + i);
    else for (let i = 0; i < position.count; i++) index.push(start + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('finish', new THREE.Float32BufferAttribute(finishes, 1));
  g.setAttribute('print', new THREE.Float32BufferAttribute(prints, 2));
  g.setIndex(index);
  return g;
}

// A fan facing +z: the square frame, its glowing ring and the blades, which come apart so they can spin.
export function fanParts(r, frameTint = BLACK) {
  const deep = r * 0.42, frame = [], arm = r * 1.06, at = (x, y, z, more) => ({ x, y, z, ...more });
  const bar = block(arm * 2 + r * 0.16, r * 0.17, deep, r * 0.05), side = block(r * 0.17, arm * 2, deep, r * 0.05);
  for (const l of [-1, 1]) {
    frame.push({ geo: bar, tint: frameTint, ...at(0, l * arm, 0) }, { geo: side, tint: frameTint, ...at(l * arm, 0, 0) });
    for (const k of [-1, 1]) {
      frame.push({ geo: block(r * 0.5, r * 0.5, deep * 0.94, r * 0.06), tint: frameTint, ...at(l * arm * 0.84, k * arm * 0.84, 0) });
      frame.push({ geo: can(r * 0.1, r * 0.08, r * 0.02, 10), tint: SILVER, finish: METAL, ...at(l * arm * 0.9, k * arm * 0.9, deep * 0.44, { rx: Math.PI / 2 }) });
    }
    frame.push({ geo: new THREE.TorusGeometry(r * 0.985, r * 0.075, 8, 44), tint: WHITE, finish: WAVE, ...at(0, 0, l * deep * 0.42) });
  }
  frame.push({ geo: new THREE.CylinderGeometry(r, r, deep * 0.8, 36, 1, true).rotateX(Math.PI / 2).scale(-1, 1, 1), tint: INK, ...at(0, 0, 0) });
  frame.push({ geo: new THREE.CircleGeometry(r, 36), tint: 0x1b4a5c, ...at(0, 0, -deep * 0.36) });
  const blades = [], outline = new THREE.Shape();
  outline.moveTo(r * 0.2, -r * 0.1);
  outline.bezierCurveTo(r * 0.45, -r * 0.36, r * 0.72, -r * 0.42, r * 0.88, -r * 0.24);
  outline.quadraticCurveTo(r * 0.94, 0, r * 0.84, r * 0.17);
  outline.quadraticCurveTo(r * 0.5, r * 0.02, r * 0.2, r * 0.13);
  const blade = new THREE.ExtrudeGeometry(outline, { depth: r * 0.05, bevelEnabled: true, bevelSize: r * 0.015, bevelThickness: r * 0.015, bevelSegments: 1, curveSegments: 5 });
  for (let i = 0; i < 9; i++) blades.push({ geo: blade.clone().rotateX(0.3), tint: i % 3 ? 0xd7fbff : 0x9deef5, ...at(0, 0, 0, { rz: (i / 9) * Math.PI * 2 }) });
  blades.push({ geo: can(r * 0.27, r * 0.2, r * 0.05, 24), tint: BLACK, ...at(0, 0, -r * 0.02, { rx: Math.PI / 2 }) });
  blades.push({ geo: can(r * 0.15, r * 0.03, r * 0.01, 20), tint: WHITE, finish: WAVE, ...at(0, 0, r * 0.18, { rx: Math.PI / 2 }) });
  return { frame, blades };
}

// Move and turn a finished list of parts together.
export function moved(parts, x, y, z, ry = 0, rx = 0) {
  const g = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z);
  return parts.map((p) => {
    o.position.set(p.x, p.y, p.z);
    o.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'YXZ');
    o.updateMatrix();
    return { ...p, geo: p.geo.clone().applyMatrix4(o.matrix.premultiply(g)), x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  });
}
