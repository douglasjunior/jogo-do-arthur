// Local-only delay, jitter, and packet-loss simulation for testing online races.
// Events stay in order and never drop; only the unreliable 'state' channel loses packets.

const MAX_MS = 10_000;

export function isLocalHost(host) {
  if (!host) return false;
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]') return true;
  if (host.endsWith('.localhost') || host.endsWith('.local')) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  return /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(host);
}

function readParam(params, name, max) {
  const raw = params.get(name);
  if (raw === null || raw.trim() === '') return 0;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(value, max);
}

export function parseBadNetwork(search, hostname) {
  if (!isLocalHost(hostname)) return null;
  const params = new URLSearchParams(search);
  const delay = readParam(params, 'delay', MAX_MS);
  const jitter = readParam(params, 'jitter', MAX_MS);
  const loss = readParam(params, 'loss', 100);
  if (delay === 0 && jitter === 0 && loss === 0) return null;
  return { delay, jitter, loss };
}

export function createBadNetwork({
  delay = 0,
  jitter = 0,
  loss = 0,
  random = Math.random,
  now = () => Date.now(),
  setTimeout: schedule = globalThis.setTimeout,
  clearTimeout: cancel = globalThis.clearTimeout,
} = {}) {
  const timers = new Set();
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
        const id = schedule(() => {
          timers.delete(id);
          entry.ready = true;
          while (eventQueue.length && eventQueue[0].ready) {
            eventQueue.shift().deliver();
          }
        }, Math.max(0, target - current));
        timers.add(id);
        return true;
      }

      const id = schedule(() => {
        timers.delete(id);
        deliver();
      }, wait);
      timers.add(id);
      return true;
    },

    pending: () => timers.size,

    clear() {
      for (const id of timers) cancel(id);
      timers.clear();
      eventQueue.length = 0;
      lastEventAt = -Infinity;
    },
  };
}
