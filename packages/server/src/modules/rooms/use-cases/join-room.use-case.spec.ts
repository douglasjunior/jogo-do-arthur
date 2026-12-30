import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';

import { HostElectionService } from '../services/host-election.service.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakePublishedGame } from '../testing/fake-published-game.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { JoinRoomUseCase } from './join-room.use-case.js';


describe('JoinRoomUseCase', () => {
  let registry: RoomRegistryService;
  let publishedGame: FakePublishedGame;
  let useCase: JoinRoomUseCase;

  beforeEach(() => {
    registry = new RoomRegistryService(new HostElectionService(), new FakeRoomStore());
    publishedGame = new FakePublishedGame();
    useCase = new JoinRoomUseCase(registry, new IceServersService(), publishedGame);
  });

  afterEach(() => {
    registry.onModuleDestroy();
  });

  it('should join a room case-insensitively, raise room version on a newer client, and broadcast state to all devices', async () => {
    const creatorSocket = new FakeRoomSocket('198.51.100.1');
    const { room } = registry.createRoom(2, 6, true, 2, creatorSocket);
    const guestSocket = new FakeRoomSocket('198.51.100.2');

    expect(await useCase.execute(guestSocket, { type: 'room.join', version: 3, code: room.code.toLowerCase(), seats: 2 })).toBe(true);
    expect(room.version).toBe(3);
    expect(guestSocket.sent[0]).toMatchObject({ type: 'room.joined', code: room.code });
    expect(guestSocket.sent[1]).toMatchObject({
      type: 'room.state',
      version: 3,
      devices: [
        { seats: 2, online: true, version: 2 },
        { seats: 2, online: true, version: 3 },
      ],
    });
    expect(creatorSocket.sent.at(-1)).toEqual(guestSocket.sent[1]);
  });

  it('should refuse a version above the published one without changing the room, and accept once the site publishes it', async () => {
    publishedGame.current = 2;
    const creatorSocket = new FakeRoomSocket('198.51.100.1');
    const { room } = registry.createRoom(2, 6, true, 1, creatorSocket);

    const attacker = new FakeRoomSocket('198.51.100.2');
    expect(await useCase.execute(attacker, { type: 'room.join', version: 999999, code: room.code, seats: 1 })).toBe(false);
    expect(publishedGame.refreshCalls).toBe(1);
    expect(attacker.sent).toEqual([{ type: 'error', code: 'version-mismatch' }]);
    expect(room.version).toBe(2);
    expect(room.devices).toHaveLength(1);

    publishedGame.onRefresh = () => 3;
    const upgraded = new FakeRoomSocket('198.51.100.3');
    expect(await useCase.execute(upgraded, { type: 'room.join', version: 3, code: room.code, seats: 1 })).toBe(true);
    expect(room.version).toBe(3);
    expect(room.devices).toHaveLength(2);
  });

  it('should abort join without modifying the room if the socket closes while refreshing the published version', async () => {
    publishedGame.current = 2;
    const { room } = registry.createRoom(2, 6, true, 1, new FakeRoomSocket());
    const guest = new FakeRoomSocket();
    publishedGame.onRefresh = async () => {
      guest.emitClose();
      return 3;
    };

    expect(await useCase.execute(guest, { type: 'room.join', version: 3, code: room.code, seats: 1 })).toBe(false);
    expect(room.version).toBe(2);
    expect(room.devices).toHaveLength(1);
    expect(guest.sent).toEqual([]);
  });

  it('should still allow joining rooms from an address that already created five open rooms', async () => {
    const address = '198.51.100.40';
    let targetCode = '';
    for (let i = 0; i < 5; i += 1) {
      targetCode = registry.createRoom(1, 6, true, 1, new FakeRoomSocket(address)).room.code;
    }
    expect(registry.hasMaxRooms(address)).toBe(true);

    const guest = new FakeRoomSocket(address);
    expect(await useCase.execute(guest, { type: 'room.join', version: 1, code: targetCode, seats: 1 })).toBe(true);
  });

  it('should reject older versions and full rooms', async () => {
    const { room } = registry.createRoom(2, 6, true, 2, new FakeRoomSocket());
    for (let i = 0; i < 3; i += 1) registry.addDevice(room, 2, 1, new FakeRoomSocket());

    const wrongVersion = new FakeRoomSocket();
    expect(await useCase.execute(wrongVersion, { type: 'room.join', version: 1, code: room.code, seats: 1 })).toBe(false);
    expect(wrongVersion.sent).toEqual([{ type: 'error', code: 'version-mismatch' }]);

    const tooManySeats = new FakeRoomSocket();
    expect(await useCase.execute(tooManySeats, { type: 'room.join', version: 2, code: room.code, seats: 2 })).toBe(false);
    expect(tooManySeats.sent).toEqual([{ type: 'error', code: 'room-full' }]);

    const lastSeat = new FakeRoomSocket();
    expect(await useCase.execute(lastSeat, { type: 'room.join', version: 2, code: room.code, seats: 1 })).toBe(true);
    expect(lastSeat.sent[1]).toMatchObject({ type: 'room.state', karts: 6 });
    const extra = new FakeRoomSocket();
    expect(await useCase.execute(extra, { type: 'room.join', version: 2, code: room.code, seats: 1 })).toBe(false);
    expect(extra.sent).toEqual([{ type: 'error', code: 'room-full' }]);
  });

  it('should rate limit an address after 10 failed joins even for valid codes', async () => {
    const { room } = registry.createRoom(1, 6, true, 1, new FakeRoomSocket('198.51.100.1'));
    const attacker = '198.51.100.99';

    for (let i = 0; i < 10; i += 1) {
      const sock = new FakeRoomSocket(attacker);
      expect(await useCase.execute(sock, { type: 'room.join', version: 1, code: 'ZZZZZZ', seats: 1 })).toBe(false);
      expect(sock.sent).toEqual([{ type: 'error', code: 'room-not-found' }]);
    }

    const blocked = new FakeRoomSocket(attacker);
    expect(await useCase.execute(blocked, { type: 'room.join', version: 1, code: room.code, seats: 1 })).toBe(false);
    expect(blocked.sent).toEqual([{ type: 'error', code: 'too-many-attempts' }]);
  });
});
