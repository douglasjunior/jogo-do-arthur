// Plays the notes of a song with the sampled instruments, through one shared reverb.
import { INSTRUMENTS } from './instruments.js';
import { RATE, createNoise } from './waves.js';

const REVERB = 1.5; // Seconds.
const samples = new Map(); // The samples of each instrument, kept even if the browser needs a new audio context.
const missing = (name) => (samples.get(name)?.length ?? 0) < (INSTRUMENTS[name].keys?.length ?? 1);

let artist, drawing = false, wanted = [];
function drawNext() {
  const name = wanted.find(missing);
  if (drawing || !name) return;
  if (!artist) {
    artist = new Worker(new URL('./artist.js', import.meta.url));
    artist.onmessage = ({ data: sample }) => { keep(sample); drawing = false; drawNext(); };
  }
  drawing = true;
  const variant = samples.get(name)?.length ?? 0;
  artist.postMessage({ name, key: (INSTRUMENTS[name].keys ?? [60])[variant], variant });
}
function keep({ name, key, data, loop }) {
  const buffer = new AudioBuffer({ length: data.length, sampleRate: RATE });
  buffer.copyToChannel(data, 0);
  if (!samples.has(name)) samples.set(name, []);
  samples.get(name).push({ key, buffer, loop });
}
export const hasInstruments = (names) => !names.some(missing);
// Asks for the samples that are missing, before those of any earlier call. Returns whether all of them are ready.
export function prepareInstruments(names) {
  wanted = names;
  drawNext();
  return hasInstruments(names);
}

function createReverb(ctx) {
  const rate = ctx.sampleRate, reverb = ctx.createConvolver(), room = ctx.createBuffer(2, REVERB * rate, rate); // A convolver only accepts the rate of its context.
  for (let side = 0; side < 2; side++) {
    const data = room.getChannelData(side), noise = createNoise(31 + side);
    let soft = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      soft += (noise() - soft) * (0.55 * Math.exp(-t * 2.4) + 0.08); // Walls absorb the treble first.
      data[i] = t < 0.012 ? 0 : soft * Math.exp(-t * 4.4);
    }
  }
  reverb.buffer = room;
  return reverb;
}

// Asymmetric tube saturation curve for a shared guitar amplifier channel.
function tubeCurve(drive, asym = 0.16) {
  const n = 513, curve = new Float32Array(n), bias = Math.tanh(asym), norm = Math.tanh(drive + asym) - bias;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = (Math.tanh(x * drive + asym) - bias) / norm;
  }
  return curve;
}
function filterNode(ctx, type, frequency, Q, gain = 0) {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = type === 'peaking' ? Q : 20 * Math.log10(Q); // Web Audio reads the Q of the pass filters in decibels.
  node.gain.value = gain;
  return node;
}
// One live tube amplifier and dark 4x12 speaker cabinet per guitar bus, created lazily only when a song uses it.
function createAmp(ctx, { pre, drive, asym = 0.16, lowCut = 115, mid = 820, midDb = 4.5, body = 185, bodyDb = 3.5, notch = 1650, notchDb = -3.2, tone = 2900 }, exit) {
  const input = ctx.createGain(), shaper = ctx.createWaveShaper();
  input.gain.value = pre;
  shaper.curve = tubeCurve(drive, asym);
  shaper.oversample = '2x';
  const chain = [
    filterNode(ctx, 'highpass', lowCut, 0.7),
    filterNode(ctx, 'peaking', mid, 0.75, midDb),
    shaper,
    filterNode(ctx, 'peaking', body, 1.1, bodyDb),
    filterNode(ctx, 'peaking', notch, 1.2, notchDb),
    filterNode(ctx, 'lowpass', tone, 0.78),
    filterNode(ctx, 'lowpass', tone * 1.18, 0.7),
  ];
  [...chain, exit].reduce((prev, next) => prev.connect(next), input);
  return input;
}

export function createBand(ctx, exit) {
  const channels = new Map(), turns = new Map(), reverb = createReverb(ctx);
  reverb.connect(exit);
  function channel(name) {
    const spec = INSTRUMENTS[name], id = spec.amp?.bus ?? name;
    if (channels.has(id)) return channels.get(id);
    const { level, pan, room, amp } = spec, place = ctx.createStereoPanner(), send = ctx.createGain(), outGain = ctx.createGain();
    outGain.gain.value = level;
    place.pan.value = pan;
    send.gain.value = room;
    outGain.connect(place).connect(exit);
    outGain.connect(send).connect(reverb);
    channels.set(id, amp ? createAmp(ctx, amp, outGain) : outGain);
    return channels.get(id);
  }
  // Plays a note, and returns what cancels it before it starts.
  return function play(name, key, t, seconds, volume, bend = 0) {
    const { keys, fixed, release } = INSTRUMENTS[name], drawn = samples.get(name), source = ctx.createBufferSource(), gain = ctx.createGain();
    let bestDist = Infinity, choices = [];
    for (const s of drawn) {
      const d = Math.abs(s.key - key);
      if (d < bestDist) { bestDist = d; choices = [s]; } else if (d === bestDist) choices.push(s);
    }
    const turn = turns.get(name) ?? 0;
    turns.set(name, turn + 1);
    const sample = choices[turn % choices.length];
    source.buffer = sample.buffer;
    gain.gain.value = volume; // Set now, not at `t`: a note whose volume arrives a sample late starts with a click.
    if (keys && !fixed) {
      const rate = 2 ** ((key - sample.key) / 12);
      source.playbackRate.value = rate;
      if (bend) {
        const fromRate = 2 ** ((key + bend - sample.key) / 12), hold = Math.min(0.024, seconds * 0.12), glide = Math.min(seconds * 0.56, 0.22);
        source.playbackRate.setValueAtTime(fromRate, t);
        source.playbackRate.setValueAtTime(fromRate, t + hold);
        source.playbackRate.exponentialRampToValueAtTime(rate, t + hold + glide);
      }
    }
    if (sample.loop) [source.loop, source.loopStart, source.loopEnd] = [true, ...sample.loop];
    source.connect(gain).connect(channel(name));
    source.start(t);
    if (release) { // Drums ring until they fade by themselves.
      gain.gain.setValueAtTime(volume, t + seconds);
      gain.gain.setTargetAtTime(0, t + seconds, release / 3);
      source.stop(t + seconds + release * 2.2);
    }
    return () => source.stop();
  };
}
