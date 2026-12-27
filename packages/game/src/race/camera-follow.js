// Smooths the view behind a kart. The view turns with the road at once, and only follows the kart's own turning and
// sideways motion through a spring. Zigzags cancel out in the spring, while a turn that lasts brings the view around.
// Higher follows sooner. The camera adds its own short delay on top, so low rates leave the view far behind the kart.
const TURN_RATE = 10, SIDE_RATE = 10;
const FREE_ANGLE = 0.3, CATCH_UP = 8; // Beyond FREE_ANGLE radians the view speeds up, so a U-turn never hides the road.
const STEP = 1 / 60;

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export const newView = (a, d) => ({ a, turning: 0, d, sliding: 0 });

// Critically damped: the fastest approach that never swings past the kart.
export function followView(view, a, d, dt) {
  for (let left = Math.min(dt, 0.25); left > 1e-6; left -= STEP) {
    const t = Math.min(left, STEP), gap = wrap(a - view.a);
    const rate = TURN_RATE + CATCH_UP * Math.max(0, Math.abs(gap) - FREE_ANGLE);
    view.turning += (rate * rate * gap - 2 * rate * view.turning) * t;
    view.a = wrap(view.a + view.turning * t);
    view.sliding += (SIDE_RATE * SIDE_RATE * (d - view.d) - 2 * SIDE_RATE * view.sliding) * t;
    view.d += view.sliding * t;
  }
}

// How far the kart sits to the side of the view, in meters, approaching `most` so it never leaves the screen.
export const sideOffset = (view, d, most) => most * Math.tanh((d - view.d) / most);
