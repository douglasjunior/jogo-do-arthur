// Smooths the view behind a kart. The view only follows where the kart points in the world, never the road, so it stays
// still in a curve until the driver turns. Quick zigzags soften in a spring, and the view never strays far from behind.
const TURN_RATE = 12; // Higher follows sooner.
const MAX_ANGLE = 0.38; // Radians the view may stay to the side of the kart's back.
const STEP = 1 / 60;

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export const newView = (yaw) => ({ yaw, turning: 0 });

// Critically damped: the fastest approach that never swings past the kart.
export function followView(view, yaw, dt) {
  for (let left = Math.min(dt, 0.25); left > 1e-6; left -= STEP) {
    const t = Math.min(left, STEP);
    view.turning += (TURN_RATE * TURN_RATE * wrap(yaw - view.yaw) - 2 * TURN_RATE * view.turning) * t;
    view.yaw += view.turning * t;
    const gap = wrap(yaw - view.yaw);
    view.yaw = wrap(yaw - Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, gap)));
  }
}
