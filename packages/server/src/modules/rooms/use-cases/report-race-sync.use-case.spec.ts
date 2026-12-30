import { describe, expect, it } from '@rstest/core';

import { HostElectionService } from '../services/host-election.service.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakePublishedGame } from '../testing/fake-published-game.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { RejoinRoomUseCase } from './rejoin-room.use-case.js';
import { ReportRaceSyncUseCase } from './report-race-sync.use-case.js';


describe('ReportRaceSyncUseCase', () => {
  it('should prefer a synchronized racer over a better connected spectator until the page reloads', async () => {
    const election = new HostElectionService();
    const registry = new RoomRegistryService(election, new FakeRoomStore());
    const report = new ReportRaceSyncUseCase(registry);
    const host = new FakeRoomSocket();
    const guest = new FakeRoomSocket();
    const { room } = registry.createRoom(1, 6, true, 1, host);
    const { device: spectator } = registry.addDevice(room, 1, 1, new FakeRoomSocket());
    const { device, token } = registry.addDevice(room, 1, 1, guest);
    spectator.peers.set(room.hostId, { pingMs: 5, relayed: false });
    report.execute(host, true);
    expect(election.selectNextHost(room)).toBeUndefined();
    report.execute(guest, true);
    expect(election.selectNextHost(room)).toBe(device);

    const rejoin = new RejoinRoomUseCase(registry, new IceServersService(), new FakePublishedGame());
    await rejoin.execute(new FakeRoomSocket(), {
      type: 'room.rejoin', code: room.code, deviceId: device.id, token, version: 1, reloaded: true,
    });
    report.execute(guest, true);
    expect(election.selectNextHost(room)).toBeUndefined();
    report.execute(host, false);
    expect(election.selectNextHost(room)).toBe(spectator);
    registry.onModuleDestroy();
  });
});
