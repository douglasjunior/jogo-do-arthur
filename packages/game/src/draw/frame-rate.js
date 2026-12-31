import { HAS_MIRROR } from '../race/mirror.js';

const STORAGE_KEY = 'frame-rate';
// Only invalidate the measurements of the renderer whose test changed.
const TEST_VERSION = { webgl: 2, webgpu: 1 };
const FAST_FRAME_MS = 10;
export const profileFrames = new URLSearchParams(globalThis.location?.search).has('fps');

function readSettings() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

const saved = readSettings();
const validRate = (rate) => rate === 30 || rate === 60;
let choice = validRate(saved?.choice) ? saved.choice : null;
// Legacy measurements did not identify the renderer. Manual choices apply to both.
const results = { webgl: saved?.results?.webgl, webgpu: saved?.results?.webgpu };
let renderer, result;
export let frameRate = choice ?? 60;

export function selectRenderer(name) {
  renderer = name;
  const measured = results[name];
  result = validRate(measured?.rate) && Number.isFinite(measured.ms)
    && measured.mirror === HAS_MIRROR && measured.version === TEST_VERSION[name] ? measured : null;
  frameRate = choice ?? result?.rate ?? 60;
}

export const frameTestMs = () => result?.ms ?? null;
export const shouldTestFrameRate = () => profileFrames || (choice === null && result === null);

function saveSettings() {
  frameRate = choice ?? result?.rate ?? 60;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ choice, results }));
  } catch {
    // The choice still applies to this page.
  }
}

// Without a measurement, as in a tab opened in the background, nothing is kept and the next visit tries again.
export function recordFrameTest(ms) {
  if (ms === null) return;
  result = results[renderer] = { version: TEST_VERSION[renderer], ms, rate: ms <= FAST_FRAME_MS ? 60 : 30, mirror: HAS_MIRROR };
  saveSettings();
}

export function toggleFrameRate() {
  choice = frameRate === 60 ? 30 : 60;
  saveSettings();
}

const FRAME_30 = 1 / 30;
const TIMESTAMP_TOLERANCE = 0.0005;

// Keep the fractional interval so the display can alternate between refresh counts at 144 Hz.
export function createFramePacer() {
  let phase = 0;
  return (elapsed) => {
    phase += elapsed;
    if (phase < FRAME_30 - TIMESTAMP_TOLERANCE) return false;
    phase -= Math.max(1, Math.floor((phase + TIMESTAMP_TOLERANCE) / FRAME_30)) * FRAME_30;
    return true;
  };
}
