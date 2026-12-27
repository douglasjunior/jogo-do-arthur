export const SHIELD_DURATION = 10;

export function createShieldSystem(ctx) {
  function enable(k, time) {
    k.shield = SHIELD_DURATION;
    k.shieldStartedAt = time;
    ctx.notify({ kind: 'activated', who: k.id, withPower: 'shield' });
  }
  // Returns true if the shield absorbed the hit.
  function block(k, time) {
    if (!(k.shield > 0)) return false;
    k.shield = 0;
    k.protectedUntil = time + 1.2; // Leave time to get clear.
    ctx.notify({ kind: 'blocked', who: k.id, s: k.s, d: k.d, h: 1.6 });
    return true;
  }
  return { enable, block };
}
