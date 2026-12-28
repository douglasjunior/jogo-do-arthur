// Plays the notes of a song with the sampled instruments, through one shared reverb.
import { INSTRUMENTS } from './instruments.js';
import { RATE, createNoise } from './waves.js';

const REVERB = 1.5; // Seconds.
const samples = new Map(); // The samples of each instrument, kept even if the browser needs a new audio context.
const missing = (name) => (samples.get(name)?.length ?? 0) < (INSTRUMENTS[name].keys?.length ?? 1);

function drawNext(ctx, name) {
  if (!samples.has(name)) samples.set(name, []);
  const drawn = samples.get(name), { make, keys = [60] } = INSTRUMENTS[name], key = keys[drawn.length], { data, loop } = make(key);
  const buffer = ctx.createBuffer(1, data.length, RATE);
  buffer.getChannelData(0).set(data);
  drawn.push({ key, buffer, loop });
}
export const hasInstruments = (names) => !names.some(missing);
// Draws at most one missing sample per call, so that the screen never freezes. Returns whether all of them are ready.
export function prepareInstruments(ctx, names) {
  const name = names.find(missing);
  if (name) drawNext(ctx, name);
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

export function createBand(ctx, exit) {
  const channels = new Map(), reverb = createReverb(ctx);
  reverb.connect(exit);
  function channel(name) {
    if (channels.has(name)) return channels.get(name);
    const { level, pan, room } = INSTRUMENTS[name], input = ctx.createGain(), place = ctx.createStereoPanner(), send = ctx.createGain();
    input.gain.value = level;
    place.pan.value = pan;
    send.gain.value = room;
    input.connect(place).connect(exit);
    input.connect(send).connect(reverb);
    channels.set(name, input);
    return input;
  }
  return function play(name, key, t, seconds, volume) {
    const { keys, release } = INSTRUMENTS[name], drawn = samples.get(name), source = ctx.createBufferSource(), gain = ctx.createGain();
    const sample = drawn.reduce((best, s) => (Math.abs(s.key - key) < Math.abs(best.key - key) ? s : best));
    source.buffer = sample.buffer;
    gain.gain.value = volume; // Set now, not at `t`: a note whose volume arrives a sample late starts with a click.
    if (keys) source.playbackRate.value = 2 ** ((key - sample.key) / 12);
    if (sample.loop) [source.loop, source.loopStart, source.loopEnd] = [true, ...sample.loop];
    source.connect(gain).connect(channel(name));
    source.start(t);
    if (!release) return; // Drums ring until they fade by themselves.
    gain.gain.setValueAtTime(volume, t + seconds);
    gain.gain.setTargetAtTime(0, t + seconds, release / 3);
    source.stop(t + seconds + release * 2.2);
  };
}
