import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { FakePublishedGame } from '../testing/fake-published-game.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';
import { RejoinRoomUseCase } from '../use-cases/rejoin-room.use-case.js';

import { HostElectionService } from './host-election.service.js';
import { IceServersService } from './ice-servers.service.js';
import { RoomRegistryService } from './room-registry.service.js';


describe('RoomRegistryService', () => {
  let store: FakeRoomStore;
  let registry: RoomRegistryService;

  beforeEach(() => {
    store = new FakeRoomStore();
    registry = new RoomRegistryService(new HostElectionService(), store);
  });

  afterEach(() => {
    registry.onModuleDestroy();
    rs.useRealTimers();
  });

  it('should generate 6-letter consonant codes and look up rooms case-insensitively', () => {
    const socket = new FakeRoomSocket();
    const { room, device } = registry.createRoom(1, 6, true, 2, socket);

    expect(room.code).toMatch(/^[BCDFGHJKLMNPQRSTVWXZ]{6}$/);
    expect(registry.room(room.code.toLowerCase())).toBe(room);
    expect(registry.roomCount()).toBe(1);
    expect(registry.seatCount(room)).toBe(2);
    expect(registry.membership(socket)).toEqual({ code: room.code, deviceId: device.id });
  });

  it('should verify tokens in constant time against their stored hash', () => {
    const { device, token } = registry.createRoom(1, 6, true, 1, new FakeRoomSocket());
    expect(device.tokenHash).not.toBe(token);
    expect(registry.verifyToken(device.tokenHash, token)).toBe(true);
    expect(registry.verifyToken(device.tokenHash, 'wrong-token')).toBe(false);
    expect(registry.verifyToken('short', token)).toBe(false);
  });

  it('should keep rooms working when the store fails', () => {
    const logged = rs.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    store.save = () => {
      throw new Error('disk full');
    };
    store.remove = () => {
      throw new Error('disk full');
    };
    const socket = new FakeRoomSocket();
    const { room, device } = registry.createRoom(1, 6, true, 1, socket);

    registry.broadcastState(room);
    expect(socket.sent).toEqual([expect.objectContaining({ type: 'room.state', code: room.code })]);

    registry.removeDevice(room, device.id);
    expect(registry.roomCount()).toBe(0);
    expect(logged).toHaveBeenCalledTimes(2);
    logged.mockRestore();
  });

  it('should enforce per-address creation and failed-join sliding windows', () => {
    rs.useFakeTimers({ toFake: ['Date'] });
    rs.setSystemTime(100_000);

    for (let i = 0; i < 10; i += 1) {
      expect(registry.takeRoomCreation('1.2.3.4')).toBe(true);
    }
    expect(registry.takeRoomCreation('1.2.3.4')).toBe(false);
    rs.setSystemTime(160_001);
    expect(registry.takeRoomCreation('1.2.3.4')).toBe(true);

    expect(registry.isJoinRateLimited('5.6.7.8')).toBe(false);
    for (let i = 0; i < 10; i += 1) {
      registry.recordFailedJoin('5.6.7.8');
    }
    expect(registry.isJoinRateLimited('5.6.7.8')).toBe(true);
    rs.setSystemTime(220_002);
    expect(registry.isJoinRateLimited('5.6.7.8')).toBe(false);

    // Expired per-address entries are pruned when another address is recorded.
    const internal = registry as unknown as {
      creationsByAddress: Map<string, unknown>;
      failedJoinsByAddress: Map<string, unknown>;
    };
    registry.takeRoomCreation('9.9.9.9');
    registry.recordFailedJoin('9.9.9.9');
    rs.setSystemTime(280_003);
    registry.takeRoomCreation('10.0.0.1');
    registry.recordFailedJoin('10.0.0.1');
    expect([...internal.creationsByAddress.keys()]).toEqual(['10.0.0.1']);
    expect([...internal.failedJoinsByAddress.keys()]).toEqual(['10.0.0.1']);
  });

  it('should reassign owner and host when devices leave and delete empty rooms', () => {
    const s1 = new FakeRoomSocket();
    const s2 = new FakeRoomSocket();
    const { room, device: d1 } = registry.createRoom(1, 6, true, 1, s1);
    const { device: d2 } = registry.addDevice(room, 1, 1, s2);
    d2.peers.set(d1.id, { pingMs: 20, relayed: false });
    registry.broadcastState(room);
    expect(store.has(room.code)).toBe(true);

    registry.removeDevice(room, 'non-existent');
    registry.removeDevice(room, d1.id);

    expect(room.ownerId).toBe(d2.id);
    expect(room.hostId).toBe(d2.id);
    expect(room.epoch).toBe(2);
    expect(d2.peers.has(d1.id)).toBe(false);
    expect(s2.sent.at(-1)).toMatchObject({ type: 'room.state', hostId: d2.id, ownerId: d2.id, epoch: 2 });
    expect(store.get(room.code)?.epoch).toBe(2);

    registry.removeDevice(room, d2.id);
    expect(registry.room(room.code)).toBeUndefined();
    expect(store.has(room.code)).toBe(false);
  });

  it('should keep reserved seats after the host leaves and appoint the first returning device', async () => {
    rs.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { room } = registry.createRoom(1, 6, true, 1, new FakeRoomSocket());
    const { device: first } = registry.addDevice(room, 1, 1, new FakeRoomSocket());
    const { device, token } = registry.addDevice(room, 1, 1, new FakeRoomSocket());
    for (const away of [first, device]) {
      away.socket = null;
      registry.scheduleDisconnect(room, away);
    }
    registry.scheduleDisconnect(room, room.devices[0]!);
    registry.removeDevice(room, room.hostId);
    rs.advanceTimersByTime(119_999);
    expect(store.has(room.code)).toBe(true);
    const rejoin = new RejoinRoomUseCase(registry, new IceServersService(), new FakePublishedGame());
    expect(await rejoin.execute(new FakeRoomSocket(), {
      type: 'room.rejoin', code: room.code, deviceId: device.id, token, version: 1, reloaded: false,
    })).toBe(true);
    expect(room.hostId).toBe(device.id);
    rs.advanceTimersByTime(1);
    expect(room.devices).toEqual([device]);
  });

  it('should appoint a newcomer when all reserved devices are away', () => {
    const { room, device } = registry.createRoom(1, 6, true, 1, new FakeRoomSocket());
    device.socket = null;
    const { device: newcomer } = registry.addDevice(room, 1, 1, new FakeRoomSocket());
    expect(room.hostId).toBe(newcomer.id);
  });

  it('should clear pending disconnect timers on module destroy', () => {
    rs.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const fired = rs.fn();
    const { device } = registry.createRoom(1, 6, true, 1, new FakeRoomSocket());
    device.disconnectTimer = setTimeout(() => {
      fired();
    }, 1_000);

    registry.onModuleDestroy();
    rs.advanceTimersByTime(2_000);
    expect(fired).not.toHaveBeenCalled();
  });

  it('should report server full at 100 open rooms', () => {
    for (let i = 0; i < 100; i += 1) {
      registry.createRoom(1, 6, true, 1, new FakeRoomSocket());
    }
    expect(registry.isServerFull()).toBe(true);
  });

  it('should count open rooms per creator address, free slots when rooms close, and ignore restored rooms', () => {
    const created = Array.from({ length: 5 }, () => registry.createRoom(1, 6, true, 1, new FakeRoomSocket('198.51.100.10')));
    for (const { room } of created) {
      registry.broadcastState(room);
    }
    expect(registry.hasMaxRooms('198.51.100.10')).toBe(true);
    expect(registry.hasMaxRooms('198.51.100.11')).toBe(false);

    // Rooms loaded after a restart count for nobody because addresses are never persisted.
    const restarted = new RoomRegistryService(new HostElectionService(), store);
    try {
      restarted.onModuleInit();
      expect(restarted.roomCount()).toBe(5);
      expect(restarted.hasMaxRooms('198.51.100.10')).toBe(false);
    } finally {
      restarted.onModuleDestroy();
    }

    registry.removeDevice(created[0]!.room, created[0]!.device.id);
    expect(registry.hasMaxRooms('198.51.100.10')).toBe(false);
  });

  it('should load stored rooms on init, delete empty ones, and let a device rejoin as host with the same epoch', async () => {
    rs.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const s1 = new FakeRoomSocket();
    const { room, device, token } = registry.createRoom(3, 6, true, 2, s1);
    registry.appointHost(room, device.id);
    registry.broadcastState(room);
    store.save({
      code: 'MNPQRS',
      karts: 10,
      isPublic: true,
      version: 1,
      epoch: 1,
      hostId: 'gone',
      ownerId: 'gone',
      devices: [],
    });

    const restarted = new RoomRegistryService(new HostElectionService(), store);
    try {
      restarted.onModuleInit();
      expect(store.has('MNPQRS')).toBe(false);
      const loaded = restarted.room(room.code);
      expect(loaded).toBeDefined();
      expect(loaded?.epoch).toBe(2);
      expect(loaded?.hostId).toBe(device.id);
      expect(loaded?.devices[0]?.socket).toBeNull();

      const rejoin = new RejoinRoomUseCase(restarted, new IceServersService(), new FakePublishedGame());
      const returning = new FakeRoomSocket();
      expect(await rejoin.execute(returning, {
        type: 'room.rejoin',
        version: 3,
        code: room.code,
        deviceId: device.id,
        token,
        reloaded: false,
      })).toBe(true);

      expect(returning.sent[0]).toMatchObject({ type: 'room.joined', code: room.code, deviceId: device.id, token });
      expect(returning.sent[1]).toMatchObject({
        type: 'room.state',
        code: room.code,
        version: 3,
        epoch: 2,
        hostId: device.id,
        devices: [{ id: device.id, online: true, version: 3 }],
      });
    } finally {
      restarted.onModuleDestroy();
    }
  });

  it('should expire unloaded-then-absent devices after two minutes and replace an existing disconnect timer', () => {
    rs.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { room, device } = registry.createRoom(1, 6, true, 1, new FakeRoomSocket());
    registry.broadcastState(room);

    registry.scheduleDisconnect(room, device, false);
    registry.scheduleDisconnect(room, device, true);
    rs.advanceTimersByTime(29_999);
    expect(registry.room(room.code)).toBe(room);
    rs.advanceTimersByTime(1);
    expect(registry.room(room.code)).toBeUndefined();
    expect(store.has(room.code)).toBe(false);
  });
});
