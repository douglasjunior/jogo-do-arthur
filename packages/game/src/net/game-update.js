// Moves this device to the version of the game that its room uses, by reloading the page.

const KEY = 'game-update';
const RETRY_AFTER_MS = 20_000; // A publish takes a moment to reach every copy of the site.
const MAX_ATTEMPTS = 3;

// Says whether to reload now, wait for the next attempt, or give up because reloading does not bring a newer game.
export function planUpdate(storage, now) {
  const { attempts, at } = JSON.parse(storage.getItem(KEY)) ?? { attempts: 0, at: -Infinity };
  if (now - at < RETRY_AFTER_MS) return 'wait';
  if (attempts >= MAX_ATTEMPTS) return 'give-up';
  storage.setItem(KEY, JSON.stringify({ attempts: attempts + 1, at: now }));
  return 'reload';
}

export function forgetUpdate(storage) {
  storage.removeItem(KEY);
}
