export const TRANSFORMATION_DURATION = 8;
export const RECOVERY = 0.4;
const smooth = (t) => t * t * (3 - 2 * t);

export function giantProgress(k) {
  const remaining = k.giant ?? 0;
  return Math.min(remaining / 0.5, (k.giantStartScale ?? 0) + (TRANSFORMATION_DURATION - remaining) / 0.5, 1);
}
export const giantScale = (k) => 1 + 0.7 * smooth(giantProgress(k));
export function recoveryScale(k) {
  return k.squashed > 0 ? 0 : smooth(1 - k.recoveryTimer / RECOVERY);
}
export const CELEBRATION_DURATION = 1.6; // Seconds of celebration after hitting someone.
export const immune = (k) => k.giant > 0 || k.comet > 0 || k.rocket > 0;

export function clearHeldPower(k) {
  k.power = '';
  k.uses = k.goldenTurboUntil = 0;
}

export function clearOrbit(k) {
  k.orbit = '';
  k.orbitCount = 0;
  delete k.orbitStartedAt;
}

// Karts lose their held power and orbit if launched into the air or squashed.
function losePower(k, ctx) {
  if (!k.power && !k.orbitCount) return;
  clearHeldPower(k);
  clearOrbit(k);
  ctx.notify({ kind: 'lost', who: k.id });
}

// Launch the kart into a tumble. A trap gives one small hop, while a missile or rocket sends it farther.
export const HOP = { height: 2, laps: 1, duration: 1 }, BIG_JUMP = { height: 4, laps: 2, duration: 1.35 };
export function knockDown(k, time, jump, ctx) {
  k.tumble = 1; // Falls from 1 to 0.
  k.jump = jump;
  k.tumbleStartHeight = k.h;
  k.protectedUntil = time + jump.duration + 2;
  stopForTumble(k);
  losePower(k, ctx);
}

export function stopForTumble(k) {
  k.v = k.turbo = k.dizzy = 0;
}

export function slowForSquash(k) {
  k.turbo = 0;
  k.v = Math.min(k.v, 10);
}

export function stepTumble(k, dt) {
  k.tumble = Math.max(0, k.tumble - dt / k.jump.duration);
  const arc = Math.sin(Math.PI * k.tumble);
  k.h = k.tumbleStartHeight * k.tumble ** 2 + k.jump.height * arc ** 2;
}

export function createTransformations(ctx) {
  function squash(owner, k, vulnerable) {
    if (owner.finished || !(owner.giant > 0) || immune(k) || !vulnerable(k)) return;
    k.squashed = 2;
    k.recoveryTimer = 0;
    slowForSquash(k);
    losePower(k, ctx);
    k.squashedBy = owner.id;
    ctx.hit(owner.id, k);
  }

  function beforeMove(karts, dt, time) {
    for (const k of karts) {
      for (const kind of ['stuck', 'giant', 'comet', 'rocket', 'shield', 'recoveryTimer']) k[kind] = Math.max(0, (k[kind] ?? 0) - dt);
      if (!(k.squashed > 0)) continue;
      k.squashed = Math.max(0, k.squashed - dt);
      if (k.squashed > 1e-9) continue;
      k.squashed = 0;
      k.recoveryTimer = RECOVERY;
      k.protectedUntil = time + dt + 2;
      ctx.notify({ kind: 'ended', who: k.id, owner: k.squashedBy, withPower: 'squashed' });
    }
  }

  function update(k) {
    if (k.finished) k.giant = k.comet = k.rocket = k.squashed = k.recoveryTimer = 0;
  }

  return { squash, beforeMove, update };
}
