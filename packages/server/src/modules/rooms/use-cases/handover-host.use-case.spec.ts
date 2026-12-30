import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';

import { HostElectionService } from '../services/host-election.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { HandoverHostUseCase } from './handover-host.use-case.js';


describe('HandoverHostUseCase', () => {
  let registry: RoomRegistryService;
  let useCase: HandoverHostUseCase;

  beforeEach(() => {
    const election = new HostElectionService();
    registry = new RoomRegistryService(election, new FakeRoomStore());
    useCase = new HandoverHostUseCase(registry, election);
  });

  afterEach(() => {
    registry.onModuleDestroy();
  });

  it('should hand over host role to the best online candidate and broadcast new epoch', () => {
    const s1 = new FakeRoomSocket();
    const s2 = new FakeRoomSocket();
    const { room } = registry.createRoom(1, 6, true, 1, s1);
    const { device: d2 } = registry.addDevice(room, 1, 1, s2);

    useCase.execute(s1, { type: 'host.handover', epoch: 1 });
    expect(room.hostId).toBe(d2.id);
    expect(room.epoch).toBe(2);
    expect(s1.sent.at(-1)).toMatchObject({ type: 'room.state', hostId: d2.id, epoch: 2 });
  });

  it('should ignore handover when unattached, wrong epoch, non-host, or no candidate exists', () => {
    const s1 = new FakeRoomSocket();
    const { room, device: d1 } = registry.createRoom(1, 6, true, 1, s1);

    useCase.execute(new FakeRoomSocket(), { type: 'host.handover', epoch: 1 });
    useCase.execute(s1, { type: 'host.handover', epoch: 2 });
    useCase.execute(s1, { type: 'host.handover', epoch: 1 });
    expect(room.hostId).toBe(d1.id);

    const s2 = new FakeRoomSocket();
    registry.addDevice(room, 1, 1, s2);
    useCase.execute(s2, { type: 'host.handover', epoch: 1 });
    expect(room.hostId).toBe(d1.id);
  });
});
