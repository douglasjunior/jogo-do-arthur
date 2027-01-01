// Dead reckoning for a single remote kart on the track, without the DOM.

export const STALE_AFTER = 0.5;
const JUMP_THRESHOLD = 12;
const FADE_RATE = 12;
const SLOWDOWN_RATE = 3;
const TURN_DURATION = 0.15; // Seconds.

const MAX_STEP = 1 / 60;
const STOP_SPEED = 0.05;
const ERROR_EPSILON = 1e-4;

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function clampLateral(limitAt, s, d) {
  const bound = Math.max(0, limitAt(s, d));
  return Math.sign(d) * Math.min(Math.abs(d), bound);
}

export function createRemoteMotion({
  curvatureAt = () => 0,
  limitAt = () => Infinity,
  staleAfter = STALE_AFTER,
  jumpThreshold = JUMP_THRESHOLD,
  fadeRate = FADE_RATE,
  slowdownRate = SLOWDOWN_RATE,
  steeringRate = 0,
  turnDuration = TURN_DURATION,
} = {}) {
  let lastSampleTime = null;
  let sinceSample = 0;
  let predicted = null;
  const error = { s: 0, d: 0, a: 0, h: 0 };

  function stepOnce(dt) {
    sinceSample += dt;
    if (sinceSample > staleAfter && predicted.v !== 0) {
      predicted.v *= Math.exp(-slowdownRate * dt);
      if (Math.abs(predicted.v) < STOP_SPEED) predicted.v = 0;
    }
    const curvature = curvatureAt(predicted.s);
    const advance = (predicted.v * Math.cos(predicted.a) / Math.max(0.4, 1 - curvature * predicted.d)) * dt;
    predicted.d = clampLateral(limitAt, predicted.s + advance, predicted.d + predicted.v * Math.sin(predicted.a) * dt);
    predicted.s += advance;
    // A bot keeps its angle to the track. A player's kart keeps turning with the wheel.
    if (predicted.guided) return;
    // Turns are short, so the wheel is assumed to straighten soon after the last sample.
    predicted.steering *= Math.exp(-dt / turnDuration);
    const grip = predicted.v / (Math.abs(predicted.v) + 5);
    predicted.a = wrapAngle(predicted.a + predicted.steering * grip * steeringRate * dt - curvature * advance);
  }

  function advancePredicted(totalDt) {
    let remaining = totalDt;
    while (remaining > 0) {
      if (sinceSample > staleAfter && predicted.v === 0) {
        sinceSample += remaining;
        return;
      }
      const stepDt = Math.min(remaining, MAX_STEP);
      stepOnce(stepDt);
      remaining -= stepDt;
    }
  }

  function visible() {
    if (!predicted) return null;
    const s = predicted.s + error.s;
    return {
      s,
      d: clampLateral(limitAt, s, predicted.d + error.d),
      a: wrapAngle(predicted.a + error.a),
      v: predicted.v,
      steering: predicted.steering,
      h: Math.max(0, predicted.h + error.h),
      turbo: predicted.turbo,
      driftLevel: predicted.driftLevel,
      driftBoost: predicted.driftBoost,
    };
  }

  function clearError() {
    error.s = 0;
    error.d = 0;
    error.a = 0;
    error.h = 0;
  }

  return {
    push(sample, hostNow) {
      if (lastSampleTime !== null && sample.time <= lastSampleTime) return false;
      const previous = visible();
      lastSampleTime = sample.time;
      sinceSample = 0;
      predicted = {
        s: sample.s,
        d: clampLateral(limitAt, sample.s, sample.d),
        a: wrapAngle(sample.a),
        v: sample.v,
        steering: sample.steering,
        h: Math.max(0, sample.h),
        turbo: Boolean(sample.turbo),
        guided: Boolean(sample.guided),
        burnout: Boolean(sample.burnout),
        // The host's backup has no drift, so the last one reported goes on.
        driftLevel: sample.driftLevel ?? predicted?.driftLevel ?? 0,
        driftBoost: sample.driftBoost ?? predicted?.driftBoost ?? false,
      };

      if (hostNow !== undefined) {
        const lead = Math.max(0, (hostNow - sample.time) / 1000);
        advancePredicted(lead);
      }

      if (!previous) {
        clearError();
        return true;
      }

      const ds = previous.s - predicted.s;
      const dd = previous.d - predicted.d;
      if (Math.hypot(ds, dd) > jumpThreshold) {
        clearError();
      } else {
        error.s = ds;
        error.d = dd;
        error.a = wrapAngle(previous.a - predicted.a);
        error.h = previous.h - predicted.h;
      }
      return true;
    },

    step(dt) {
      if (!predicted) return null;
      if (dt > 0) {
        advancePredicted(dt);
        const keep = Math.exp(-fadeRate * dt);
        error.s = Math.abs(error.s * keep) < ERROR_EPSILON ? 0 : error.s * keep;
        error.d = Math.abs(error.d * keep) < ERROR_EPSILON ? 0 : error.d * keep;
        error.a = Math.abs(error.a * keep) < ERROR_EPSILON ? 0 : error.a * keep;
        error.h = Math.abs(error.h * keep) < ERROR_EPSILON ? 0 : error.h * keep;
      }
      return visible();
    },

    get time() { return lastSampleTime; },
    state: () => visible(),
    // The prediction itself, without the correction still fading on this screen.
    target: () => predicted && { ...predicted },

    reset() {
      lastSampleTime = null;
      sinceSample = 0;
      predicted = null;
      clearError();
    },
  };
}
