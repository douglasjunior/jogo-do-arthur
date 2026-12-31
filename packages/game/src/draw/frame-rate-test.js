import { chosenHero } from '../ui/chosen.js';
import { aim, device, drawNow, showViews } from './screen.js';
import { newCamera, newMirror, resizeViewports, updateCamera } from '../race/camera.js';
import { placeKart } from '../race/animation.js';
import { newKart } from '../race/race.js';
import { MAX_KARTS } from '../race/grid.js';
import { lookAtWorld, shadowAround } from '../world/scenery.js';

const BUDGET_MS = 2500;
const PICTURES = 4, WARMUP = 2, SAMPLES = 7, MIN_SAMPLES = 3;

// A fence waits for the entire batch, even when the current framebuffer is multisampled.
async function waitForWebGL(gl, remaining) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) throw new Error('WebGL could not create a fence');
  try {
    gl.flush();
    while (remaining() > 0) {
      const status = gl.clientWaitSync(fence, 0, 0);
      if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) return true;
      if (status !== gl.TIMEOUT_EXPIRED) throw new Error('WebGL fence wait failed');
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    return false;
  } finally {
    gl.deleteSync(fence);
  }
}

// The milliseconds that a picture takes, or null when they could not be measured.
export async function testFrameRate(progress) {
  if (document.hidden) return null;
  const begin = performance.now(), end = begin + BUDGET_MS, remaining = () => end - performance.now();
  let timeout, repaint;
  const expired = new Promise((resolve) => { timeout = setTimeout(() => resolve(false), BUDGET_MS); });
  const samples = [], karts = [];
  let pictures = 0, seen = true;
  const onHide = () => { seen &&= !document.hidden; };
  document.addEventListener('visibilitychange', onHide);
  try {
    resizeViewports();
    const hero = chosenHero(0);
    for (let id = 0; id < MAX_KARTS && remaining() > 0; id++) karts.push(newKart(hero, id, { driver: 'bot' }));
    const viewer = karts.at(-1);
    const camera = viewer.camera = newCamera();
    camera.aspect = innerWidth / innerHeight;
    const mirror = viewer.mirror = newMirror(), cameras = mirror ? [camera, mirror] : [camera];
    showViews(cameras.length);
    for (let batch = 0; batch < WARMUP + SAMPLES && remaining() > 0; batch++) {
      // Paint the progress bar between batches, outside the measurement.
      progress((batch + 1) / (WARMUP + SAMPLES + 1));
      if (!await Promise.race([expired, new Promise((resolve) => { repaint = requestAnimationFrame(() => resolve(true)); })])) break;
      const start = performance.now();
      for (let i = 0; i < PICTURES && remaining() > 0; i++) {
        for (const kart of karts) placeKart(kart, 0);
        updateCamera(viewer, 1 / 60);
        cameras.forEach((view, j) => aim(j, view));
        lookAtWorld(cameras);
        shadowAround(mirror ? viewer.m.position : null);
        drawNow();
        pictures++;
      }
      if (remaining() <= 0) break;
      const drawn = device.isWebGPU
        ? await Promise.race([expired, device.wgpu.queue.onSubmittedWorkDone().then(() => true)])
        : await waitForWebGL(device.gl, remaining);
      if (!drawn || remaining() <= 0) break;
      if (batch >= WARMUP) samples.push((performance.now() - start) / PICTURES);
    }
  } catch (error) {
    console.warn('Could not measure race drawing time.', error);
    return null;
  } finally {
    clearTimeout(timeout);
    document.removeEventListener('visibilitychange', onHide);
    cancelAnimationFrame(repaint);
    for (const kart of karts) kart.m.remove();
    shadowAround(null);
    showViews(1);
    progress(1);
  }
  if (!seen) return null;
  // A device too slow for enough samples in the time of the test still says how slow it is.
  if (samples.length < MIN_SAMPLES) return (performance.now() - begin) / Math.max(1, pictures);
  samples.sort((a, b) => a - b);
  return (samples[Math.floor((samples.length - 1) / 2)] + samples[Math.floor(samples.length / 2)]) / 2;
}
