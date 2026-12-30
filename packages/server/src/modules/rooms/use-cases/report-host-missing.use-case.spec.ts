import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';

import { HostElectionService } from '../services/host-election.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { ReportHostMissingUseCase } from './report-host-missing.use-case.js';


describe('ReportHostMissingUseCase', () => {
  let registry: RoomRegistryService;
  let useCase: ReportHostMissingUseCase;

  beforeEach(() => {
    const election = new HostElectionService();
    registry = new RoomRegistryService(election, new FakeRoomStore());
    useCase = new ReportHostMissingUseCase(registry, election);
  });

  afterEach(() => {
    registry.onModuleDestroy();
  });

  it('should ignore stale epochs, host self-reports, and unattached sockets', () => {
    const s1 = new FakeRoomSocket();
    const s2 = new FakeRoomSocket();
    const { room, device: d1 } = registry.createRoom(1, 6, true, 1, s1);
    registry.addDevice(room, 1, 1, s2);

    useCase.execute(new FakeRoomSocket(), { type: 'host.missing', epoch: 1 });
    useCase.execute(s1, { type: 'host.missing', epoch: 1 });
    useCase.execute(s2, { type: 'host.missing', epoch: 99 });

    expect(room.hostId).toBe(d1.id);
    expect(room.epoch).toBe(1);
  });

  it('should keep the only synchronized device when nobody else can take over', () => {
    const { room, device } = registry.createRoom(1, 6, true, 1, new FakeRoomSocket());
    const guest = new FakeRoomSocket();
    registry.addDevice(room, 1, 1, guest);
    device.synced = true;
    useCase.execute(guest, { type: 'host.missing', epoch: 1 });
    expect(room.epoch).toBe(1);
  });

  it('should appoint a new host once more than half of other online devices report host.missing', () => {
    const s1 = new FakeRoomSocket();
    const s2 = new FakeRoomSocket();
    const s3 = new FakeRoomSocket();
    const { room, device: d1 } = registry.createRoom(1, 6, true, 1, s1);
    const { device: d2 } = registry.addDevice(room, 1, 1, s2);
    registry.addDevice(room, 1, 1, s3);

    useCase.execute(s2, { type: 'host.missing', epoch: 1 });
    expect(room.hostId).toBe(d1.id);

    useCase.execute(s3, { type: 'host.missing', epoch: 1 });
    expect(room.hostId).toBe(d2.id);
    expect(room.epoch).toBe(2);
    expect(s2.sent.at(-1)).toMatchObject({ type: 'room.state', hostId: d2.id, epoch: 2 });
  });
});
