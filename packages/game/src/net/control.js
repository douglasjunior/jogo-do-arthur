// Control numbers decide who drives a person's kart when their device goes quiet.
// The host takes the kart over and raises its number; the device adopts the higher number and the host's
// position, and the host hands the kart back when a packet arrives carrying the current number.

export const CONTROL_TIMEOUT_MS = 1000;

// The number fits in one byte and wraps, so "newer" is a serial-number comparison.
export function isNewer(a, b) {
  const difference = (a - b) & 255;
  return difference > 0 && difference < 128;
}

export function createHostControl(timeout = CONTROL_TIMEOUT_MS) {
  const karts = new Map(), heardAt = new Map();
  function take(id) {
    const k = karts.get(id);
    k.hosted = true;
    k.control = (k.control + 1) & 255;
  }
  return {
    take,
    own(id, device, control = 0) { karts.set(id, { device, control, hosted: false }); },
    owner: (id) => karts.get(id)?.device ?? null,
    control: (id) => karts.get(id)?.control ?? 0,
    hosted: (id) => karts.get(id)?.hosted ?? false,
    heard(device, now) { heardAt.set(device, now); },
    // Takes over the karts of devices silent for longer than the timeout and returns their ids.
    due(now) {
      const taken = [];
      for (const [id, k] of karts) {
        if (k.hosted || now - (heardAt.get(k.device) ?? -Infinity) <= timeout) continue;
        take(id);
        taken.push(id);
      }
      return taken;
    },
    // 'sample' feeds the kart's motion, 'return' also gives the kart back to its device, 'ignore' drops the packet.
    accept(id, device, control) {
      const k = karts.get(id);
      if (!k || k.device !== device || k.control !== control) return 'ignore';
      if (!k.hosted) return 'sample';
      k.hosted = false;
      return 'return';
    },
  };
}
