// The engine sound is synthesized from cylinder firing pulses shaped by the exhaust.
// The accelerator makes it louder and brighter. RPM rises in each gear and drops on shifts.
import { createHiss } from './hiss.js';

const GEARS = [14, 25, 34, 44]; // Top speed for each gear.
const SLOW = 850, MAX_RPM = 5000, RPM_LIMIT = 5800; // Revolutions per minute.
const SHIFT_DURATION = 0.22; // Seconds without drive while the gear changes.

// Four cylinders make up an engine cycle. Slight differences keep it from sounding like a keyboard.
function createWave(ctx) {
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
  return ctx.createPeriodicWave(cos, sine);
}
// Every engine of an audio context shares the wave and the noise, because building them takes a few milliseconds.
const materials = new WeakMap();
function materialsFor(ctx) {
  if (!materials.has(ctx)) materials.set(ctx, { wave: createWave(ctx), noise: createHiss(ctx) });
  return materials.get(ctx);
}

export function createEngine(ctx, destination) {
  const gainAmount = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filter = (type, f, Q, db = 0) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = Q; x.gain.value = db; return x; };
  const { wave, noise: hiss } = materialsFor(ctx), volume = gainAmount(0), force = gainAmount(1), opening = filter('lowpass', 900, 0.6);
  volume.connect(destination);

  // Two nearly matched oscillators add body.
  const pistons = [[1, 0.62], [1.006, 0.38]].map(([tuning, v]) => {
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
  noise.start(0, Math.random()); // Each engine breathes at its own point of the noise.

  let gear = 0, rpm = SLOW, foot = 0, previousSpeed = 0, shiftEndsAt = 0, before = null;

  // Speed is kart speed, throttle is accelerator input, available allows revving at the start, and rocket plays only the jet.
  // A giant kart has a bigger engine, louder and a little deeper.
  function update({ speed, throttle, active, available = false, rocket = false, giant = false, high = 1 }, t = ctx.currentTime) {
    const dt = before === null ? 0.03 : t - before;
    if (dt < 0.015) return;
    before = t;
    const v = Math.abs(speed);
    if (gear < GEARS.length - 1 && v > GEARS[gear] && throttle) { gear++; shiftEndsAt = t + SHIFT_DURATION; }
    while (gear > 0 && v < GEARS[gear - 1] - 2.5) gear--;

    const shifting = t < shiftEndsAt;
    // The clutch slips on launch, letting RPM climb before the kart gets moving.
    let target = Math.max(SLOW, (v / GEARS[gear]) * MAX_RPM);
    if (gear === 0 && throttle) target = Math.max(target, available ? 3300 : 1900);
    target = Math.min(target, RPM_LIMIT);
    rpm += (target - rpm) * (1 - Math.exp(-dt * (available ? 4 : 9)));
    // At top speed, the engine is under less load and quiets down.
    const lightlyLoaded = !available && gear > 1 && (v - previousSpeed) / dt < 0.8;
    previousSpeed = v;
    foot += ((throttle && !shifting ? (lightlyLoaded ? 0.55 : 1) : 0) - foot) * (1 - Math.exp(-dt * (shifting ? 16 : lightlyLoaded ? 1.2 : 6)));

    const high01 = Math.min(1, (rpm - SLOW) / (MAX_RPM - SLOW));
    const wobble = 1 + (Math.random() - 0.5) * (0.016 - 0.011 * high01); // The engine sputters more at idle.
    const put = (param, targetValue, time = 0.03) => param.setTargetAtTime(targetValue, t, time);
    for (const { o, tuning } of pistons) put(o.frequency, (rpm / 120) * tuning * wobble * (giant ? 0.84 : 1), 0.02);
    put(opening.frequency, 420 + 330 * high01 + foot * (250 + 750 * high01));
    put(pulse.gain, (0.03 + 0.07 * foot) * (0.4 + 0.6 * high01));
    put(breath.gain, 0.006 + 0.016 * foot);
    put(windTone.frequency, rocket ? 330 : 350 + v * 14);
    put(wind.gain, rocket ? 1.1 : 0.2 * Math.min(1.5, v / 40) ** 2);
    put(force.gain, rocket ? 0 : 0.5 + 0.5 * foot + 0.25 * high01);
    put(volume.gain, active ? high * (rocket ? 0.2 : (0.055 + 0.022 * foot) * (giant ? 1.9 : 1)) : 0, 0.06);
  }
  return { update, get state() { return { gear: gear + 1, rpm, foot }; } };
}
