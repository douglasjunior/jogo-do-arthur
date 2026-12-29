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
    power: '', orbit: '', orbitCount: 0, drawUntil: 0, uses: 0, goldenTurboUntil: 0, protectedUntil: 0,
    stuck: 0, tumble: 0, giant: 0, squashed: 0, recoveryTimer: 0, comet: 0, rocket: 0, shield: 0, celebration: 0,
  };
}

export function raceWorld(karts, powers) {
  for (const k of karts) {
    Object.assign(k, { collisions: new Map(), place: k.id + 1, time: 0, skill: 1, phase: 0,
      distracted: 0, nextMistakeAt: 10, dizzy: 0, useDeadline: Infinity });
  }
  return { karts, powers, state: 'countdown', before: 'racing', countdown: 3.6, clock: 0,
    greenLightAt: 0, finishCount: 0, resultsDelay: 0, locals: karts.filter((k) => k.local),
    effects: { restore() {}, showTouch() {} } };
}
