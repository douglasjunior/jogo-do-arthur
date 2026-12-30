import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';

import { HostElectionService } from '../services/host-election.service.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';

import { JoinRoomUseCase } from './join-room.use-case.js';


describe('JoinRoomUseCase', () => {
  let registry: RoomRegistryService;
  let useCase: JoinRoomUseCase;

  beforeEach(() => {
    registry = new RoomRegistryService(new HostElectionService(), new FakeRoomStore());
    useCase = new JoinRoomUseCase(registry, new IceServersService());
  });

  afterEach(() => {
    registry.onModuleDestroy();
  });

  it('should join a room case-insensitively, raise room version on a newer client, and broadcast state to all devices', () => {
    const creatorSocket = new FakeRoomSocket('198.51.100.1');
    const { room } = registry.createRoom(2, 6, true, 2, creatorSocket);
    const guestSocket = new FakeRoomSocket('198.51.100.2');

    expect(useCase.execute(guestSocket, { type: 'room.join', version: 3, code: room.code.toLowerCase(), seats: 2 })).toBe(true);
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

  it('should reject older versions and full rooms', () => {
    const { room } = registry.createRoom(2, 6, true, 2, new FakeRoomSocket());
    for (let i = 0; i < 3; i += 1) registry.addDevice(room, 2, 1, new FakeRoomSocket());

    const wrongVersion = new FakeRoomSocket();
    expect(useCase.execute(wrongVersion, { type: 'room.join', version: 1, code: room.code, seats: 1 })).toBe(false);
    expect(wrongVersion.sent).toEqual([{ type: 'error', code: 'version-mismatch' }]);

    const tooManySeats = new FakeRoomSocket();
    expect(useCase.execute(tooManySeats, { type: 'room.join', version: 2, code: room.code, seats: 2 })).toBe(false);
    expect(tooManySeats.sent).toEqual([{ type: 'error', code: 'room-full' }]);

    const lastSeat = new FakeRoomSocket();
    expect(useCase.execute(lastSeat, { type: 'room.join', version: 2, code: room.code, seats: 1 })).toBe(true);
    expect(lastSeat.sent[1]).toMatchObject({ type: 'room.state', karts: 6 });
    const extra = new FakeRoomSocket();
    expect(useCase.execute(extra, { type: 'room.join', version: 2, code: room.code, seats: 1 })).toBe(false);
    expect(extra.sent).toEqual([{ type: 'error', code: 'room-full' }]);
  });

  it('should rate limit an address after 10 failed joins even for valid codes', () => {
    const { room } = registry.createRoom(1, 6, true, 1, new FakeRoomSocket('198.51.100.1'));
    const attacker = '198.51.100.99';

    for (let i = 0; i < 10; i += 1) {
      const sock = new FakeRoomSocket(attacker);
      expect(useCase.execute(sock, { type: 'room.join', version: 1, code: 'ZZZZZZ', seats: 1 })).toBe(false);
      expect(sock.sent).toEqual([{ type: 'error', code: 'room-not-found' }]);
    }

    const blocked = new FakeRoomSocket(attacker);
    expect(useCase.execute(blocked, { type: 'room.join', version: 1, code: room.code, seats: 1 })).toBe(false);
    expect(blocked.sent).toEqual([{ type: 'error', code: 'too-many-attempts' }]);
  });
});
