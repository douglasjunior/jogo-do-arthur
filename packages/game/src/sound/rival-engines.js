// The engines of the other karts, each louder the closer it is.
import { createEngine } from './engine.js';
import { loudness } from './distance.js';

const RANGE = 55; // Meters.
// The player's own engine stays in front. A giant or a rocket stands out from the rest.
const VOLUME = 0.5, POWER_VOLUME = 1.2;
const SILENCE = 0.4; // Seconds for an engine to fade before it is unplugged.

export function createRivalEngines(ctx, exit) {
  const engines = new Map(); // By kart, so a pitch never jumps from one kart to another.

  function add(id) {
    const plug = ctx.createGain();
    const engine = { ...createEngine(ctx, plug), plug, plugged: false, silentAt: 0 };
    engines.set(id, engine);
    return engine;
  }
  // An unplugged engine costs the device nothing.
  function setPlugged(engine, plugged) {
    if (engine.plugged === plugged) return;
    engine.plugged = plugged;
    if (plugged) engine.plug.connect(exit);
    else engine.plug.disconnect();
  }

  return function update(rivals) {
    const t = ctx.currentTime, near = new Map();
    for (const rival of rivals) {
      const high = loudness(rival.distance, RANGE) * (rival.giant || rival.rocket ? POWER_VOLUME : VOLUME);
      if (high) near.set(rival.id, { ...rival, high, active: true });
    }
    for (const [id, state] of near) {
      const engine = engines.get(id) ?? add(id);
      engine.silentAt = t + SILENCE;
      setPlugged(engine, true);
      engine.update(state);
    }
    for (const [id, engine] of engines) {
      if (near.has(id) || !engine.plugged) continue;
      if (t > engine.silentAt) setPlugged(engine, false);
      else engine.update({ speed: 0, throttle: false, active: false });
    }
  };
}
