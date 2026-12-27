// The game synthesizes all sound and music without audio files.
import { createMusic } from './music.js';
import { createEngine } from './engine.js';
import { createSaber } from './saber.js';
import { createTurbo } from './turbo.js';
import { createNearbySounds } from './nearby.js';
import { distanceToPlayers, loudness } from './distance.js';

let ctx, exit, output, saber, turbo, nearby, rivalEngine, music, musicBus;
const engines = []; // One per player.
export let on = true;

function buildSound() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  ctx = new Ctx();
  exit = ctx.createGain();
  exit.gain.value = on ? 0.5 : 0;
  exit.connect(ctx.destination);
  output = exit;
  musicBus = ctx.createGain();
  musicBus.connect(exit);
  music = createMusic(ctx, musicBus);
  saber = createSaber(ctx, () => output);
  turbo = createTurbo(ctx, () => output);
  nearby = createNearbySounds(ctx, exit);
  rivalEngine = null;
  engines.length = 0;
  dragOffset = { at: performance.now(), until: 0 };
}

// Minimizing the browser or taking a call freezes sound, and sometimes it fails to resume.
// Recreate the audio context when it cannot recover.
const LOCKED = 1500, TRY_AGAIN = 700; // Milliseconds.
let dragOffset = { at: 0, until: 0 }, silentSince = 0, lastAttempt = 0;
function rebuildAudio() {
  ctx.close().catch(() => {});
  buildSound();
  resumeAudio();
}
function resumeAudio() {
  lastAttempt = performance.now();
  if (ctx.state !== 'running') ctx.resume().catch(() => {}); // The browser may reject this without a touch.
}
// Runs on touches and keypresses when the browser allows audio to start.
export function startSound() {
  if (!ctx) buildSound();
  if (!ctx) return;
  if (ctx.state === 'running') { silentSince = 0; return; }
  const wallTime = performance.now();
  if (silentSince && wallTime - silentSince > TRY_AGAIN) { silentSince = 0; rebuildAudio(); return; }
  silentSince ||= wallTime;
  resumeAudio();
}
// Runs each frame while the page is visible and revives stopped audio automatically.
export function updateAudio() {
  if (!ctx) return;
  const wallTime = performance.now();
  if (ctx.state !== 'running') {
    dragOffset = { at: wallTime, until: ctx.currentTime };
    if (wallTime - lastAttempt > TRY_AGAIN) resumeAudio();
  } else if (ctx.currentTime !== dragOffset.until) {
    dragOffset = { at: wallTime, until: ctx.currentTime };
    silentSince = 0;
  } else if (wallTime - dragOffset.at > LOCKED) rebuildAudio(); // Audio reports that it is running, but its clock has stopped.
}
// Pause audio while the page is hidden and resume where it stopped.
export function setAudioHidden(hidden) {
  if (!ctx) return;
  dragOffset.at = performance.now();
  if (hidden) ctx.suspend().catch(() => {});
  else resumeAudio();
}
export function toggleSound() {
  on = !on;
  if (ctx) exit.gain.value = on ? 0.5 : 0;
  return on;
}
function note(f, dur, { kind = 'square', vol = 0.12, until = f, at = 0 } = {}) {
  if (!ctx) return;
  const t = Math.max(ctx.currentTime, at || 0), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = kind;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(until, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(output);
  o.start(t); o.stop(t + dur + 0.02);
}
export const sounds = {
  turbo: () => turbo?.(),
  box: () => note(410, 0.2, { until: 1240, kind: 'triangle', vol: 0.24 }),
  launchMissile: () => note(220, 0.34, { until: 720, kind: 'sawtooth', vol: 0.12 }),
  rocket: () => {
    note(70, 1.5, { until: 620, kind: 'sawtooth', vol: 0.16 });
    note(105, 1.5, { until: 930, kind: 'triangle', vol: 0.22 });
    [523, 659, 784].forEach((f, i) => note(f, 0.16, { at: ctx?.currentTime + i * 0.08, kind: 'triangle', vol: 0.26 }));
  },
  collision: (force) => {
    note(190, 0.16, { until: 55, kind: 'triangle', vol: 0.3 + 0.25 * force });
    note(620, 0.07, { until: 210, kind: 'square', vol: 0.07 + 0.06 * force });
  },
  losePower: () => [660, 494, 330].forEach((f, i) => note(f, 0.16, { until: f * 0.8, at: ctx?.currentTime + 0.12 + i * 0.11, kind: 'triangle', vol: 0.26 })),
  boomerang: () => [0, 0.09, 0.18].forEach((at) => note(420, 0.1, { until: 760, at: ctx?.currentTime + at, kind: 'triangle', vol: 0.2 })),
  bounce: () => note(980, 0.09, { until: 520, kind: 'triangle', vol: 0.22 }),
  throwItem: () => note(260, 0.32, { until: 880, kind: 'sine', vol: 0.22 }),
  shield: () => saber?.enable(),
  shieldBroke: () => saber?.bump(),
  explosion: () => note(135, 0.32, { until: 32, kind: 'sawtooth', vol: 0.19 }),
  web: () => note(350, 0.32, { until: 90, kind: 'sine', vol: 0.36 }),
  unsquash: () => note(150, 0.27, { until: 690, kind: 'triangle', vol: 0.28 }),
  trap: () => {
    note(250, 0.19, { until: 670, kind: 'triangle', vol: 0.28 });
    note(540, 0.32, { until: 155, kind: 'sine', vol: 0.26, at: ctx?.currentTime + 0.12 });
  },
  missileWarning: () => note(920, 0.08, { kind: 'sine', vol: 0.24 }),
  count: () => note(392, 0.25, { vol: 0.2 }),
  go: () => note(784, 0.6, { vol: 0.2 }),
  lap: () => [523, 659, 880].forEach((f, i) => note(f, 0.2, { at: ctx?.currentTime + i * 0.1 })),
  // Duck the music for the last-lap cue, then bring it back at a faster tempo.
  lastLap: () => {
    if (!ctx) return;
    const t = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setTargetAtTime(0.08, t, 0.05);
    musicBus.gain.setTargetAtTime(1, t + 1.5, 0.12);
    [[392, 0], [392, 0.14], [392, 0.28], [523, 0.42], [494, 0.7], [523, 0.84], [659, 0.98]].forEach(([f, at], i) => {
      const dur = i === 6 ? 0.75 : i === 3 ? 0.3 : 0.16;
      note(f, dur, { at: t + at, kind: 'triangle', vol: 0.4 });
      note(f / 2, dur, { at: t + at, vol: 0.07 });
    });
  },
  sadFinish: () => [440, 392, 349, 294].forEach((f, i) => note(f, 0.45, { at: ctx?.currentTime + i * 0.22, kind: 'triangle', vol: 0.3 })),
  trophy: () => [[392, 0, 0.16], [523, 0.16, 0.16], [659, 0.32, 0.16], [784, 0.48, 0.45], [659, 0.96, 0.18], [784, 1.16, 1.3]].forEach(([f, at, dur]) => {
    for (const [times, vol] of [[1, 0.36], [0.5, 0.2], [0.75, 0.14]]) note(f * times, dur, { at: ctx?.currentTime + at, kind: 'triangle', vol });
  }),
  finished: () => [440, 554, 659, 554, 740, 880].forEach((f, i) => note(f, 0.35, { at: ctx?.currentTime + i * 0.15, vol: 0.2 })),
};
// Plays a sound from a place on the track, quieter the farther it is from the players.
const EARSHOT = 60; // Meters.
export function playFrom(players, place, name) {
  const level = loudness(distanceToPlayers(players, place), EARSHOT);
  if (!ctx || level < 0.02) return;
  output = ctx.createGain();
  output.gain.value = level;
  output.connect(exit);
  sounds[name]();
  output = exit;
}
export function updateEngineSounds(karts) {
  if (!ctx || ctx.state !== 'running') return;
  karts.forEach((k, i) => { engines[i] ??= createEngine(ctx, exit); });
  engines.forEach((m, i) => m.update(karts[i] ?? { speed: 0, throttle: false, active: false }));
}
// Distances to the closest missile, boomerang, shield, and comet, and the closest rival whose engine a power makes louder.
const RIVAL_RANGE = 55, RIVAL_VOLUME = 1.2;
export function updateNearbySounds(distances, rival) {
  if (ctx?.state !== 'running') return;
  nearby(distances);
  const high = rival ? loudness(rival.distance, RIVAL_RANGE) * RIVAL_VOLUME : 0;
  if (high) rivalEngine ??= createEngine(ctx, exit);
  rivalEngine?.update({ speed: 0, throttle: true, ...rival, active: high > 0, high });
}
// Stop the music if there is no theme.
export function playMusic(theme, tempo = 1) {
  if (!ctx || ctx.state !== 'running') return;
  if (theme) music.play(ctx.currentTime + 0.15, tempo, theme);
  else music.stopPlaying();
}
