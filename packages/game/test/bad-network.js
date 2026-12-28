// Delay, jitter, and packet loss for the online race specs.
// Events stay in order and never drop; only the unreliable 'state' channel loses packets.

export function createBadNetwork({
  delay = 0,
  jitter = 0,
  loss = 0,
  random = Math.random,
  now = () => Date.now(),
  setTimeout: schedule = globalThis.setTimeout,
} = {}) {
  const eventQueue = [];
  let lastEventAt = -Infinity;

  function sampleDelay() {
    const offset = jitter > 0 ? (random() * 2 - 1) * jitter : 0;
    return Math.max(0, Math.round(delay + offset));
  }

  return {
    send(channel, deliver) {
      if (channel === 'state' && loss > 0 && random() * 100 < loss) return false;

      const wait = sampleDelay();
      if (channel === 'events') {
        const current = now();
        const target = Math.max(current + wait, lastEventAt);
        lastEventAt = target;
        const entry = { deliver, ready: false };
        eventQueue.push(entry);
        schedule(() => {
          entry.ready = true;
          while (eventQueue.length && eventQueue[0].ready) {
            eventQueue.shift().deliver();
          }
        }, Math.max(0, target - current));
        return true;
      }

      schedule(deliver, wait);
      return true;
    },
  };
}
