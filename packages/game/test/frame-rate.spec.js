import { beforeEach, describe, expect, it, rs } from '@rstest/core';

import { createFramePacer } from '../src/draw/frame-rate.js';

describe('the rate in use', () => {
  let store;
  const load = async (renderer = 'webgl') => {
    rs.resetModules();
    const settings = await import('../src/draw/frame-rate.js');
    settings.selectRenderer(renderer);
    return settings;
  };
  beforeEach(() => {
    store = new Map();
    rs.stubGlobal('localStorage', { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) });
  });

  it.each([[4, 60], [10, 60], [10.1, 30], [600, 30]])('follows a test of %d ms per picture with %i FPS', async (ms, rate) => {
    (await load()).recordFrameTest(ms);
    const later = await load();
    expect(later.frameRate).toBe(rate);
    expect(later.shouldTestFrameRate()).toBe(false);
  });

  it('keeps nothing when the picture could not be measured, and tests again on the next visit', async () => {
    (await load()).recordFrameTest(null);
    const later = await load();
    expect(later.frameRate).toBe(60);
    expect(later.shouldTestFrameRate()).toBe(true);
  });

  it('tests again when the last test did not measure the same views, and keeps the choice of the player', async () => {
    (await load()).recordFrameTest(4);
    const { results } = JSON.parse(store.get('frame-rate'));
    results.webgl.mirror = !results.webgl.mirror;
    store.set('frame-rate', JSON.stringify({ results }));
    expect((await load()).shouldTestFrameRate()).toBe(true);
    store.set('frame-rate', JSON.stringify({ choice: 30, results }));
    const chosen = await load();
    expect(chosen.frameRate).toBe(30);
    expect(chosen.shouldTestFrameRate()).toBe(false);
  });

  it('retests old measurements even with the same views, unless the player chose a rate', async () => {
    const settings = await load();
    settings.recordFrameTest(5);
    const { results } = JSON.parse(store.get('frame-rate'));
    delete results.webgl.version;
    store.set('frame-rate', JSON.stringify({ results }));
    expect((await load()).shouldTestFrameRate()).toBe(true);
    store.set('frame-rate', JSON.stringify({ results, choice: 30 }));
    const manual = await load();
    expect(manual.shouldTestFrameRate()).toBe(false);
    expect(manual.frameRate).toBe(30);
  });

  it('keeps measurements separate across renderers and shares the manual choice', async () => {
    (await load('webgpu')).recordFrameTest(5);
    const gl = await load('webgl');
    expect(gl.shouldTestFrameRate()).toBe(true);
    gl.recordFrameTest(20);
    const gpu = await load('webgpu');
    expect(gpu.shouldTestFrameRate()).toBe(false);
    expect(gpu.frameTestMs()).toBe(5);
    expect((await load('webgl')).frameTestMs()).toBe(20);
    gl.toggleFrameRate();
    expect((await load('webgl')).frameRate).toBe(60);
    expect((await load('webgpu')).shouldTestFrameRate()).toBe(false);
  });

  it('retains a manual choice from before measurements identified the renderer', async () => {
    store.set('frame-rate', JSON.stringify({ choice: 30, result: { ms: 4, rate: 60 } }));
    const settings = await load('webgpu');
    expect(settings.frameRate).toBe(30);
    expect(settings.shouldTestFrameRate()).toBe(false);
  });

  it('obeys the choice of the player over the test', async () => {
    const settings = await load();
    settings.recordFrameTest(4);
    settings.toggleFrameRate();
    expect((await load()).frameRate).toBe(30);
  });
});

describe('30 FPS pacing', () => {
  it.each([60, 90, 120, 144])('draws 30 evenly distributed pictures per second at %i Hz', (hz) => {
    const due = createFramePacer(), pictures = [];
    for (let refresh = 1; refresh <= hz * 10; refresh++) {
      if (due(1 / hz)) pictures.push(refresh);
    }
    expect(pictures).toHaveLength(300);
    const intervals = pictures.map((refresh, i) => refresh - (pictures[i - 1] ?? 0));
    expect(Math.min(...intervals)).toBe(Math.floor(hz / 30));
    expect(Math.max(...intervals)).toBe(Math.ceil(hz / 30));
  });
});
