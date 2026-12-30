import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { HostElectionService } from '../services/host-election.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { DisconnectDeviceUseCase } from './disconnect-device.use-case.js';


describe('DisconnectDeviceUseCase', () => {
  let registry: RoomRegistryService;
  let useCase: DisconnectDeviceUseCase;

  beforeEach(() => {
    const election = new HostElectionService();
    registry = new RoomRegistryService(election, new FakeRoomStore());
    useCase = new DisconnectDeviceUseCase(registry, election);
  });

  afterEach(() => {
    registry.onModuleDestroy();
    rs.useRealTimers();
  });

  it('should hold seats for two minutes as offline and remove the device when the grace period ends', () => {
    rs.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const s1 = new FakeRoomSocket();
    const s2 = new FakeRoomSocket();
    const { room, device: d1 } = registry.createRoom(1, 6, true, 2, s1);
    const { device: d2 } = registry.addDevice(room, 1, 1, s2);

    useCase.execute(s1);
    expect(room.hostId).toBe(d1.id);
    expect(s2.sent.at(-1)).toMatchObject({
      type: 'room.state',
      hostId: d1.id,
      devices: [{ id: d1.id, online: false }, { id: d2.id, online: true }],
    });

    rs.advanceTimersByTime(120_000);
    expect(room.hostId).toBe(d2.id);
    expect(room.ownerId).toBe(d2.id);
    expect(room.epoch).toBe(2);
    expect(s2.sent.at(-1)).toMatchObject({
      type: 'room.state',
      hostId: d2.id,
      devices: [{ id: d2.id, online: true }],
    });
  });

  it('should hold the seats of a closed page for only thirty seconds', () => {
    rs.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { room } = registry.createRoom(1, 6, true, 1, new FakeRoomSocket());
    const guest = new FakeRoomSocket();
    registry.addDevice(room, 1, 1, guest);

    useCase.execute(guest, true);
    rs.advanceTimersByTime(29_999);
    expect(room.devices).toHaveLength(2);
    rs.advanceTimersByTime(1);
    expect(room.devices).toHaveLength(1);
  });

  it('should appoint a new host immediately if the host socket closes after a host.missing report', () => {
    rs.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const s1 = new FakeRoomSocket();
    const s2 = new FakeRoomSocket();
    const s3 = new FakeRoomSocket();
    const { room } = registry.createRoom(1, 6, true, 1, s1);
    const { device: d2 } = registry.addDevice(room, 1, 1, s2);
    registry.addDevice(room, 1, 1, s3);
    room.hostMissingReports.set(d2.id, Date.now());

    useCase.execute(s1);
    expect(room.hostId).toBe(d2.id);
    expect(room.epoch).toBe(2);
  });

  it('should ignore sockets that are not attached to a live device', () => {
    useCase.execute(new FakeRoomSocket());
    const orphan = new FakeRoomSocket();
    registry.attachSocket(orphan, 'ZZZZZZ', 'missing');
    useCase.execute(orphan);
  });
});
