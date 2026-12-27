// This tab's seat in the room, kept while it is there so that reloading the page brings the same device back.

const KEY = 'room-seat';

export function saveSeat(storage, seat) {
  storage.setItem(KEY, JSON.stringify(seat));
}

export function forgetSeat(storage) {
  storage.removeItem(KEY);
}

// The address decides the room. A seat in another room, or for another number of players, is of no use.
export function readSeat(storage, code, seats) {
  try {
    const seat = JSON.parse(storage.getItem(KEY));
    if (!code || seat.code !== code || seat.seats !== seats) return null;
    const { deviceId, token } = seat;
    return { code, deviceId, token };
  } catch {
    return null;
  }
}
