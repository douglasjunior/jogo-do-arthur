// Decisions the host makes for the whole room: characters, readiness, and the finishing order.

export const READY_SILENCE_MS = 20_000, READY_TIMEOUT_MS = 120_000;
export const FINISH_GRACE = 30; // Seconds the race goes on after the first person crosses the line.

// Devices come in room order with the characters chosen for each seat. A later device whose
// character is already taken gets the next free one.
export function resolveCharacters(devices, total) {
  const taken = new Set(), people = [];
  for (const device of devices)
    device.chars.forEach((wanted, seat) => {
      let character = wanted;
      while (taken.has(character)) character = (character + 1) % total;
      taken.add(character);
      people.push({ device: device.id, seat, character });
    });
  return people;
}

// Two people can want the same character, by entering the room with it or by picking it at the same moment.
// The one who entered the room first keeps it, and the other device moves to the next free one.
export function giveWay(own, earlier, others, total) {
  const chosen = [...own];
  chosen.forEach((wanted, seat) => {
    if (!earlier.has(wanted)) return;
    while (others.has(chosen[seat]) || chosen.some((c, i) => i !== seat && c === chosen[seat])) chosen[seat] = (chosen[seat] + 1) % total;
  });
  return chosen;
}

// The race starts when every device has built it. Only a device that went silent, or whose download never ends, is left for later.
export function createReadyGate(devices, since) {
  const ready = new Set(), heardAt = new Map(devices.map((device) => [device, since]));
  return {
    ready(device) {
      if (!devices.includes(device) || ready.has(device)) return false;
      ready.add(device);
      return true;
    },
    isReady: (device) => ready.has(device),
    missing: () => devices.filter((device) => !ready.has(device)),
    heard: (device, now) => heardAt.set(device, now),
    due: (now) => now - since >= READY_TIMEOUT_MS || devices.every((device) => ready.has(device) || now - heardAt.get(device) >= READY_SILENCE_MS),
  };
}

// Orders finishers by the race time at which they crossed the line, whatever order the news arrives in.
export function createFinishBook(humans, grace = FINISH_GRACE) {
  const times = new Map();
  const order = () => [...times].sort(([a, ta], [b, tb]) => ta - tb || a - b).map(([id]) => id);
  return {
    cross(id, time) {
      if (times.has(id)) return false;
      times.set(id, time);
      return true;
    },
    has: (id) => times.has(id),
    time: (id) => times.get(id),
    places: () => new Map(order().map((id, i) => [id, i + 1])),
    // Over when every person has finished, or a while after the first person did.
    over(now) {
      const crossed = humans.filter((id) => times.has(id));
      if (crossed.length === humans.length) return true;
      return crossed.length > 0 && now >= Math.min(...crossed.map((id) => times.get(id))) + grace;
    },
    // Finishers by time, then everyone else by how far they got.
    finalOrder(progress) {
      const rest = [...progress.keys()].filter((id) => !times.has(id)).sort((a, b) => progress.get(b) - progress.get(a) || a - b);
      return [...order(), ...rest];
    },
  };
}
