import { HAS_MIRROR } from '../race/mirror.js';

const STORAGE_KEY = 'frame-rate';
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
// The mirror is part of what a picture costs, so a test made without it says nothing about a race with it, and the other way around.
let result = validRate(saved?.result?.rate) && Number.isFinite(saved.result.ms) && saved.result.mirror === HAS_MIRROR ? saved.result : null;
export let frameRate = choice ?? result?.rate ?? 60;
export const frameTestMs = () => result?.ms ?? null;
export const shouldTestFrameRate = () => profileFrames || (choice === null && result === null);

function saveSettings() {
  frameRate = choice ?? result?.rate ?? 60;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ choice, result }));
  } catch {
    // The choice still applies to this page.
  }
}

// Without a measurement, as in a tab opened in the background, nothing is kept and the next visit tries again.
export function recordFrameTest(ms) {
  if (ms === null) return;
  result = { ms, rate: ms <= FAST_FRAME_MS ? 60 : 30, mirror: HAS_MIRROR };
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
