// The track module reads the selected track once, on import.
export async function loadPowerRules() {
  globalThis.localStorage = { getItem: () => null };
  try {
    return (await import('../src/powers/powers.js')).createPowers;
  } finally {
    delete globalThis.localStorage;
  }
}

export function initialPowers() {
  return {
    power: '', drawUntil: 0, uses: 0, goldenTurboUntil: 0, protectedUntil: 0,
    stuck: 0, tumble: 0, giant: 0, squashed: 0, recoveryTimer: 0, comet: 0, rocket: 0, shield: 0, celebration: 0,
  };
}
