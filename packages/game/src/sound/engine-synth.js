// Live engine synthesizer used directly for the opening arrival and offline to record the race loops.
import { createHiss } from './hiss.js';
import { createEngineDrive, MAX_RPM, SLOW } from './engine-drive.js';

const WIND_SPEED = 40, WIND_LEVEL = 0.4, WIND_LIMIT = 1.5;
export function playerWind(speed) {
  const f = Math.min(WIND_LIMIT, speed / WIND_SPEED);
  // Keep the wind under the motor at low speed and let it rise past cruising speed.
  return WIND_LEVEL * f ** 2 * Math.min(1, (f / 0.9) ** 2) * Math.max(1, f);
}

let cachedHarmonics;
// Four cylinders make up an engine cycle. Slight differences keep it from sounding like a keyboard.
function engineHarmonics() {
  if (cachedHarmonics) return cachedHarmonics;
  const SAMPLES = 1024, HARMONICS = 90, wave = new Float32Array(SAMPLES);
  for (const [firingPhase, force] of [[0, 1], [0.252, 0.93], [0.5, 0.97], [0.747, 0.9]])
    for (let i = 0; i < SAMPLES; i++) {
      const x = (i / SAMPLES - firingPhase + 1) % 1;
      wave[i] += force * Math.exp(-x * 15) * Math.sin(2 * Math.PI * x * 5);
    }
  const cos = new Float32Array(HARMONICS), sine = new Float32Array(HARMONICS);
  for (let h = 1; h < HARMONICS; h++)
    for (let i = 0; i < SAMPLES; i++) {
      const a = (2 * Math.PI * h * i) / SAMPLES;
      cos[h] += wave[i] * Math.cos(a);
      sine[h] += wave[i] * Math.sin(a);
    }
  cachedHarmonics = { cos, sine };
  return cachedHarmonics;
}

// Every engine of an audio context shares the wave and the noise, because building them takes a few milliseconds.
const materials = new WeakMap();
function materialsFor(ctx) {
  if (!materials.has(ctx)) {
    const { cos, sine } = engineHarmonics();
    materials.set(ctx, { wave: ctx.createPeriodicWave(cos, sine), noise: createHiss(ctx) });
  }
  return materials.get(ctx);
}

export function createEngineSynth(ctx, destination, { detune = 1.006, noiseOffset = Math.random() } = {}) {
  const gainAmount = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filter = (type, f, Q, db = 0) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = Q; x.gain.value = db; return x; };
  const { wave, noise: hiss } = materialsFor(ctx), volume = gainAmount(0), force = gainAmount(1), opening = filter('lowpass', 900, 0.6);
  volume.connect(destination);

  // Two nearly matched oscillators add body.
  const pistons = [[1, 0.62], [detune, 0.38]].map(([tuning, v]) => {
    const o = ctx.createOscillator();
    o.setPeriodicWave(wave);
    o.connect(gainAmount(v)).connect(force);
    o.start();
    return { o, tuning };
  });
  // The exhaust shapes the sound and resonates at the same frequencies at every RPM.
  const grip = ctx.createWaveShaper(), bend = new Float32Array(513);
  for (let i = 0; i < 513; i++) bend[i] = Math.tanh((i / 256 - 1) * 1.1);
  grip.curve = bend;
  grip.oversample = '2x';
  force.connect(grip).connect(filter('highpass', 45, 0.7)).connect(filter('peaking', 105, 1, 5))
    .connect(filter('peaking', 260, 1.2, 4)).connect(filter('peaking', 700, 1, 2)).connect(opening).connect(volume);

  // Breath pulses with the cylinders, while wind increases with speed.
  const noise = ctx.createBufferSource();
  noise.buffer = hiss;
  noise.loop = true;
  const breath = gainAmount(0), pulse = gainAmount(0), wind = gainAmount(0), windTone = filter('bandpass', 500, 0.5);
  pistons[0].o.connect(pulse).connect(breath.gain);
  noise.connect(filter('bandpass', 1500, 0.7)).connect(breath).connect(volume);
  noise.connect(windTone).connect(wind).connect(volume);
  noise.start(0, noiseOffset); // Each engine breathes at its own point of the noise.

  // Pass t = null to set static values at t = 0 when recording an offline loop.
  function set({ rpm, foot, speed = 0, active = true, rocket = false, giant = false, high = 1, wobble = 1, unitVolume = false }, t = ctx.currentTime) {
    const high01 = Math.min(1, (rpm - SLOW) / (MAX_RPM - SLOW));
    const v = Math.abs(speed);
    const put = t === null
      ? (param, targetValue) => { param.value = targetValue; }
      : (param, targetValue, time = 0.03) => param.setTargetAtTime(targetValue, t, time);
    for (const { o, tuning } of pistons) put(o.frequency, (rpm / 120) * tuning * wobble * (giant ? 0.84 : 1), 0.02);
    put(opening.frequency, 420 + 330 * high01 + foot * (250 + 750 * high01));
    put(pulse.gain, (0.03 + 0.07 * foot) * (0.4 + 0.6 * high01));
    put(breath.gain, 0.006 + 0.016 * foot);
    put(windTone.frequency, rocket ? 330 : 350 + v * 14);
    put(wind.gain, unitVolume ? 0 : rocket ? 1.1 : playerWind(v));
    put(force.gain, rocket ? 0 : 0.5 + 0.5 * foot + 0.25 * high01);
    put(volume.gain, unitVolume ? 1 : active ? high * (rocket ? 0.2 : (0.055 + 0.022 * foot) * (giant ? 1.9 : 1)) : 0, 0.06);
  }

  return { set };
}

// Live synthesized engine driven by kart physics, used for the opening arrival before the loop bank is ready.
export function createLiveEngine(ctx, destination) {
  const synth = createEngineSynth(ctx, destination);
  const drive = createEngineDrive();

  function update(input, t = ctx.currentTime) {
    const state = drive.step(input, t);
    if (!state) return;
    synth.set({ ...input, ...state, speed: state.v }, t);
  }

  return { update, get state() { return drive.state; } };
}
