import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import type { RoomSummary } from '../models/room-message.model.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';
import { WatchRoomsUseCase } from '../use-cases/watch-rooms.use-case.js';

import { HostElectionService } from './host-election.service.js';
import { RoomListService } from './room-list.service.js';
import { RoomRegistryService } from './room-registry.service.js';


describe('RoomListService', () => {
  let registry: RoomRegistryService;
  let roomList: RoomListService;
  let watchRooms: WatchRoomsUseCase;

  beforeEach(() => {
    rs.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    registry = new RoomRegistryService(new HostElectionService(), new FakeRoomStore());
    roomList = new RoomListService(registry);
    roomList.onModuleInit();
    watchRooms = new WatchRoomsUseCase(roomList);
  });

  afterEach(() => {
    roomList.onModuleDestroy();
    registry.onModuleDestroy();
    rs.useRealTimers();
  });

  function openRoom(karts: 6 | 10, seats: 1 | 2, isPublic = true) {
    const created = registry.createRoom(1, karts, isPublic, seats, new FakeRoomSocket());
    registry.broadcastState(created.room);
    return created;
  }

  function watch(): { readonly socket: FakeRoomSocket; readonly lists: () => (readonly RoomSummary[])[] } {
    const socket = new FakeRoomSocket();
    watchRooms.execute(socket);
    return {
      socket,
      lists: () => socket.sent.map(message => message.type === 'rooms.list' ? message.rooms : []),
    };
  }

  it('should send the code, the size and the players of each room right away', () => {
    const first = openRoom(6, 1).room;
    const second = openRoom(10, 2).room;
    expect(watch().lists()).toEqual([
      [
        { code: first.code, karts: 6, players: 1 },
        { code: second.code, karts: 10, players: 2 },
      ],
    ]);
  });

  it('should leave out private rooms', () => {
    const listed = openRoom(6, 1).room;
    openRoom(6, 1, false);
    expect(watch().lists()).toEqual([[{ code: listed.code, karts: 6, players: 1 }]]);
  });

  it('should send one new list for the changes of the same moment, and none when nothing it shows changed', () => {
    const watcher = watch();
    const { room } = openRoom(6, 1);
    registry.addDevice(room, 1, 2, new FakeRoomSocket());
    registry.broadcastState(room);
    expect(watcher.lists()).toEqual([[]]);

    rs.advanceTimersByTime(500);
    expect(watcher.lists()).toEqual([[], [{ code: room.code, karts: 6, players: 3 }]]);

    registry.broadcastState(room);
    rs.advanceTimersByTime(500);
    expect(watcher.lists()).toHaveLength(2);
  });

  it('should leave out rooms with nobody connected and rooms that ended', () => {
    const away = openRoom(6, 1);
    const ending = openRoom(6, 1);
    const watcher = watch();
    away.device.socket = null;
    registry.broadcastState(away.room);
    registry.removeDevice(ending.room, ending.device.id);
    rs.advanceTimersByTime(500);
    expect(watcher.lists().at(-1)).toEqual([]);
  });

  it('should stop sending to a watcher that left and when the server stops', () => {
    const gone = watch();
    const staying = watch();
    gone.socket.emitClose();
    openRoom(6, 1);
    rs.advanceTimersByTime(500);
    expect(gone.lists()).toHaveLength(1);
    expect(staying.lists()).toHaveLength(2);

    openRoom(6, 1);
    roomList.onModuleDestroy();
    rs.advanceTimersByTime(500);
    expect(staying.lists()).toHaveLength(2);
  });
});
