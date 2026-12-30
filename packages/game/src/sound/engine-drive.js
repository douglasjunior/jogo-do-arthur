// Gear shifts, RPM, accelerator load, and idle sputter shared by live and recorded engines.
export const GEARS = [14, 25, 34, 44]; // Top speed for each gear.
export const SLOW = 850, MAX_RPM = 5000, RPM_LIMIT = 5800; // Revolutions per minute.
const SHIFT_DURATION = 0.22; // Seconds without drive while the gear changes.

export function createEngineDrive() {
  let gear = 0, rpm = SLOW, foot = 0, previousSpeed = 0, shiftEndsAt = 0, before = null;

  function step({ speed, throttle, available = false }, t) {
    const dt = before === null ? 0.03 : t - before;
    if (dt < 0.015) return null;
    before = t;
    const v = Math.abs(speed);
    if (gear < GEARS.length - 1 && v > GEARS[gear] && throttle) { gear++; shiftEndsAt = t + SHIFT_DURATION; }
    while (gear > 0 && v < GEARS[gear - 1] - 2.5) gear--;

    const shifting = t < shiftEndsAt;
    // The clutch slips on launch, letting RPM climb before the kart gets moving.
    let target = Math.max(SLOW, (v / GEARS[gear]) * MAX_RPM);
    if (gear === 0 && throttle) target = Math.max(target, available ? 3300 : 1900);
    target = Math.min(target, RPM_LIMIT);
    rpm += (target - rpm) * (1 - Math.exp(-dt * (available ? 4 : 9)));
    // At top speed, the engine is under less load and quiets down.
    const lightlyLoaded = !available && gear > 1 && (v - previousSpeed) / dt < 0.8;
    previousSpeed = v;
    foot += ((throttle && !shifting ? (lightlyLoaded ? 0.55 : 1) : 0) - foot) * (1 - Math.exp(-dt * (shifting ? 16 : lightlyLoaded ? 1.2 : 6)));

    const high01 = Math.min(1, (rpm - SLOW) / (MAX_RPM - SLOW));
    const wobble = 1 + (Math.random() - 0.5) * (0.016 - 0.011 * high01); // The engine sputters more at idle.
    return { v, gear, rpm, foot, high01, wobble };
  }

  return { step, get state() { return { gear: gear + 1, rpm, foot }; } };
}
