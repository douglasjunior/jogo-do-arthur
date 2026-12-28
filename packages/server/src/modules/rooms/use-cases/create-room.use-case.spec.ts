import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { HostElectionService } from '../services/host-election.service.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { CreateRoomUseCase } from './create-room.use-case.js';


describe('CreateRoomUseCase', () => {
  let registry: RoomRegistryService;
  let useCase: CreateRoomUseCase;

  beforeEach(() => {
    registry = new RoomRegistryService(new HostElectionService(), new FakeRoomStore());
    useCase = new CreateRoomUseCase(registry, new IceServersService());
  });

  afterEach(() => {
    registry.onModuleDestroy();
    rs.restoreAllMocks();
  });

  it('should create a room and send room.joined followed by room.state', () => {
    const socket = new FakeRoomSocket();
    expect(useCase.execute(socket, { type: 'room.create', karts: 6, version: 1, seats: 2 })).toBe(true);

    expect(socket.sent).toHaveLength(2);
    expect(socket.sent[0]).toMatchObject({ type: 'room.joined', iceServers: [{ urls: expect.any(Array) }] });
    expect(socket.sent[1]).toMatchObject({
      type: 'room.state',
      version: 1,
      epoch: 1,
      devices: [{ seats: 2, online: true }],
    });
  });

  it('should return server-full when 500 rooms are open', () => {
    rs.spyOn(registry, 'isServerFull').mockReturnValue(true);
    const socket = new FakeRoomSocket();

    expect(useCase.execute(socket, { type: 'room.create', karts: 6, version: 1, seats: 1 })).toBe(false);
    expect(socket.sent).toEqual([{ type: 'error', code: 'server-full' }]);
  });

  it('should return too-many-attempts when creation rate limit is exceeded', () => {
    for (let i = 0; i < 10; i += 1) {
      expect(useCase.execute(new FakeRoomSocket('198.51.100.1'), { type: 'room.create', karts: 6, version: 1, seats: 1 })).toBe(true);
    }
    const eleventh = new FakeRoomSocket('198.51.100.1');
    expect(useCase.execute(eleventh, { type: 'room.create', karts: 6, version: 1, seats: 1 })).toBe(false);
    expect(eleventh.sent).toEqual([{ type: 'error', code: 'too-many-attempts' }]);
  });
});
