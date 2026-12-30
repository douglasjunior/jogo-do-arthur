import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';

import { HostElectionService } from '../services/host-election.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { LeaveRoomUseCase } from './leave-room.use-case.js';


describe('LeaveRoomUseCase', () => {
  let registry: RoomRegistryService;
  let useCase: LeaveRoomUseCase;

  beforeEach(() => {
    registry = new RoomRegistryService(new HostElectionService(), new FakeRoomStore());
    useCase = new LeaveRoomUseCase(registry);
  });

  afterEach(() => {
    registry.onModuleDestroy();
  });

  it('should free seats immediately and ignore sockets without an active room', () => {
    const s1 = new FakeRoomSocket();
    const s2 = new FakeRoomSocket();
    const { room } = registry.createRoom(1, 6, true, 2, s1);
    registry.addDevice(room, 1, 1, s2);

    useCase.execute(new FakeRoomSocket());
    useCase.execute(s2);
    expect(registry.seatCount(room)).toBe(2);

    const orphan = new FakeRoomSocket();
    registry.attachSocket(orphan, 'ZZZZZZ', 'missing');
    useCase.execute(orphan);
  });
});
