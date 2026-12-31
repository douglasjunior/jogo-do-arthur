export const ROOM_COUNTDOWN_MS = 15_000;

export function readySeconds(deadline, now) {
  return deadline === null ? null : Math.max(0, Math.min(ROOM_COUNTDOWN_MS / 1000, Math.ceil((deadline - now) / 1000)));
}

export function roomReadyGate(deadline, now, hostReady, guestsReady) {
  if (!hostReady) return { deadline: null, forced: false, canChoose: false };
  if (deadline === null && !guestsReady) deadline = now + ROOM_COUNTDOWN_MS;
  const forced = readySeconds(deadline, now) === 0;
  return { deadline, forced, canChoose: guestsReady || forced };
}
