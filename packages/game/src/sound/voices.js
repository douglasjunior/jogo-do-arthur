// The voices of the heroes: two cheers for whoever hits someone or was just chosen, and two cries for whoever gets hit.
// They are the only recordings of the game, all with the same loudness (art/voices.py). A hero without files here stays quiet.
import { insist } from '../insist.js';

const files = import.meta.webpackContext('./voices', { regExp: /\.mp3$/ });
const VOLUME = 0.8; // About 6 dB over the music and the engine, and no louder than the rocket or the green light.
const AFTER_IMPACT = { hurt: 0.06, win: 0.25 }; // Seconds. The bang comes first, then who got hit, then who hit them.
const FADE = 0.03;

const coming = new Map(), voices = new Map(), turns = new Map();
const download = (file) => insist(file, async () => {
  const answer = await fetch(files(file));
  if (!answer.ok) throw new Error(answer.status);
  return answer.arrayBuffer();
});
async function bring(id) {
  const decoder = new OfflineAudioContext(1, 1, 44100); // Works before the browser lets the game play.
  const load = async (file) => decoder.decodeAudioData(await download(file));
  const all = (kind) => Promise.all(files.keys().filter((f) => f.startsWith(`./${id}-${kind}`)).sort().map(load));
  voices.set(id, { win: await all('win'), hurt: await all('hurt') });
}
// Comes along with the hero, without holding it back.
export function loadVoice({ id }) {
  if (!coming.has(id)) coming.set(id, bring(id));
  return coming.get(id);
}

// `exit` returns where the sound goes, which depends on how far away the kart is.
// Speaking returns how many seconds it takes, or nothing when the hero stays quiet.
export function createVoices(ctx, exit) {
  const speaking = new Map(); // What each kart is saying.
  return function speak(kart, kind, wait = AFTER_IMPACT[kind]) {
    const options = voices.get(kart.hero.id)?.[kind], now = ctx.currentTime, before = speaking.get(kart.id);
    if (!options?.length) return;
    // One mouth per kart: getting hit cuts a cheer short, and nothing else interrupts.
    if (before?.until > now) {
      if (before.kind === kind || kind === 'win') return;
      before.volume.gain.setTargetAtTime(0, now, FADE);
      before.source.stop(now + FADE * 5);
    }
    const key = `${kart.hero.id}-${kind}`, turn = turns.get(key) ?? Math.floor(Math.random() * options.length), source = ctx.createBufferSource(), volume = ctx.createGain();
    turns.set(key, turn + 1);
    source.buffer = options[turn % options.length];
    volume.gain.value = VOLUME;
    source.connect(volume).connect(exit());
    source.start(now + wait);
    speaking.set(kart.id, { source, volume, kind, until: now + wait + source.buffer.duration });
    return wait + source.buffer.duration;
  };
}
