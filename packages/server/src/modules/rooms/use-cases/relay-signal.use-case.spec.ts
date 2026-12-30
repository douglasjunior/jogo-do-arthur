import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';

import { HostElectionService } from '../services/host-election.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { RelaySignalUseCase } from './relay-signal.use-case.js';


describe('RelaySignalUseCase', () => {
  let registry: RoomRegistryService;
  let useCase: RelaySignalUseCase;

  beforeEach(() => {
    registry = new RoomRegistryService(new HostElectionService(), new FakeRoomStore());
    useCase = new RelaySignalUseCase(registry);
  });

  afterEach(() => {
    registry.onModuleDestroy();
  });

  it('should relay a signal to an online peer in the same room', () => {
    const s1 = new FakeRoomSocket();
    const s2 = new FakeRoomSocket();
    const { room, device: d1 } = registry.createRoom(1, 6, true, 1, s1);
    const { device: d2 } = registry.addDevice(room, 1, 1, s2);

    useCase.execute(s1, { type: 'signal.send', to: d2.id, page: 1, signal: { kind: 'offer', sdp: 'v=0' } });
    expect(s2.sent).toEqual([{ type: 'signal.received', from: d1.id, signal: { kind: 'offer', sdp: 'v=0' } }]);
  });

  it('should drop a signal meant for a page that has reloaded', () => {
    const s1 = new FakeRoomSocket();
    const s2 = new FakeRoomSocket();
    const { room } = registry.createRoom(1, 6, true, 1, s1);
    const { device: d2 } = registry.addDevice(room, 1, 1, s2);
    d2.page = 2;

    useCase.execute(s1, { type: 'signal.send', to: d2.id, page: 1, signal: { kind: 'offer', sdp: 'v=0' } });
    expect(s1.sent).toEqual([]);
    expect(s2.sent).toEqual([]);
  });

  it('should send peer-unavailable for offline, self, or cross-room targets', () => {
    const s1 = new FakeRoomSocket();
    const s2 = new FakeRoomSocket();
    const otherRoomSocket = new FakeRoomSocket();
    const { room, device: d1 } = registry.createRoom(1, 6, true, 1, s1);
    const { device: d2 } = registry.addDevice(room, 1, 1, s2);
    const { device: outsider } = registry.createRoom(1, 6, true, 1, otherRoomSocket);
    d2.socket = null;

    useCase.execute(new FakeRoomSocket(), { type: 'signal.send', to: d2.id, page: 1, signal: { kind: 'offer', sdp: 'v=0' } });
    useCase.execute(s1, { type: 'signal.send', to: d1.id, page: 1, signal: { kind: 'offer', sdp: 'v=0' } });
    useCase.execute(s1, { type: 'signal.send', to: d2.id, page: 1, signal: { kind: 'offer', sdp: 'v=0' } });
    useCase.execute(s1, { type: 'signal.send', to: outsider.id, page: 1, signal: { kind: 'offer', sdp: 'v=0' } });

    expect(s1.sent).toEqual([
      { type: 'error', code: 'peer-unavailable' },
      { type: 'error', code: 'peer-unavailable' },
      { type: 'error', code: 'peer-unavailable' },
    ]);
  });
});
