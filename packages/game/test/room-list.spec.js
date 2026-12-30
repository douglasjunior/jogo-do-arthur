import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { watchRooms } from '../src/net/room-list.js';
import { createFakeWebSocketClass, createFakeWindow } from './fakes.js';

describe('room list', () => {
  let instances, onRooms, onLost, stop;

  beforeEach(() => {
    rs.useFakeTimers();
    const fake = createFakeWebSocketClass();
    instances = fake.instances;
    onRooms = rs.fn();
    onLost = rs.fn();
    stop = watchRooms({ WebSocket: fake.FakeWebSocket, window: createFakeWindow('localhost'), onRooms, onLost });
  });

  afterEach(() => {
    rs.useRealTimers();
  });

  it('asks the room server for the rooms and passes each list on', () => {
    expect(instances[0].url).toBe('ws://localhost:3200/rooms');
    instances[0].triggerOpen();
    expect(instances[0].sent).toEqual([{ type: 'rooms.watch' }]);

    const rooms = [{ code: 'BCDFGH', karts: 6, players: 2 }];
    instances[0].triggerMessage({ type: 'rooms.list', rooms });
    expect(onRooms).toHaveBeenCalledExactlyOnceWith(rooms);
  });

  it('ignores what is not a list and leaves out broken rooms', () => {
    for (const message of ['{', 'null', { type: 'error' }, { type: 'rooms.list', rooms: 1 }]) instances[0].triggerMessage(message);
    expect(onRooms).not.toHaveBeenCalled();

    instances[0].triggerMessage({ type: 'rooms.list', rooms: [
      null,
      { code: '<b>', karts: 6, players: 1 },
      { code: 'BCDFGH', karts: 7, players: 1 },
      { code: 'BCDFGH', karts: 6, players: 7 },
      { code: 'BCDFGH', karts: 6, players: 0 },
      { code: 'BCDFGH', karts: 6, players: 0.5 },
      { code: 'JKLMNP', karts: 10, players: 10 },
    ] });
    expect(onRooms).toHaveBeenCalledExactlyOnceWith([{ code: 'JKLMNP', karts: 10, players: 10 }]);
  });

  it('tries again after losing the connection', () => {
    instances[0].triggerClose();
    expect(onLost).toHaveBeenCalledTimes(1);
    rs.advanceTimersByTime(3000);
    expect(instances).toHaveLength(2);
  });

  it('stops for good when told to', () => {
    stop();
    expect(instances[0].closed).toBe(true);
    instances[0].triggerClose();
    instances[0].triggerMessage({ type: 'rooms.list', rooms: [] });
    rs.advanceTimersByTime(10_000);
    expect(onRooms).not.toHaveBeenCalled();
    expect(onLost).not.toHaveBeenCalled();
    expect(instances).toHaveLength(1);
  });

  it('stops while waiting to try again', () => {
    instances[0].triggerClose();
    stop();
    rs.advanceTimersByTime(10_000);
    expect(instances).toHaveLength(1);
  });
});
