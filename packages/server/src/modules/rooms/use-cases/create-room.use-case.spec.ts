import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { HostElectionService } from '../services/host-election.service.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakePublishedGame } from '../testing/fake-published-game.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { CreateRoomUseCase } from './create-room.use-case.js';


describe('CreateRoomUseCase', () => {
  let registry: RoomRegistryService;
  let useCase: CreateRoomUseCase;
  let publishedGame: FakePublishedGame;

  beforeEach(() => {
    registry = new RoomRegistryService(new HostElectionService(), new FakeRoomStore());
    publishedGame = new FakePublishedGame();
    useCase = new CreateRoomUseCase(registry, new IceServersService(), publishedGame);
  });

  afterEach(() => {
    registry.onModuleDestroy();
    rs.restoreAllMocks();
  });

  it('should create a room and send room.joined followed by room.state', async () => {
    const socket = new FakeRoomSocket();
    expect(await useCase.execute(socket, { type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 2 })).toBe(true);

    expect(socket.sent).toHaveLength(2);
    expect(socket.sent[0]).toMatchObject({ type: 'room.joined', iceServers: [{ urls: expect.any(Array) }] });
    expect(socket.sent[1]).toMatchObject({
      type: 'room.state',
      isPublic: true,
      version: 1,
      epoch: 1,
      devices: [{ seats: 2, online: true }],
    });
  });

  it('should refuse a game older than the published one without re-reading the site', async () => {
    publishedGame.current = 53;
    const socket = new FakeRoomSocket();

    expect(await useCase.execute(socket, { type: 'room.create', karts: 6, isPublic: true, version: 52, seats: 1 })).toBe(false);
    expect(socket.sent).toEqual([{ type: 'error', code: 'version-mismatch' }]);
    expect(publishedGame.refreshCalls).toBe(0);
  });

  it('should accept the current published version without refreshing, and refresh when a higher version arrives', async () => {
    publishedGame.current = 53;
    expect(await useCase.execute(new FakeRoomSocket(), { type: 'room.create', karts: 6, isPublic: true, version: 53, seats: 1 })).toBe(true);
    expect(publishedGame.refreshCalls).toBe(0);

    // Still above the site's version after refresh: refused.
    const bogus = new FakeRoomSocket();
    expect(await useCase.execute(bogus, { type: 'room.create', karts: 6, isPublic: true, version: 999999, seats: 1 })).toBe(false);
    expect(publishedGame.refreshCalls).toBe(1);
    expect(bogus.sent).toEqual([{ type: 'error', code: 'version-mismatch' }]);

    // Site just published version 54: refresh sees it and accepts.
    publishedGame.onRefresh = () => 54;
    const updated = new FakeRoomSocket();
    expect(await useCase.execute(updated, { type: 'room.create', karts: 6, isPublic: true, version: 54, seats: 1 })).toBe(true);
    expect(publishedGame.refreshCalls).toBe(2);
    expect(updated.sent[0]).toMatchObject({ type: 'room.joined' });
  });

  it('should abort creation without changing state when the socket closes while checking the published version', async () => {
    publishedGame.current = 53;
    const socket = new FakeRoomSocket();
    publishedGame.onRefresh = async () => {
      socket.emitClose();
      return 54;
    };

    expect(await useCase.execute(socket, { type: 'room.create', karts: 6, isPublic: true, version: 54, seats: 1 })).toBe(false);
    expect(registry.roomCount()).toBe(0);
    expect(socket.sent).toEqual([]);
  });

  it('should return server-full when the server has no place for another room', async () => {
    rs.spyOn(registry, 'isServerFull').mockReturnValue(true);
    const socket = new FakeRoomSocket();

    expect(await useCase.execute(socket, { type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 })).toBe(false);
    expect(socket.sent).toEqual([{ type: 'error', code: 'server-full' }]);
  });

  it('should refuse the sixth open room from the same address with too-many-rooms without disconnecting, and free a slot when one closes', async () => {
    const address = '198.51.100.7';
    const created: { code: string; deviceId: string }[] = [];
    for (let i = 0; i < 5; i += 1) {
      const sock = new FakeRoomSocket(address);
      expect(await useCase.execute(sock, { type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 })).toBe(true);
      const joined = sock.sent[0] as { code: string; deviceId: string };
      created.push({ code: joined.code, deviceId: joined.deviceId });
    }

    const sixth = new FakeRoomSocket(address);
    expect(await useCase.execute(sixth, { type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 })).toBe(false);
    expect(sixth.sent).toEqual([{ type: 'error', code: 'too-many-rooms' }]);
    expect(sixth.closed).toBeUndefined();

    // Another address is unaffected.
    expect(await useCase.execute(new FakeRoomSocket('198.51.100.8'), { type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 })).toBe(true);

    // Closing one of the five rooms frees its place.
    const firstRoom = registry.room(created[0]!.code)!;
    registry.removeDevice(firstRoom, created[0]!.deviceId);
    expect(await useCase.execute(sixth, { type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 })).toBe(true);
  });

  it('should return too-many-attempts when creation rate limit is exceeded', async () => {
    for (let i = 0; i < 10; i += 1) {
      const sock = new FakeRoomSocket('198.51.100.1');
      expect(await useCase.execute(sock, { type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 })).toBe(true);
      const joined = sock.sent[0] as { code: string; deviceId: string };
      registry.removeDevice(registry.room(joined.code)!, joined.deviceId);
    }
    const eleventh = new FakeRoomSocket('198.51.100.1');
    expect(await useCase.execute(eleventh, { type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 })).toBe(false);
    expect(eleventh.sent).toEqual([{ type: 'error', code: 'too-many-attempts' }]);
  });
});
