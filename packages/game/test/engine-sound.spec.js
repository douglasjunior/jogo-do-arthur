import { describe, expect, it } from '@rstest/core';
import * as pc from 'playcanvas';

import { GameSoundManager, LATENCY_HINT } from '../src/sound/manager.js';
import { bandWeights, createEngine } from '../src/sound/engine.js';
import { playerWind } from '../src/sound/engine-synth.js';
import { playArrival } from '../src/sound/opening.js';

function fakeParam(initial = 0) {
  const calls = [];
  return {
    value: initial,
    calls,
    setValueAtTime(v, t) { this.value = v; calls.push(['set', v, t]); },
    linearRampToValueAtTime(v, t) { this.value = v; calls.push(['linear', v, t]); },
    exponentialRampToValueAtTime(v, t) { this.value = v; calls.push(['exp', v, t]); },
    setTargetAtTime(v, t, tc) { this.value = v; calls.push(['target', v, t, tc]); },
    cancelScheduledValues(t) { calls.push(['cancel', t]); },
  };
}

function fakeAudioContext(state = 'running') {
  const sources = [];
  const gains = [];
  const oscillators = [];
  const panners = [];
  let closed = false;
  return {
    state,
    currentTime: 0,
    sampleRate: 48000,
    destination: { kind: 'destination' },
    sources,
    gains,
    oscillators,
    panners,
    get closed() { return closed; },
    createGain() {
      const node = {
        gain: fakeParam(1),
        connect(target) { return target; },
        disconnect() {},
      };
      gains.push(node);
      return node;
    },
    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: fakeParam(350),
        Q: fakeParam(1),
        gain: fakeParam(0),
        connect(target) { return target; },
        disconnect() {},
      };
    },
    createWaveShaper() {
      return {
        curve: null,
        oversample: 'none',
        connect(target) { return target; },
        disconnect() {},
      };
    },
    createStereoPanner() {
      const node = {
        pan: fakeParam(0),
        connect(target) { return target; },
        disconnect() {},
      };
      panners.push(node);
      return node;
    },
    createConvolver() {
      return {
        buffer: null,
        connect(target) { return target; },
        disconnect() {},
      };
    },
    createPeriodicWave(cos, sine) {
      return { cos, sine };
    },
    createOscillator() {
      const node = {
        type: 'sine',
        frequency: fakeParam(440),
        started: false,
        stopped: false,
        setPeriodicWave() {},
        connect(target) { return target; },
        disconnect() {},
        start() { this.started = true; },
        stop() { this.stopped = true; },
      };
      oscillators.push(node);
      return node;
    },
    createBuffer(channels, length, sampleRate) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { duration: length / sampleRate, sampleRate, getChannelData: (c) => data[c] };
    },
    createBufferSource() {
      const node = {
        buffer: null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        playbackRate: fakeParam(1),
        started: false,
        stopped: false,
        startOffset: 0,
        connect(target) { return target; },
        disconnect() {},
        start(_when, offset = 0) { this.started = true; this.startOffset = offset; },
        stop() { this.stopped = true; },
      };
      sources.push(node);
      return node;
    },
    resume() { return Promise.resolve(); },
    suspend() { return Promise.resolve(); },
    close() { closed = true; return Promise.resolve(); },
  };
}

function fakeBank() {
  const makeSound = (duration) => new pc.Sound({ duration });
  return {
    rpms: [950, 1750, 3100, 4900],
    coast: [2.5, 2.2, 1.6, 1.0].map(makeSound),
    load: [2.5, 2.2, 1.6, 1.0].map(makeSound),
    wind: makeSound(2.0),
  };
}

describe('GameSoundManager', () => {
  it('uses a latency hint inside the 20 to 50 ms target window', () => {
    expect(LATENCY_HINT).toBeGreaterThanOrEqual(0.02);
    expect(LATENCY_HINT).toBeLessThanOrEqual(0.05);
  });

  it('exposes the managed context without creating a PlayCanvas AudioContext or suspending instances', () => {
    const manager = new GameSoundManager();
    expect(manager.context).toBeNull();
    expect(manager.suspended).toBe(false);

    const ctx1 = fakeAudioContext();
    manager.setContext(ctx1);
    expect(manager.context).toBe(ctx1);

    manager.suspend();
    expect(manager.suspended).toBe(false);
    manager.resume();
    expect(manager.suspended).toBe(false);

    let destroyed = 0;
    manager.on('destroy', () => { destroyed++; });
    const ctx2 = fakeAudioContext();
    manager.setContext(ctx2);
    expect(destroyed).toBe(1);
    expect(manager.context).toBe(ctx2);

    manager.destroy();
    expect(destroyed).toBe(2);
    expect(ctx2.closed).toBe(true);
    expect(manager.context).toBeNull();
  });
});

describe('bandWeights', () => {
  const rpms = [950, 1750, 3100, 4900];

  it('returns pure single bands at and beyond the anchors', () => {
    expect(bandWeights(700, rpms)).toEqual([1, 0, 0, 0]);
    expect(bandWeights(950, rpms)).toEqual([1, 0, 0, 0]);
    expect(bandWeights(1750, rpms)).toEqual([0, 1, 0, 0]);
    expect(bandWeights(3100, rpms)).toEqual([0, 0, 1, 0]);
    expect(bandWeights(4900, rpms)).toEqual([0, 0, 0, 1]);
    expect(bandWeights(5800, rpms)).toEqual([0, 0, 0, 1]);
  });

  it('equal-power crossfades at most two adjacent bands between anchors', () => {
    for (const rpm of [1250, 2350, 3900]) {
      const w = bandWeights(rpm, rpms);
      const active = w.filter((v) => v > 0);
      expect(active.length).toBeLessThanOrEqual(2);
      const energy = w.reduce((sum, v) => sum + v * v, 0);
      expect(energy).toBeCloseTo(1, 6);
    }
  });
});

describe('recorded engine playback', () => {
  it('smooths volume and pitch through AudioParams, reacts to mute, and stops silent layers', () => {
    const ctx = fakeAudioContext();
    const manager = new GameSoundManager();
    manager.setContext(ctx);
    manager.volume = 0.5;

    const bank = fakeBank();
    const engine = createEngine(manager, bank);

    // Idle at t = 0: only coast band 0 should start.
    engine.update({ speed: 0, throttle: false, active: true, available: true }, 0);
    expect(ctx.sources).toHaveLength(1);
    expect(ctx.sources[0].loop).toBe(true);
    expect(ctx.sources[0].playbackRate.calls.some(([kind]) => kind === 'target')).toBe(true);
    expect(ctx.gains[0].gain.calls.some(([kind]) => kind === 'target')).toBe(true);

    // Mute immediately schedules zero gain via volumechange.
    manager.volume = 0;
    expect(ctx.gains[0].gain.value).toBe(0);
    manager.volume = 0.5;

    // Rocket silences engine layers and starts the wind/jet loop.
    ctx.currentTime = 0.5;
    engine.update({ speed: 58, throttle: true, active: true, rocket: true }, 0.5);
    expect(ctx.sources.length).toBe(2);
    expect(ctx.sources[1].buffer).toBe(bank.wind.buffer);

    // After the silence window elapses, the idle band source stops completely.
    ctx.currentTime = 1.0;
    engine.update({ speed: 58, throttle: true, active: true, rocket: true }, 1.0);
    expect(ctx.sources[0].stopped).toBe(true);
    expect(ctx.sources[1].stopped).toBe(false);
  });

  it('uses fewer layers for rivals and stops unheard rivals completely', async () => {
    const prevStorage = globalThis.localStorage;
    globalThis.localStorage = { getItem: () => null };
    const { createRivalEngines } = await import('../src/sound/rival-engines.js');
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;

    const ctx = fakeAudioContext();
    const manager = new GameSoundManager();
    manager.setContext(ctx);
    manager.volume = 0.5;

    let bank = null;
    const updateRivals = createRivalEngines(manager, () => bank);

    // Silent while the bank is still recording.
    updateRivals([{ id: 1, speed: 30, throttle: true, giant: false, rocket: false, distance: 10 }]);
    expect(ctx.sources).toHaveLength(0);

    bank = fakeBank();
    ctx.currentTime = 0.1;
    updateRivals([{ id: 1, speed: 44, throttle: true, giant: false, rocket: false, distance: 10 }]);
    expect(ctx.sources.length).toBeGreaterThan(0);
    // Rivals never use coast layers.
    for (const src of ctx.sources) expect(bank.coast.map((s) => s.buffer)).not.toContain(src.buffer);

    // Out of earshot: fades out, then stops all sources once SILENCE expires.
    ctx.currentTime = 0.2;
    updateRivals([{ id: 1, speed: 44, throttle: true, giant: false, rocket: false, distance: 120 }]);
    expect(ctx.sources.every((s) => !s.stopped)).toBe(true);

    ctx.currentTime = 0.7;
    updateRivals([{ id: 1, speed: 44, throttle: true, giant: false, rocket: false, distance: 120 }]);
    expect(ctx.sources.every((s) => s.stopped)).toBe(true);
  });
});

describe('opening arrival and sound startup', () => {
  const OPENING_AT = { firstLetter: 0.45, letterGap: 0.08, brake: 1.15, land: 1.55 };

  it('plays the opening arrival using the live synthesizer and returns a silencer', () => {
    const ctx = fakeAudioContext();
    const exit = ctx.createGain();
    const silence = playArrival(ctx, exit, OPENING_AT, 0);

    expect(typeof silence).toBe('function');
    expect(ctx.panners).toHaveLength(1);
    expect(ctx.panners[0].pan.calls.some(([kind]) => kind === 'linear')).toBe(true);
    expect(ctx.oscillators.length).toBeGreaterThan(10);

    silence();
    // Bus gain fades smoothly to 0.
    expect(ctx.gains[1].gain.calls.some(([kind, v]) => kind === 'target' && v === 0)).toBe(true);
  });

  it('runs openSound and playOpening before the engine bank is ready, and warns once if recording fails', async () => {
    const prevWindow = globalThis.window;
    const prevStorage = globalThis.localStorage;
    const prevOffline = globalThis.OfflineAudioContext;
    const prevWarn = console.warn;

    const warnings = [];
    const createdOptions = [];
    globalThis.localStorage = { getItem: () => null };
    globalThis.window = {
      AudioContext: class MockAudioContext {
        constructor(options) {
          createdOptions.push(options);
          return fakeAudioContext('running');
        }
      },
    };
    globalThis.OfflineAudioContext = class FailingOfflineContext {
      constructor() { throw new Error('offline unavailable'); }
    };
    console.warn = (...args) => warnings.push(args);

    try {
      const S = await import('../src/sound/sound.js');
      S.openSound();
      expect(createdOptions).toEqual([{ latencyHint: LATENCY_HINT }]);

      // playOpening works right away on the live engine before the bank finishes (or if it failed).
      const silence = S.playOpening(OPENING_AT, 0);
      expect(typeof silence).toBe('function');
      silence();

      // Flush the rejected bank promise and retry via startSound: warning should appear only once.
      await new Promise((r) => setTimeout(r, 10));
      S.startSound();
      await new Promise((r) => setTimeout(r, 10));
      expect(warnings).toHaveLength(1);
    } finally {
      console.warn = prevWarn;
      if (prevWindow === undefined) delete globalThis.window;
      else globalThis.window = prevWindow;
      if (prevStorage === undefined) delete globalThis.localStorage;
      else globalThis.localStorage = prevStorage;
      if (prevOffline === undefined) delete globalThis.OfflineAudioContext;
      else globalThis.OfflineAudioContext = prevOffline;
    }
  });
});

it('keeps low-speed wind quiet and adds about 6 dB at cruising speed and more in turbo', () => {
  const change = (speed) => 20 * Math.log10(playerWind(speed) / (0.2 * (speed / 40) ** 2));
  expect(playerWind(0)).toBe(0);
  expect(change(19)).toBeLessThan(0);
  for (const speed of [37, 39.4]) expect(change(speed)).toBeCloseTo(6, 1);
  expect(change(53)).toBeGreaterThan(6);
});
