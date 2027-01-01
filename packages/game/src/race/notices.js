const clear = { seconds: 0, turn: '' };

// Frame fractions can add up to just below the threshold.
const elapsed = (seconds, duration) => seconds + 1e-9 >= duration;

export function wrongWay(previous = clear, k, dt, racing) {
  if (!racing || k.driver !== 'local' || k.finished || k.tumble > 0 || k.dizzy > 0 || k.squashed > 0 || k.rocket > 0) return clear;

  const heading = Math.cos(k.a);
  if (previous.turn) {
    if (heading > 0) return clear;
    const seconds = k.v < 0 ? previous.seconds + dt : 0;
    if (elapsed(seconds, 0.2)) return clear;
    return seconds === previous.seconds ? previous : { seconds, turn: previous.turn };
  }

  if (heading >= -0.2 || k.v <= 3) return clear;
  const seconds = previous.seconds + dt;
  if (!elapsed(seconds, 0.8)) return { seconds, turn: '' };
  // Right steering increases the angle. Keep the chosen turn across the wrap at ±π.
  return { seconds: 0, turn: k.a > 0 ? 'left' : 'right' };
}

export function raceNotice(k, clock) {
  if (k.finished || k.driver !== 'local') return '';
  if (k.wrongWay.turn) return 'wrongWay';
  return clock < k.lastLapUntil ? 'lastLap' : '';
}
