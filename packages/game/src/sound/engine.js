// Records the engine synthesizer once into seamless loops at startup, then plays them through PlayCanvas SoundInstances.
// Four RPM zones keep pitch shifts under an octave; the player blends coast and load layers, while rivals use one load layer.
import * as pc from 'playcanvas';
import { createHiss } from './hiss.js';
import { createEngineDrive } from './engine-drive.js';
import { createEngineSynth } from './engine-synth.js';

// Anchor RPMs and whole-cycle counts chosen so each band stays well within an octave and the second oscillator completes one 4-cylinder beat per loop.
const BANDS = [[950, 20], [1750, 32], [3100, 42], [4900, 42]];
const WIND_REF = 500, WIND_DURATION = 2; // Center frequency (Hz) and length (s) of the bandpass wind/jet loop.
const LAYER_SILENCE = 0.2; // Seconds a faded-out layer waits (~-58 dB at 30 ms fade) before stopping its source node.
const GAIN_EPS = 0.0002;
const PLATEAU = 0.25; // Fraction of each log-RPM span held pure around an anchor so steady cruising uses one band.

const yieldFrame = () => new Promise((resolve) => setTimeout(resolve, 0));

async function recordEngineLoop(sampleRate, rpm, cycles, foot) {
  const f0 = rpm / 120;
  const length = Math.round((cycles / f0) * sampleRate);
  const fExact = (cycles * sampleRate) / length; // Keeps an exact integer number of cycles in `length` samples.
  const warmup = Math.round(0.25 * sampleRate);
  const fade = Math.min(Math.floor(length / 3), Math.round(Math.max(0.08, 2 / fExact) * sampleRate));
  const ctx = new OfflineAudioContext(1, warmup + length + fade, sampleRate);

  // Advancing the second oscillator by a quarter-cycle per loop aligns its four-cylinder firing across the seam.
  const synth = createEngineSynth(ctx, ctx.destination, { detune: 1 + 0.25 / cycles, noiseOffset: 0 });
  synth.set({ rpm: fExact * 120, foot, unitVolume: true }, null);

  const rendered = await ctx.startRendering();
  const raw = rendered.getChannelData(0);
  const loop = ctx.createBuffer(1, length, sampleRate);
  const out = loop.getChannelData(0);
  // Linear raised-cosine crossfade keeps the in-phase primary oscillator flat while smoothing breath noise and the detuned oscillator across the seam.
  for (let i = 0; i < fade; i++) {
    const w = 0.5 - 0.5 * Math.cos((Math.PI * i) / fade);
    out[i] = w * raw[warmup + i] + (1 - w) * raw[warmup + length + i];
  }
  out.set(raw.subarray(warmup + fade, warmup + length), fade);
  return new pc.Sound(loop);
}

async function recordWindLoop(sampleRate) {
  const length = Math.round(WIND_DURATION * sampleRate);
  const warmup = Math.round(0.2 * sampleRate);
  const fade = Math.round(0.15 * sampleRate);
  const ctx = new OfflineAudioContext(1, warmup + length + fade, sampleRate);
  const noise = ctx.createBufferSource();
  noise.buffer = createHiss(ctx);
  noise.loop = true;
  const tone = ctx.createBiquadFilter();
  tone.type = 'bandpass';
  tone.frequency.value = WIND_REF;
  tone.Q.value = 0.5;
  noise.connect(tone).connect(ctx.destination);
  noise.start(0);

  const rendered = await ctx.startRendering();
  const raw = rendered.getChannelData(0);
  const loop = ctx.createBuffer(1, length, sampleRate);
  const out = loop.getChannelData(0);
  // Uncorrelated noise needs an equal-power crossfade so RMS energy never dips at the seam.
  for (let i = 0; i < fade; i++) {
    const angle = (0.5 * Math.PI * i) / fade;
    out[i] = Math.sin(angle) * raw[warmup + i] + Math.cos(angle) * raw[warmup + length + i];
  }
  out.set(raw.subarray(warmup + fade, warmup + length), fade);
  return new pc.Sound(loop);
}

// Renders the bank one loop at a time so startup stays responsive and peak memory stays low.
export async function prepareEngineBank(sampleRate = 48000) {
  const coast = [], load = [];
  for (const [rpm, cycles] of BANDS) {
    coast.push(await recordEngineLoop(sampleRate, rpm, cycles, 0));
    await yieldFrame();
    load.push(await recordEngineLoop(sampleRate, rpm, cycles, 1));
    await yieldFrame();
  }
  const wind = await recordWindLoop(sampleRate);
  return { rpms: BANDS.map(([rpm]) => rpm), coast, load, wind };
}

export function bandWeights(rpm, rpms) {
  const weights = new Array(rpms.length).fill(0);
  if (rpm <= rpms[0]) { weights[0] = 1; return weights; }
  const last = rpms.length - 1;
  if (rpm >= rpms[last]) { weights[last] = 1; return weights; }
  let k = 0;
  while (k < last - 1 && rpm >= rpms[k + 1]) k++;
  const u = Math.log(rpm / rpms[k]) / Math.log(rpms[k + 1] / rpms[k]);
  const s = Math.max(0, Math.min(1, (u - PLATEAU) / (1 - 2 * PLATEAU)));
  weights[k] = Math.cos(s * Math.PI * 0.5);
  weights[k + 1] = Math.sin(s * Math.PI * 0.5);
  return weights;
}

function createLayer(manager, sound) {
  let instance = null, playing = false, silentAt = 0, lastGain = 0;

  function stop() {
    if (!playing) return;
    instance?.stop();
    playing = false;
    lastGain = 0;
  }

  function applyMaster() {
    if (!playing || !instance?.gain || !manager.context) return;
    const t = manager.context.currentTime;
    instance.gain.gain.cancelScheduledValues(t);
    instance.gain.gain.setTargetAtTime(lastGain * manager.volume, t, 0.015);
  }

  function set(gain, pitch, t, fade) {
    const ctx = manager.context;
    if (!ctx) return;
    if (gain > GAIN_EPS) {
      if (!playing) {
        instance ??= new pc.SoundInstance(manager, sound, { loop: true, volume: 0, pitch });
        // Starting at a random point keeps ten engines from phasing together while looping the full cycle.
        instance.currentTime = Math.random() * sound.duration;
        instance.play();
        if (!instance.source || !instance.gain) return;
        instance.gain.gain.setValueAtTime(0, t);
        instance.source.playbackRate.setValueAtTime(pitch, t);
        playing = true;
      }
      lastGain = gain;
      silentAt = t + LAYER_SILENCE;
      // Smooth directly through AudioParams because PlayCanvas's pitch/volume setters step immediately at 30 Hz.
      instance.source.playbackRate.setTargetAtTime(pitch, t, 0.02);
      instance.gain.gain.setTargetAtTime(gain * manager.volume, t, fade);
    } else if (playing) {
      lastGain = 0;
      if (ctx.currentTime >= silentAt) stop();
      else {
        instance.source.playbackRate.setTargetAtTime(pitch, t, 0.02);
        instance.gain.gain.setTargetAtTime(0, t, fade);
      }
    }
  }

  return { set, stop, applyMaster };
}

export function createEngine(manager, bank, { rival = false } = {}) {
  const rpms = bank.rpms;
  const coastLayers = rival ? null : bank.coast.map((s) => createLayer(manager, s));
  const loadLayers = bank.load.map((s) => createLayer(manager, s));
  const windLayer = createLayer(manager, bank.wind);
  const allLayers = [...(coastLayers ?? []), ...loadLayers, windLayer];
  const drive = createEngineDrive();

  const onVolume = () => { for (const layer of allLayers) layer.applyMaster(); };
  const onDestroy = () => {
    manager.off('volumechange', onVolume);
    manager.off('destroy', onDestroy);
    for (const layer of allLayers) layer.stop();
  };
  manager.on('volumechange', onVolume);
  manager.on('destroy', onDestroy);

  function stop() {
    for (const layer of allLayers) layer.stop();
  }

  // Speed is kart speed, throttle is accelerator input, available allows revving at the start, and rocket plays only the jet.
  // A giant kart has a bigger engine, louder and a little deeper.
  function update({ speed, throttle, active, available = false, rocket = false, giant = false, high = 1 }, t = manager.context?.currentTime ?? 0) {
    const state = drive.step({ speed, throttle, available }, t);
    if (!state) return;
    const { v, rpm, foot, wobble } = state;

    const pitchScale = wobble * (giant ? 0.84 : 1);
    const weights = bandWeights(rpm, rpms);
    const baseVol = active && !rocket ? high * (0.077 + 0.031 * foot) * (giant ? 1.78 : 1) : 0;
    const fade = active ? 0.03 : 0.06;

    if (rival) {
      const rivalVol = baseVol * (0.55 + 0.45 * foot);
      for (let i = 0; i < rpms.length; i++) {
        loadLayers[i].set(rivalVol * weights[i], (rpm / rpms[i]) * pitchScale, t, fade);
      }
      // Rivals skip normal speed wind to save voices, but keep the rocket jet.
      const jetPitch = 330 / WIND_REF;
      const jetGain = active && rocket ? high * 0.2 * 1.1 * Math.sqrt(jetPitch) : 0;
      windLayer.set(jetGain, jetPitch, t, fade);
    } else {
      const loadAngle = foot * Math.PI * 0.5;
      const wCoast = Math.cos(loadAngle), wLoad = Math.sin(loadAngle);
      for (let i = 0; i < rpms.length; i++) {
        const pitch = (rpm / rpms[i]) * pitchScale;
        const bandVol = baseVol * weights[i];
        coastLayers[i].set(bandVol * wCoast, pitch, t, fade);
        loadLayers[i].set(bandVol * wLoad, pitch, t, fade);
      }
      const windFreq = rocket ? 330 : 350 + v * 14;
      const windPitch = windFreq / WIND_REF;
      // Pitch-shifting filtered noise keeps its RMS flat, while live bandpass noise scales by sqrt(bandwidth).
      const windGain = active ? high * (rocket ? 0.2 * 1.1 : (0.055 + 0.022 * foot) * (giant ? 1.9 : 1) * 0.2 * Math.min(1.5, v / 40) ** 2) * Math.sqrt(windPitch) : 0;
      windLayer.set(windGain, windPitch, t, fade);
    }
  }

  return { update, stop, get state() { return drive.state; } };
}
