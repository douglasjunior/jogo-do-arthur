// The game synthesizes all sound and music, except the voices of the heroes.
import { createMusic } from './music.js';
import { createEngine, prepareEngineBank } from './engine.js';
import { createSaber } from './saber.js';
import { createTurbo } from './turbo.js';
import { createReleases } from './releases.js';
import { playArrival } from './opening.js';
import { createNearbySounds } from './nearby.js';
import { createRivalEngines } from './rival-engines.js';
import { createGroundSounds } from './ground.js';
import { createVoices } from './voices.js';
import { distanceToPlayers, loudness } from './distance.js';
import { LATENCY_HINT, soundManager } from './manager.js';
import { createHiss } from './hiss.js';
import { follow } from './parts.js';

let ctx, exit, output, saber, turbo, driftNoise, releases, nearby, rivalEngines, ground, music, speak, engineBank, preparingBank, bankWarned = false;
const engines = []; // One per player.
export let on = true;

function ensureEngineBank(sampleRate) {
  if (engineBank || preparingBank) return;
  preparingBank = prepareEngineBank(sampleRate)
    .then((bank) => { engineBank = bank; })
    .catch((err) => {
      preparingBank = null;
      if (!bankWarned) {
        bankWarned = true;
        console.warn('Failed to prepare engine sounds:', err);
      }
    });
}

function buildSound() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  ctx = new Ctx({ latencyHint: LATENCY_HINT });
  soundManager.setContext(ctx);
  soundManager.volume = on ? 0.5 : 0;
  exit = ctx.createGain();
  exit.gain.value = on ? 0.5 : 0;
  exit.connect(ctx.destination);
  output = exit;
  music = createMusic(ctx, exit);
  saber = createSaber(ctx, () => output);
  turbo = createTurbo(ctx, () => output);
  driftNoise = createHiss(ctx);
  releases = createReleases(ctx, () => output);
  speak = createVoices(ctx, () => output);
  nearby = createNearbySounds(ctx, exit);
  rivalEngines = createRivalEngines(soundManager, () => engineBank);
  ground = createGroundSounds(ctx, exit);
  engines.length = 0;
  dragOffset = { at: performance.now(), until: 0 };
  ensureEngineBank(ctx.sampleRate);
}

// Minimizing the browser or taking a call freezes sound, and sometimes it fails to resume.
// Recreate the audio context when it cannot recover.
const LOCKED = 1500, TRY_AGAIN = 700; // Milliseconds.
let dragOffset = { at: 0, until: 0 }, silentSince = 0, lastAttempt = 0;
function rebuildAudio() {
  ctx.close().catch(() => {});
  buildSound();
  return resumeAudio();
}
function resumeAudio() {
  lastAttempt = performance.now();
  if (ctx.state !== 'running') return ctx.resume().catch(() => {});
}
// Runs when the game opens. The browser lets an installed game play right away, which matters to someone holding only a controller.
// Elsewhere the sound waits for `startSound`.
export function openSound() {
  if (!ctx) buildSound();
}
// Runs on touches and keypresses, which every browser accepts as permission to play.
export function startSound() {
  if (!ctx) buildSound();
  if (!ctx) return;
  ensureEngineBank(ctx.sampleRate);
  if (ctx.state === 'running') { silentSince = 0; return; }
  const wallTime = performance.now();
  if (silentSince && wallTime - silentSince > TRY_AGAIN) { silentSince = 0; return rebuildAudio(); }
  silentSince ||= wallTime;
  return resumeAudio();
}
export async function tryStartSound() {
  const resume = startSound();
  if (!resume) return ctx?.state === 'running';
  // A browser can keep resume() pending until the next real interaction.
  let timeout;
  await Promise.race([resume, new Promise((resolve) => { timeout = setTimeout(resolve, 1000); })]);
  clearTimeout(timeout);
  return ctx?.state === 'running';
}
const allowed = () => navigator.userActivation?.hasBeenActive ?? true;
// Runs each frame while the page is visible and revives stopped audio automatically.
export function updateAudio() {
  if (!ctx) return;
  const wallTime = performance.now();
  if (ctx.state !== 'running') {
    dragOffset = { at: wallTime, until: ctx.currentTime };
    // Before the first touch, trying again would only fill the console with warnings.
    if (allowed() && wallTime - lastAttempt > TRY_AGAIN) resumeAudio();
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
  if (ctx) {
    exit.gain.value = on ? 0.5 : 0;
    soundManager.volume = on ? 0.5 : 0;
  }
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
  driftLevel: (f, { rise, duration, volume }) => note(f, duration, { until: f * rise, kind: 'triangle', vol: volume }),
  driftBoost: ({ from, to, attack, duration, volume }) => {
    if (!ctx) return;
    const t = ctx.currentTime;
    const wind = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    wind.buffer = driftNoise;
    filter.type = 'lowpass';
    follow(filter.frequency, [[0, from], [duration, to]], t);
    follow(gain.gain, [[0, 0.001], [attack, volume], [duration, 0.001]], t);
    wind.connect(filter).connect(gain).connect(output);
    wind.start(t); wind.stop(t + duration);
  },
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
  dropWeb: () => releases?.web(),
  dropTrap: () => releases?.trap(),
  giant: () => releases?.giant(),
  comet: () => releases?.comet(),
  deployOrbit: () => releases?.deployOrbit(),
  shield: () => saber?.enable(),
  shieldBroke: () => saber?.bump(),
  explosion: () => note(135, 0.32, { until: 32, kind: 'sawtooth', vol: 0.19 }),
  web: () => note(350, 0.32, { until: 90, kind: 'sine', vol: 0.36 }),
  unsquash: () => note(150, 0.27, { until: 690, kind: 'triangle', vol: 0.28 }),
  trap: () => {
    note(250, 0.19, { until: 670, kind: 'triangle', vol: 0.28 });
    note(540, 0.32, { until: 155, kind: 'sine', vol: 0.26, at: ctx?.currentTime + 0.12 });
  },
  voice: (kart, kind) => speak?.(kart, kind),
  chosen: (hero) => speak?.({ id: hero.id, hero }, 'win', 0), // The hero celebrates being chosen.
  missileWarning: () => note(920, 0.08, { kind: 'sine', vol: 0.24 }),
  // Choosing a hero: the kart slides in, going up to the next one and down to the previous one.
  hero: (side) => {
    const [from, to] = side > 0 ? [523, 784] : [784, 523];
    note(from, 0.09, { until: to, kind: 'triangle', vol: 0.2 });
    note(to * 2, 0.16, { at: ctx?.currentTime + 0.07, kind: 'triangle', vol: 0.13 });
  },
  count: () => note(392, 0.25, { vol: 0.2 }),
  go: () => note(784, 0.6, { vol: 0.2 }),
  lap: () => music?.playJingle('lap'),
  lastLap: () => music?.playJingle('lastLap'),
  finished: () => music?.playJingle('finished'),
  sadFinish: () => music?.playJingle('sadFinish'),
  trophy: () => music?.playJingle('trophy'),
};
// Plays a sound from a place on the track, quieter the farther it is from the players.
const EARSHOT = 60; // Meters.
export function playFrom(players, place, name, ...details) {
  const level = loudness(distanceToPlayers(players, place), EARSHOT);
  if (!ctx || level < 0.02) return;
  output = ctx.createGain();
  output.gain.value = level;
  output.connect(exit);
  sounds[name](...details);
  output = exit;
}
export function updateEngineSounds(karts) {
  if (!ctx || ctx.state !== 'running' || !engineBank) return;
  karts.forEach((k, i) => { engines[i] ??= createEngine(soundManager, engineBank); });
  engines.forEach((m, i) => m.update(karts[i] ?? { speed: 0, throttle: false, active: false }));
}
// Distances to the closest missile, boomerang, shield, and comet, and the engine, ground, and distance of each kart.
export function updateNearbySounds(distances, karts) {
  if (ctx?.state !== 'running') return;
  nearby(distances);
  rivalEngines(karts.filter((k) => !k.local));
  ground(karts);
}
// The logo arriving, from `elapsed` seconds after its start. Returns a function that silences the rest, or null while the browser does not allow sound.
export const playOpening = (at, elapsed) => (ctx?.state === 'running' ? playArrival(ctx, exit, at, elapsed) : null);
// The band when the logo lands. Returns whether it could play.
export function playLanding(elapsed) {
  if (ctx?.state !== 'running') return false;
  music.playJingle('opening', elapsed);
  return true;
}
// Prepares the instruments of the first music, and returns whether all of them are ready.
export const prepareOpening = () => !ctx || music.prepareOpening();
// Stop the music if there is no theme. A `busy` screen puts off drawing the instruments of the other songs.
export function playMusic(theme, tempo = 1, busy = false) {
  if (!ctx || ctx.state !== 'running') return;
  if (!busy) music.prepare(theme);
  if (theme) music.play(tempo, theme);
  else music.stopPlaying();
}
