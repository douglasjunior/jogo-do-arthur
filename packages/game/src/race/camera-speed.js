const PORTRAIT = 78, LANDSCAPE = 68, WIDE = 63, NARROW_FROM = 2.2, NARROW_UNTIL = 2.9;
const STILL = -6, FAST = 4, DRIFT = 6, TURBO = 12, ROCKET = 20;
const BACK = 7.6, PULL_BACK = 1.6, HEIGHT = 4.3, DROP = 0.7, TURBO_DROP = 0.3;
const FOLLOW_RATE = 5, BOOST_RATE = 24;
const KICK_TIME = 0.35, KICK_FOV = 3, KICK_BACK = 0.55, DRIFT_KICK = 0.5;

const fraction = (x) => Math.max(0, Math.min(1, x));
const halfTangent = (degrees) => Math.tan(degrees * Math.PI / 360);

export function baseFov(aspect) {
  if (aspect < 1) return PORTRAIT;
  const t = fraction((aspect - NARROW_FROM) / (NARROW_UNTIL - NARROW_FROM));
  return LANDSCAPE + (WIDE - LANDSCAPE) * t * t * (3 - 2 * t);
}

export const boostFov = (rocket, turbo, drift) => rocket ? ROCKET : turbo ? TURBO : drift ? DRIFT : 0;

export function newChase(aspect) {
  return { lens: baseFov(aspect) + STILL, speed: 0, zoom: 0, rocket: 0, drop: 0, boost: 0, age: KICK_TIME, strength: 0 };
}

export function followSpeed(view, aspect, speed, boost, dt, reduced = false, arrived = false) {
  const f = fraction(speed), follow = 1 - Math.exp(-FOLLOW_RATE * dt);
  const open = 1 - Math.exp(-BOOST_RATE * dt);
  const offset = arrived ? 0 : STILL + (FAST - STILL) * f * f;
  view.lens += (baseFov(aspect) + offset - view.lens) * follow;
  view.speed += (f - view.speed) * follow;
  view.zoom += ((boost === ROCKET ? 0 : boost) - view.zoom) * open;
  view.rocket += ((boost === ROCKET ? ROCKET : 0) - view.rocket) * follow;
  view.drop += ((boost === TURBO ? TURBO_DROP : 0) - view.drop) * open;

  // A weaker boost uncovered by a stronger one is already running.
  if (boost > view.boost && boost !== ROCKET) {
    view.age = 0;
    view.strength = boost === DRIFT ? DRIFT_KICK : 1;
  }
  view.boost = boost;
  view.age = reduced || arrived || boost === ROCKET ? KICK_TIME : Math.min(KICK_TIME, view.age + dt);
  const t = view.age / KICK_TIME;
  const kick = view.strength * 6.75 * t * (1 - t) ** 2; // Peaks at a third of the pulse.
  // Keep the projected width steady through the opening and closing of the lens.
  const ratio = halfTangent(view.lens) / halfTangent(view.lens + view.zoom);
  view.back = (BACK + PULL_BACK * view.speed) * ratio + KICK_BACK * kick;
  view.height = HEIGHT - DROP * view.speed - view.drop;
  view.fov = view.lens + view.zoom + view.rocket + KICK_FOV * kick;
}
