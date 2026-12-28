// Seat numbers follow the room order, including seats held for a disconnected device.
export function roomPlayers(devices) {
  let number = 0;
  return devices.flatMap(({ id, self, seats }) =>
    Array.from({ length: seats }, (_, seat) => ({ device: id, self, seat, number: ++number })));
}

export function seatsThisDevice(grid, device, seats) {
  const local = grid.filter((entry) => entry.device === device);
  return local.length === seats && local.every(({ seat }) => seat < seats);
}

// Epochs belong to the server's host election. Revisions order the screens within one host's turn.
export function acceptRoomScreen(previous, next, from, host, epoch) {
  return from === host && next.epoch === epoch && (!previous || previous.epoch !== epoch || next.revision > previous.revision);
}

export function roomScreenAction(screen, epoch, active, previous, device, seats) {
  if (!screen || screen.epoch !== epoch) return null;
  const { start, raceHost } = screen;
  if (!start || !seatsThisDevice(start.grid, device, seats)) return active ? 'menu' : null;
  if (active?.start.race === start.race && active.raceHost === raceHost) return start.grid.length === active.start.grid.length && screen.results ? 'results' : null;
  // An immediate cancel can arrive before the room's next screen update.
  if (previous?.start.race === start.race && previous.raceHost === raceHost) return null;
  return 'start';
}

export function rankingKey(players) {
  return players.map(({ number, place }) => `${number}:${place}`).join(',');
}
