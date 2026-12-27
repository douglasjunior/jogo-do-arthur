export const ROCKET_DURATION = 6.5;
export const ROCKET_WIDTH = 2.1, ROCKET_SIZE = 1.6; // How much the rocket grows wider and longer.

// When it turns back into a kart, the rocket leaves time to get clear.
export function createRocketSystem(ctx) {
  function launch(k, time) {
    k.rocket = ROCKET_DURATION;
    k.rocketStartedAt = time;
    k.dizzy = k.stuck = k.squashed = k.recoveryTimer = k.turbo = k.giant = k.comet = 0;
    ctx.notify({ kind: 'activated', who: k.id, withPower: 'rocket', s: k.s, d: k.d, h: 1.4 });
  }

  function update(k, time) {
    if (k.rocketStartedAt == null || k.rocket > 0) return;
    delete k.rocketStartedAt;
    k.protectedUntil = time + 2;
    ctx.notify({ kind: 'ended', who: k.id, withPower: 'rocket', s: k.s, d: k.d, h: 1.4 });
  }
  return { launch, update };
}
