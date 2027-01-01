// The models made in Blender, by the scripts in art/.
import * as pc from 'playcanvas';
import { app } from './screen.js';
import { painted, show, toy } from './materials.js';
import { download, insist } from '../insist.js';

// The bundler puts a hash of the content in each address, so a device never keeps an old model.
const files = import.meta.webpackContext('../models', { regExp: /\.(glb|ktx2|webp|json)$/ });
const address = (file) => files(`./${file}`);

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

// The engine keeps one copy of each file. A track that someone leaves and chooses again asks for the same files while the first
// request is still clearing, so a file only leaves the memory with the last one that uses it.
const held = new Map();
function hold(file, kind, data) {
  const asset = new pc.Asset(file, kind, { url: address(file), filename: file }, data);
  const mine = {
    users: 0,
    arrival: new Promise((done, fail) => { asset.once('load', () => done(asset.resource)); asset.once('error', fail); }),
    drop() { if (held.get(file) === mine) held.delete(file); app.assets.remove(asset); asset.unload(); },
  };
  held.set(file, mine);
  app.assets.add(asset);
  app.assets.load(asset);
  return mine;
}
// Heroes stay in memory. Each world owns the assets it downloads.
const load = (file, kind, kept, data) => insist(file, async () => {
  const mine = held.get(file) ?? hold(file, kind, data);
  mine.users++;
  let resource;
  try { resource = await mine.arrival; } catch (e) {
    if (!--mine.users) mine.drop();
    throw e;
  }
  kept?.keep(() => { if (!--mine.users) mine.drop(); });
  return resource;
}, kept?.signal);

// Gives the shapes of a file by name, each with its material and its place.
export async function loadModel(file, kept) {
  const model = await load(file, 'container', kept);
  kept?.signal.throwIfAborted();
  const parts = {}, whole = model.instantiateRenderEntity();
  kept?.keep(() => whole.destroy());
  for (const { entity, meshInstances: [mi] } of whole.findComponents('render')) parts[entity.name] = { mesh: mi.mesh, material: mi.material, place: entity.getLocalPosition().clone() };
  return parts;
}
export const loadTexture = (file, kept, edge = 'clamp', srgb = true) => load(file, 'texture', kept, { srgb, addressu: edge, addressv: edge, anisotropy: 4 });
// Where things stand.
export const loadPlaces = (name, kept) => insist(name, async () =>
  (await download(address(`${name}.json`), kept.signal)).json(), kept.signal);
// A picture to draw on a canvas.
export const loadPicture = (file, kept) => insist(file, async () => {
  const response = await download(address(file), kept.signal);
  const picture = await createImageBitmap(await response.blob(), { premultiplyAlpha: 'none' });
  kept.keep(() => picture.close());
  return picture;
}, kept.signal);

let items = {};
export async function loadItems() {
  items = await loadModel('items.glb');
}
// An item of the powers, or the trophy. The parts that show its owner take `ink` and `accent`, a color or a material.
export function createItem(name, { body = painted(), ink, accent, parent = app.root } = {}) {
  const e = new pc.Entity(name), look = (what) => (typeof what === 'number' ? toy(what) : what);
  parent.addChild(e);
  show(items[name].mesh, body, { parent: e });
  if (ink !== undefined) show(items[`${name}-ink`].mesh, look(ink), { parent: e });
  if (accent !== undefined) show(items[`${name}-accent`].mesh, look(accent), { parent: e });
  return e;
}
