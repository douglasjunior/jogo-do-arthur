import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';

import { HostElectionService } from '../services/host-election.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { ReportPeersUseCase } from './report-peers.use-case.js';


describe('ReportPeersUseCase', () => {
  let registry: RoomRegistryService;
  let useCase: ReportPeersUseCase;

  beforeEach(() => {
    registry = new RoomRegistryService(new HostElectionService(), new FakeRoomStore());
    useCase = new ReportPeersUseCase(registry);
  });

  afterEach(() => {
    registry.onModuleDestroy();
  });

  it('should replace the previous peer report and ignore self entries', () => {
    const s1 = new FakeRoomSocket();
    const { device } = registry.createRoom(1, 1, s1);

    useCase.execute(s1, {
      type: 'peers.report',
      peers: [
        { deviceId: device.id, pingMs: 0, relayed: false },
        { deviceId: 'peer-a', pingMs: 25, relayed: false },
      ],
    });
    expect([...device.peers.entries()]).toEqual([['peer-a', { pingMs: 25, relayed: false }]]);

    useCase.execute(s1, {
      type: 'peers.report',
      peers: [{ deviceId: 'peer-b', pingMs: 40, relayed: true }],
    });
    expect([...device.peers.entries()]).toEqual([['peer-b', { pingMs: 40, relayed: true }]]);
  });

  it('should ignore sockets without an active device', () => {
    useCase.execute(new FakeRoomSocket(), { type: 'peers.report', peers: [] });
    const orphan = new FakeRoomSocket();
    registry.attachSocket(orphan, 'ZZZZZZ', 'missing');
    useCase.execute(orphan, { type: 'peers.report', peers: [] });
  });
});
