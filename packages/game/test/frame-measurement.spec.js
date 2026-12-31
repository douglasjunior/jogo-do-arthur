import { afterEach, beforeEach, expect, it, rs } from '@rstest/core';
import { testFrameRate } from '../src/draw/frame-rate-test.js';
import { device } from '../src/draw/screen.js';

rs.mock('../src/ui/chosen.js', () => ({ chosenHero() {} }));
rs.mock('../src/draw/screen.js', () => ({ device: {}, drawNow() {}, aim() {}, showViews() {} }));
rs.mock('../src/race/camera.js', () => ({ newCamera: () => ({}), newMirror() {}, resizeViewports() {}, updateCamera() {} }));
rs.mock('../src/race/animation.js', () => ({ placeKart() {} }));
rs.mock('../src/race/race.js', () => ({ newKart: () => ({ m: { remove() {} } }) }));
rs.mock('../src/world/scenery.js', () => ({ lookAtWorld() {}, shadowAround() {} }));

let now, gl;
beforeEach(() => {
  now = 0;
  rs.stubGlobal('performance', { now: () => now });
  rs.stubGlobal('document', { addEventListener() {}, removeEventListener() {} });
  rs.stubGlobal('innerWidth', 960);
  rs.stubGlobal('innerHeight', 600);
  rs.stubGlobal('requestAnimationFrame', (fn) => fn());
  rs.stubGlobal('cancelAnimationFrame', () => {});
  rs.spyOn(console, 'warn').mockImplementation(() => {});
  gl = device.gl = {
    ALREADY_SIGNALED: 1, CONDITION_SATISFIED: 2, TIMEOUT_EXPIRED: 3, WAIT_FAILED: 4,
    fenceSync: rs.fn(() => ({})), flush() {}, clientWaitSync: rs.fn(), deleteSync: rs.fn(),
  };
});
afterEach(() => { rs.restoreAllMocks(); rs.unstubAllGlobals(); });

const measure = () => testFrameRate(() => {});

it.each([1, 2])('accepts a completed batch with WebGL status %i', async (status) => {
  gl.clientWaitSync.mockImplementation(() => { now += 20; return status; });
  expect(await measure()).toBe(5);
  expect(gl.deleteSync.mock.calls.length).toBe(gl.fenceSync.mock.calls.length);
});

it('skips a measurement when no fence was created', async () => {
  gl.fenceSync.mockReturnValue(null);
  expect(await measure()).toBeNull();
  expect(gl.deleteSync).not.toHaveBeenCalled();
});

it.each([10, 2500])('discards a failed wait even at the deadline (%i ms)', async (delay) => {
  gl.clientWaitSync.mockImplementation(() => { now += delay; return gl.WAIT_FAILED; });
  expect(await measure()).toBeNull();
  expect(gl.deleteSync).toHaveBeenCalledOnce();
});

it('keeps the slow-device estimate when the GPU is still busy at the deadline', async () => {
  gl.clientWaitSync.mockImplementation(() => { now = 2500; return gl.TIMEOUT_EXPIRED; });
  expect(await measure()).toBe(625);
  expect(gl.deleteSync).toHaveBeenCalledOnce();
});
