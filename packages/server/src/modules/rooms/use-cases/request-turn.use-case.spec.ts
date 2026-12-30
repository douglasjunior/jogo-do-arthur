import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { HostElectionService } from '../services/host-election.service.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { RequestTurnUseCase } from './request-turn.use-case.js';


describe('RequestTurnUseCase', () => {
  let registry: RoomRegistryService;

  beforeEach(() => {
    registry = new RoomRegistryService(new HostElectionService(), new FakeRoomStore());
  });

  afterEach(() => {
    registry.onModuleDestroy();
    rs.unstubAllEnvs();
  });

  it('should return turn-unavailable when alone in the room or TURN is not configured', () => {
    const useCase = new RequestTurnUseCase(registry, new IceServersService());
    const s1 = new FakeRoomSocket();
    const { room } = registry.createRoom(1, 6, true, 1, s1);

    useCase.execute(new FakeRoomSocket());
    useCase.execute(s1);
    expect(s1.sent).toEqual([{ type: 'error', code: 'turn-unavailable' }]);

    registry.addDevice(room, 1, 1, new FakeRoomSocket());
    useCase.execute(s1);
    expect(s1.sent.at(-1)).toEqual({ type: 'error', code: 'turn-unavailable' });
  });

  it('should issue TURN credentials when configured and another online device is in the room', () => {
    rs.stubEnv('TURN_URLS', 'turn:relay.example:3478');
    rs.stubEnv('TURN_SECRET', 'secret');
    const useCase = new RequestTurnUseCase(registry, new IceServersService());
    const s1 = new FakeRoomSocket();
    const { room, device } = registry.createRoom(1, 6, true, 1, s1);
    registry.addDevice(room, 1, 1, new FakeRoomSocket());

    useCase.execute(s1);
    expect(s1.sent).toEqual([
      {
        type: 'turn.credentials',
        iceServers: [
          { urls: expect.any(Array) },
          {
            urls: ['turn:relay.example:3478'],
            username: expect.stringMatching(new RegExp(`^\\d+:${device.id}$`)),
            credential: expect.any(String),
          },
        ],
      },
    ]);
  });
});
