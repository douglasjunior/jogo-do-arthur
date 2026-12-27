import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { HostElectionService } from '../services/host-election.service.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { RejoinRoomUseCase } from './rejoin-room.use-case.js';


describe('RejoinRoomUseCase', () => {
  let registry: RoomRegistryService;
  let useCase: RejoinRoomUseCase;

  beforeEach(() => {
    registry = new RoomRegistryService(new HostElectionService());
    useCase = new RejoinRoomUseCase(registry, new IceServersService());
  });

  afterEach(() => {
    registry.onModuleDestroy();
    rs.useRealTimers();
  });

  it('should rejoin an offline device, cancel its disconnect timer, and broadcast online state', () => {
    rs.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const oldSocket = new FakeRoomSocket();
    const { room, device } = registry.createRoom(1, 1, oldSocket);
    device.socket = null;
    const expired = rs.fn();
    device.disconnectTimer = setTimeout(() => {
      expired();
    }, 120_000);

    const newSocket = new FakeRoomSocket();
    expect(useCase.execute(newSocket, {
      type: 'room.rejoin',
      version: 1,
      code: room.code.toLowerCase(),
      deviceId: device.id,
      token: device.token,
      reloaded: false,
    })).toBe(true);

    rs.advanceTimersByTime(120_000);
    expect(expired).not.toHaveBeenCalled();
    expect(newSocket.sent[0]).toMatchObject({ type: 'room.joined', code: room.code, deviceId: device.id, token: device.token });
    expect(newSocket.sent[1]).toMatchObject({ type: 'room.state', devices: [{ id: device.id, online: true }] });
  });

  it('should give a reloaded host a new page and epoch, and a reloaded guest only a new page', () => {
    const { room, device: host } = registry.createRoom(1, 1, new FakeRoomSocket());
    const guest = registry.addDevice(room, 1, new FakeRoomSocket());
    guest.peers.set(host.id, { pingMs: 10, relayed: false });

    for (const device of [guest, host]) {
      const { id: deviceId, token } = device;
      expect(useCase.execute(new FakeRoomSocket(), {
        type: 'room.rejoin', version: 1, code: room.code, deviceId, token, reloaded: true,
      })).toBe(true);
      expect(device.page).toBe(2);
      expect(room.epoch).toBe(device === guest ? 1 : 2);
      expect(room.hostId).toBe(host.id);
    }
    expect(guest.peers.size).toBe(0);
  });

  it('should replace an older live socket of the same device', () => {
    const oldSocket = new FakeRoomSocket();
    const { room, device } = registry.createRoom(1, 1, oldSocket);
    const newSocket = new FakeRoomSocket();

    expect(useCase.execute(newSocket, {
      type: 'room.rejoin',
      version: 1,
      code: room.code,
      deviceId: device.id,
      token: device.token,
      reloaded: false,
    })).toBe(true);

    expect(oldSocket.closed).toEqual({ code: 1000, reason: 'replaced' });
    expect(registry.membership(oldSocket)).toBeUndefined();
    expect(registry.membership(newSocket)).toEqual({ code: room.code, deviceId: device.id });
  });

  it('should reject missing room, version mismatch, wrong token, and rate-limited addresses', () => {
    const { room, device } = registry.createRoom(2, 1, new FakeRoomSocket());

    const missing = new FakeRoomSocket('198.51.100.5');
    expect(useCase.execute(missing, { type: 'room.rejoin', version: 2, code: 'ZZZZZZ', deviceId: device.id, token: device.token, reloaded: false })).toBe(false);
    expect(missing.sent).toEqual([{ type: 'error', code: 'room-not-found' }]);

    const wrongVersion = new FakeRoomSocket('198.51.100.5');
    expect(useCase.execute(wrongVersion, { type: 'room.rejoin', version: 1, code: room.code, deviceId: device.id, token: device.token, reloaded: false })).toBe(false);
    expect(wrongVersion.sent).toEqual([{ type: 'error', code: 'version-mismatch' }]);

    for (let i = 0; i < 9; i += 1) {
      const badToken = new FakeRoomSocket('198.51.100.5');
      expect(useCase.execute(badToken, { type: 'room.rejoin', version: 2, code: room.code, deviceId: device.id, token: 'wrong', reloaded: false })).toBe(false);
      expect(badToken.sent).toEqual([{ type: 'error', code: 'rejoin-refused' }]);
    }

    const blocked = new FakeRoomSocket('198.51.100.5');
    expect(useCase.execute(blocked, { type: 'room.rejoin', version: 2, code: room.code, deviceId: device.id, token: device.token, reloaded: false })).toBe(false);
    expect(blocked.sent).toEqual([{ type: 'error', code: 'too-many-attempts' }]);
  });
});
