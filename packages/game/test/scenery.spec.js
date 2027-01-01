import { afterEach, expect, it, rs } from '@rstest/core';
import * as pc from 'playcanvas';
import { worldReady } from '../src/world/scenery.js';
import { WORLDS } from '../src/world/worlds.js';
import { flushMicrotasks } from './fakes.js';

rs.mock('playcanvas', () => {
  class Texture {
    static made = [];
    constructor() { Texture.made.push(this); }
    setSource() {}
    destroy = rs.fn();
  }
  return {
    Texture, EnvLighting: { generateLightingSource: () => new Texture() },
    Entity: class { destroy() {} }, StandardMaterial: class { update() {} destroy() {} },
    Mesh: class { setPositions() {} setUvs() {} setIndices() {} update() {} },
  };
});
rs.mock('../src/draw/turns.js', () => ({}));
rs.mock('../src/draw/screen.js', () => ({ app: { root: { addChild() {} } }, skyLayers: () => [] }));
rs.mock('../src/draw/materials.js', () => ({ flat: () => ({ destroy() {} }), groundMaterial: () => ({ destroy() {} }), textureOf: () => ({}) }));
rs.mock('../src/world/track.js', () => ({ trackLayout: () => ({ pos: [] }) }));
rs.mock('../src/world/things.js', () => ({ createThings: () => ({ free() {} }) }));
rs.mock('../src/world/worlds.js', () => ({
  WORLDS: { clouds: { load: rs.fn(), * furnish() {} }, candy: { load: () => new Promise(() => {}) } },
}));

afterEach(() => {
  rs.unstubAllGlobals();
  pc.Texture.made.length = 0;
});

it('releases files that arrive before and after abandoning the track', async () => {
  const early = rs.fn(), late = rs.fn(), pending = Promise.withResolvers();
  let download;
  WORLDS.clouds.load.mockImplementation(async ({ keep, signal }) => {
    download = signal;
    keep(early);
    await pending.promise;
    keep(late);
  });
  worldReady(0);
  worldReady(1);
  expect(download.aborted).toBe(true);
  expect(early).toHaveBeenCalledOnce();
  pending.resolve();
  await flushMicrotasks();
  expect(late).toHaveBeenCalledOnce();
});

it.each([1, 2])('releases %i temporary reflection textures when construction stops', async (count) => {
  const frames = [];
  let now = 0;
  rs.stubGlobal('performance', { now: () => now += 5 });
  rs.stubGlobal('requestAnimationFrame', (frame) => frames.push(frame));
  rs.stubGlobal('document', { createElement: () => ({ getContext: () => ({
    createImageData: () => ({ data: { set() {} } }), putImageData() {}, scale() {}, drawImage() {},
  }) }) });
  WORLDS.clouds.load.mockResolvedValue({ lap: {} });
  worldReady(0);
  await flushMicrotasks();
  while (pc.Texture.made.length < count) {
    frames.shift()();
    await flushMicrotasks();
  }
  worldReady(1);
  while (frames.length) {
    frames.shift()();
    await flushMicrotasks();
  }
  expect(pc.Texture.made).toHaveLength(count);
  for (const texture of pc.Texture.made) expect(texture.destroy).toHaveBeenCalledOnce();
});
