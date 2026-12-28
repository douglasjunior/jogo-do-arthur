// The models made in Blender, by the scripts in art/.
import * as pc from 'playcanvas';
import { app } from './screen.js';
import { painted, show, textureOf, toy } from './materials.js';

const address = (file) => `models/${file}`;

// Gives the shapes of a file by name, each with its material and its place.
export function loadModel(file) {
  return new Promise((done, fail) => {
    const asset = new pc.Asset(file, 'container', { url: address(file), filename: file });
    asset.once('load', () => {
      const parts = {};
      for (const { entity, meshInstances: [mi] } of asset.resource.instantiateRenderEntity().findComponents('render')) parts[entity.name] = { mesh: mi.mesh, material: mi.material, place: entity.getLocalPosition().clone() };
      done(parts);
    });
    asset.once('error', (e) => fail(new Error(`${file}: ${e}`)));
    app.assets.add(asset);
    app.assets.load(asset);
  });
}
// WebGPU takes no <img>, so the picture is decoded into a bitmap.
export const loadPicture = async (file) => createImageBitmap(await (await fetch(address(file))).blob(), { premultiplyAlpha: 'none' });
export const loadTexture = async (file) => textureOf(await loadPicture(file));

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
