// How far each person's kart could have come at most, so the host can tell an impossible advance.
// The limit moves at the kart's top speed with room to spare, and never gets far ahead of the kart.

const MARGIN = 1.25;
const SLACK = 25; // Meters for bumps, clock corrections and powers whose start or end is still on the way.
const CURVE_STEP = 5; // Meters between the points where the curve is measured.
const MAX_CURVE_POINTS = 40;

export function createAdvanceLimit(track) {
  let s, limit, time, crossedAfter;

  // The inside of a curve is shorter, so there the position along the track grows faster than the kart moves.
  function shortcut(from, to, d) {
    const points = Math.min(MAX_CURVE_POINTS, Math.ceil(Math.abs(to - from) / CURVE_STEP));
    let factor = 1;
    for (let i = 0; i <= points; i++) {
      const at = points ? from + (to - from) * i / points : from;
      factor = Math.max(factor, 1 / Math.max(0.4, 1 - track.curvatureAt(at) * d));
    }
    return factor;
  }

  const reach = (until, speed, factor) => limit + speed * MARGIN * factor * Math.max(0, until - (time ?? until)) / 1000;

  return {
    reset(position) {
      s = position;
      limit = position + SLACK;
      time = crossedAfter = null;
    },
    // Takes the kart's new position and returns the furthest one that was possible.
    move(sample, speed) {
      const furthest = reach(sample.time, speed, shortcut(s, sample.s, sample.d));
      if (s < track.finishLine && sample.s >= track.finishLine) crossedAfter = time;
      ({ s, time } = sample);
      limit = Math.min(furthest, s + SLACK);
      return furthest;
    },
    // The news of a finish can arrive before the last positions.
    furthestAt: (when, speed, d) => reach(when, speed, shortcut(s, track.finishLine, d)),
    // Nobody crossed the line before being seen in front of it.
    get crossedAfter() { return crossedAfter; },
  };
}
