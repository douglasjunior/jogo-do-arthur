// The models made in Blender, by the scripts in art/.
import * as pc from 'playcanvas';
import { app } from './screen.js';
import { painted, show, textureOf, toy } from './materials.js';

// The bundler puts a hash of the content in each address, so a device never keeps an old model.
const files = import.meta.webpackContext('../models', { regExp: /\.(glb|ktx2|webp)$/ });
const address = (file) => files(`./${file}`);
const RETRY = 2000; // Milliseconds until a download that failed starts again.

// What reads the compact formats: the shapes (Draco) and the pictures (Basis), which stay compressed in the memory of the device.
const url = (address) => address.href;
pc.dracoInitialize({
  jsUrl: url(new URL('three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js', import.meta.url)),
  wasmUrl: url(new URL('three/examples/jsm/libs/draco/gltf/draco_decoder.wasm', import.meta.url)),
  numWorkers: 2,
});
pc.basisInitialize({
  glueUrl: url(new URL('three/examples/jsm/libs/basis/basis_transcoder.js', import.meta.url)),
  wasmUrl: url(new URL('three/examples/jsm/libs/basis/basis_transcoder.wasm', import.meta.url)),
  numWorkers: 2,
  rgbPriority: ['astc', 'etc2', 'etc1', 'dxt'], // ASTC keeps the relief cleanest.
});

// A connection that drops for a moment must not stop the game.
async function insist(file, get) {
  for (;;) {
    try { return await get(); } catch (e) { console.warn(`${file}: ${e}`); }
    await new Promise((done) => { setTimeout(done, RETRY); });
  }
}
// Gives what the file holds. A list in `kept` gets the function that frees its memory.
const load = (file, kind, kept, data) => insist(file, () => new Promise((done, fail) => {
  const asset = new pc.Asset(file, kind, { url: address(file), filename: file }, data);
  asset.once('load', () => { kept?.push(() => { app.assets.remove(asset); asset.unload(); }); done(asset.resource); });
  asset.once('error', (e) => { app.assets.remove(asset); fail(e); });
  app.assets.add(asset);
  app.assets.load(asset);
}));

// Gives the shapes of a file by name, each with its material and its place.
export async function loadModel(file, kept) {
  const parts = {}, whole = (await load(file, 'container', kept)).instantiateRenderEntity();
  kept?.push(() => whole.destroy());
  for (const { entity, meshInstances: [mi] } of whole.findComponents('render')) parts[entity.name] = { mesh: mi.mesh, material: mi.material, place: entity.getLocalPosition().clone() };
  return parts;
}
export const loadTexture = (file, kept, edge = 'clamp') => load(file, 'texture', kept, { srgb: true, addressu: edge, addressv: edge, anisotropy: 4 });
// Where things stand.
export const loadPlaces = (name) => insist(name, () => import(`../models/${name}.json`)).then((m) => m.default);
// A picture to draw on a canvas.
export const loadPicture = (file) => insist(file, async () => createImageBitmap(await (await fetch(address(file))).blob(), { premultiplyAlpha: 'none' }));

let items = {};
export async function loadItems() {
  items = await loadModel('items.glb');
}
// An item of the powers. The parts that show its owner take `ink` and `accent`, a color or a material.
export function createItem(name, { ink, accent, parent = app.root } = {}) {
  const e = new pc.Entity(name), look = (what) => (typeof what === 'number' ? toy(what) : what);
  parent.addChild(e);
  show(items[name].mesh, painted(), { parent: e });
  if (ink !== undefined) show(items[`${name}-ink`].mesh, look(ink), { parent: e });
  if (accent !== undefined) show(items[`${name}-accent`].mesh, look(accent), { parent: e });
  return e;
}
