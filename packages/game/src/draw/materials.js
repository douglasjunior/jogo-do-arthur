// What things are made of. Models from Blender bring their own materials, and everything else takes one from here.
import * as pc from 'playcanvas';
import { app, device } from './screen.js';

export const colorOf = (hex) => new pc.Color((hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

const made = new Map();
const once = (key, build) => made.get(key) ?? made.set(key, build()).get(key);
function material(options) {
  const m = new pc.StandardMaterial();
  Object.assign(m, options);
  m.update();
  return m;
}
// Glossy plastic of one color, lit by the sun and the sky.
export const toy = (hex, gloss = 0.75) => once(`toy ${hex} ${gloss}`, () => material({ diffuse: colorOf(hex), gloss }));
export const gold = (hex) => once(`gold ${hex}`, () => material({ diffuse: colorOf(hex), useMetalness: true, metalness: 0.6, gloss: 0.78 }));
// See-through, with the reflections on top. The color and the opacity of each face come from Blender.
export const crystal = () => once('crystal', () => material({
  diffuse: colorOf(0x8c9eb3), specular: new pc.Color(0.6, 0.6, 0.6), gloss: 0.97, emissiveVertexColor: true, emissive: pc.Color.WHITE, emissiveIntensity: 0.75,
  opacityVertexColor: true, opacityVertexColorChannel: 'a', opacityFadesSpecular: false, blendType: pc.BLEND_NORMAL,
}));
export const cloth = (hex) => once(`cloth ${hex}`, () => material({ diffuse: colorOf(hex), gloss: 0.3, cull: pc.CULLFACE_NONE, twoSidedLighting: true }));
// These three take the color that Blender left on every point: of plastic, of metal and of light.
export const painted = () => once('painted', () => material({ diffuseVertexColor: true, gloss: 0.75 }));
export const paintedMetal = () => once('painted metal', () => material({ diffuseVertexColor: true, useMetalness: true, metalness: 0.6, gloss: 0.78 }));
export const paintedLight = () => once('painted light', () => flat({ emissiveVertexColor: true }));

// Without shine: a picture that already holds it, lit by the sun and the sky.
export const matte = (picture, tint, options) => material({ diffuseMap: picture, diffuse: tint, specular: pc.Color.BLACK, gloss: 0, ...options });

// Without light: a picture, a light source or something that already has its light.
export const flat = (options = {}) => material({ useLighting: false, useSkybox: false, diffuse: pc.Color.BLACK, emissive: pc.Color.WHITE, ...options });

// Blender halves the vertex light to fit bright spots. A linear light map scales it before fog.
export function groundMaterial(picture, shade, tiling = pc.Vec2.ONE) {
  const common = { cull: pc.CULLFACE_NONE };
  if (!shade) return flat({ ...common, emissiveMap: picture, emissiveMapTiling: tiling, emissiveVertexColor: true, emissiveIntensity: 2 });
  return material({
    ...common, useLighting: false, useSkybox: false, diffuse: new pc.Color(2, 2, 2).gamma(),
    diffuseMap: picture, diffuseMapTiling: tiling, diffuseVertexColor: true,
    lightMap: shade, lightMapUv: 1, lightMapChannel: 'rrr',
    // PlayCanvas assumes an ordinary color picture when the device reads compressed bytes without converting them.
    onUpdateShader(options) { options.lightMapEncoding = 'linear'; return options; },
  });
}

export const glow = (hex, opacity) => once(`glow ${hex} ${opacity}`, () => flat({ emissive: colorOf(hex), opacity, blendType: pc.BLEND_ADDITIVEALPHA, depthWrite: false, cull: pc.CULLFACE_NONE, useFog: false }));

export function textureOf(source, { repeats = false } = {}) {
  const wrap = repeats ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE;
  const t = new pc.Texture(device, { width: source.width, height: source.height, format: pc.PIXELFORMAT_SRGBA8, mipmaps: true, flipY: false, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, anisotropy: 4, addressU: wrap, addressV: wrap });
  t.setSource(source);
  return t;
}

// An entity that shows one shape. `layers` limits it to some of the views.
export function show(mesh, look, { parent = app.root, solid = true, layers, order, always } = {}) {
  const e = new pc.Entity(), mi = new pc.MeshInstance(mesh, look);
  if (order) mi.drawBucket = order;
  if (always) mi.cull = false;
  e.addComponent('render', { meshInstances: [mi], castShadows: solid, receiveShadows: solid, ...(layers ? { layers } : {}) });
  parent.addChild(e);
  return e;
}
// The engine frees a shape when nothing shows it anymore, unless it is kept for the next time.
const keep = (mesh) => { mesh.incRefCount(); return mesh; };
const shapes = new Map();
export function shape(Geometry, options) {
  const key = Geometry.name + JSON.stringify(options);
  if (!shapes.has(key)) shapes.set(key, keep(pc.Mesh.fromGeometry(device, new Geometry(options))));
  return shapes.get(key);
}
export const ball = (radius, bands = 16) => shape(pc.SphereGeometry, { radius, latitudeBands: bands, longitudeBands: Math.round(bands * 1.4) });
export const rod = (radius, height) => shape(pc.CylinderGeometry, { radius, height, heightSegments: 1, capSegments: 12 });
export const cone = (radius, height) => shape(pc.ConeGeometry, { baseRadius: radius, peakRadius: 0, height, heightSegments: 1, capSegments: 20 });
// A picture that stands up, one meter wide and tall, with its middle or its foot at the origin.
export function card(foot = 0.5) {
  const mesh = new pc.Mesh(device);
  mesh.setPositions([-0.5, -foot, 0, 0.5, -foot, 0, 0.5, 1 - foot, 0, -0.5, 1 - foot, 0]);
  mesh.setNormals([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
  mesh.setUvs(0, [0, 1, 1, 1, 1, 0, 0, 0]);
  mesh.setIndices([0, 1, 2, 0, 2, 3]);
  mesh.update();
  return keep(mesh);
}
export const hue = (turn, light) => new pc.Color().fromArray([0, 8, 4].map((n) => {
  const k = (n + turn * 12) % 12; // The usual formula for a fully saturated color.
  return light - Math.min(light, 1 - light) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
}));

// The transparent rim softens a streak without sampling a texture.
export const wind = () => once('wind', () => flat({
  emissive: colorOf(0xe1f6ff), opacityVertexColor: true, opacityVertexColorChannel: 'a',
  blendType: pc.BLEND_NORMAL, cull: pc.CULLFACE_NONE, depthWrite: false, useFog: false,
}));
