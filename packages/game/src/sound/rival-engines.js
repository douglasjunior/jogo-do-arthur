// The engines of the other karts, each louder the closer it is.
import { createEngine } from './engine.js';
import { loudness } from './distance.js';

const RANGE = 55; // Meters.
// The player's own engine stays in front. A giant or a rocket stands out from the rest.
const VOLUME = 0.5, POWER_VOLUME = 1.2;
const SILENCE = 0.4; // Seconds for an engine to fade before its SoundInstances are stopped.

export function createRivalEngines(manager, bankSource) {
  const getBank = typeof bankSource === 'function' ? bankSource : () => bankSource;
  const engines = new Map(); // By kart, so a pitch never jumps from one kart to another.

  function add(id, bank) {
    const engine = { ...createEngine(manager, bank, { rival: true }), active: false, silentAt: 0 };
    engines.set(id, engine);
    return engine;
  }

  return function update(rivals) {
    const ctx = manager.context, bank = getBank();
    if (!ctx || !bank) return;
    const t = ctx.currentTime, near = new Map();
    for (const rival of rivals) {
      const high = loudness(rival.distance, RANGE) * (rival.giant || rival.rocket ? POWER_VOLUME : VOLUME);
      if (high) near.set(rival.id, { ...rival, high, active: true });
    }
    for (const [id, state] of near) {
      const engine = engines.get(id) ?? add(id, bank);
      engine.silentAt = t + SILENCE;
      engine.active = true;
      engine.update(state);
    }
    for (const [id, engine] of engines) {
      if (near.has(id) || !engine.active) continue;
      if (t > engine.silentAt) {
        engine.stop();
        engine.active = false;
      } else {
        engine.update({ speed: 0, throttle: false, active: false });
      }
    }
  };
}
