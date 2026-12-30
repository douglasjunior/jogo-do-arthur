import { Logger } from '@nestjs/common';
import type { TestingModule } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { createTestingModule } from '../../../../test/testing-module.js';
import type { ServerMessage } from '../models/room-message.model.js';
import { IHandshakeReporterPort } from '../ports/handshake-reporter.port.js';
import { IPublishedGamePort } from '../ports/published-game.port.js';
import { IRoomStorePort } from '../ports/room-store.port.js';
import { IRoomTransportPort } from '../ports/room-transport.port.js';
import { HostElectionService } from '../services/host-election.service.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomListService } from '../services/room-list.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';
import { FakeHandshakeReporter } from '../testing/fake-handshake-reporter.js';
import { FakePublishedGame } from '../testing/fake-published-game.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomTransport } from '../testing/fake-room-transport.js';
import { CreateRoomUseCase } from '../use-cases/create-room.use-case.js';
import { DisconnectDeviceUseCase } from '../use-cases/disconnect-device.use-case.js';
import { HandoverHostUseCase } from '../use-cases/handover-host.use-case.js';
import { JoinRoomUseCase } from '../use-cases/join-room.use-case.js';
import { LeaveRoomUseCase } from '../use-cases/leave-room.use-case.js';
import { RejoinRoomUseCase } from '../use-cases/rejoin-room.use-case.js';
import { RelaySignalUseCase } from '../use-cases/relay-signal.use-case.js';
import { ReportHostMissingUseCase } from '../use-cases/report-host-missing.use-case.js';
import { ReportPeersUseCase } from '../use-cases/report-peers.use-case.js';
import { ReportRaceSyncUseCase } from '../use-cases/report-race-sync.use-case.js';
import { RequestTurnUseCase } from '../use-cases/request-turn.use-case.js';
import { WatchRoomsUseCase } from '../use-cases/watch-rooms.use-case.js';

import { RoomConnectionHandler } from './room-connection.handler.js';


describe('RoomConnectionHandler', () => {
  let moduleRef: TestingModule;
  let transport: FakeRoomTransport;
  let publishedGame: FakePublishedGame;

  const settle = () => Promise.resolve();

  beforeEach(async () => {
    rs.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    transport = new FakeRoomTransport();
    publishedGame = new FakePublishedGame();
    moduleRef = await createTestingModule({
      providers: [
        { provide: IRoomTransportPort, useValue: transport },
        { provide: IRoomStorePort, useValue: new FakeRoomStore() },
        { provide: IHandshakeReporterPort, useValue: new FakeHandshakeReporter() },
        { provide: IPublishedGamePort, useValue: publishedGame },
        IceServersService,
        HostElectionService,
        RoomRegistryService,
        RoomListService,
        CreateRoomUseCase,
        JoinRoomUseCase,
        RejoinRoomUseCase,
        LeaveRoomUseCase,
        DisconnectDeviceUseCase,
        RelaySignalUseCase,
        ReportPeersUseCase,
        ReportRaceSyncUseCase,
        ReportHostMissingUseCase,
        HandoverHostUseCase,
        RequestTurnUseCase,
        WatchRoomsUseCase,
        RoomConnectionHandler,
      ],
    }).compile();
    await moduleRef.init();
  });

  afterEach(async () => {
    await moduleRef.close();
    rs.useRealTimers();
    rs.restoreAllMocks();
  });

  it('should close a silent socket with 1008 after 10 seconds', () => {
    rs.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const socket = transport.connect();
    rs.advanceTimersByTime(10_000);
    expect(socket.closed).toEqual({ code: 1008, reason: 'no join' });
  });

  it('should clear pending join timers on module destroy', async () => {
    rs.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const socket = transport.connect();
    await moduleRef.close();
    rs.advanceTimersByTime(10_000);
    expect(socket.closed).toBeUndefined();
  });

  it('should close with 1008 on invalid messages, room messages before join, or joining twice, and ignore further messages', async () => {
    const registry = moduleRef.get(RoomRegistryService);

    const s1 = transport.connect();
    s1.receive('not valid');
    s1.receive({ type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 });
    expect(s1.closed).toEqual({ code: 1008, reason: 'invalid message' });
    expect(s1.sent).toEqual([]);
    expect(registry.roomCount()).toBe(0);

    const s2 = transport.connect();
    s2.receive({ type: 'room.leave' });
    s2.receive({ type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 });
    expect(s2.closed).toEqual({ code: 1008, reason: 'not in room' });
    expect(registry.roomCount()).toBe(0);

    const s3 = transport.connect();
    s3.receive({ type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 });
    await settle();
    s3.receive({ type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 });
    expect(s3.closed).toEqual({ code: 1008, reason: 'already in use' });
  });

  it('should dispatch every room message type and handle disconnect and rejoin', async () => {
    const s1 = transport.connect();
    s1.receive({ type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 });
    await settle();
    const joined1 = s1.sent[0] as Extract<ServerMessage, { type: 'room.joined' }>;

    const s2 = transport.connect();
    s2.receive({ type: 'room.join', version: 1, code: joined1.code, seats: 1 });
    await settle();
    const joined2 = s2.sent[0] as Extract<ServerMessage, { type: 'room.joined' }>;

    s1.receive({ type: 'signal.send', to: joined2.deviceId, page: 1, signal: { kind: 'offer', sdp: 'v=0' } });
    expect(s2.sent.at(-1)).toEqual({ type: 'signal.received', from: joined1.deviceId, signal: { kind: 'offer', sdp: 'v=0' } });

    s2.receive({ type: 'peers.report', peers: [{ deviceId: joined1.deviceId, pingMs: 15, relayed: false }] });
    s2.receive({ type: 'race.sync', synced: true });
    s2.receive({ type: 'race.sync', synced: false });
    s2.receive({ type: 'turn.request' });
    expect(s2.sent.at(-1)).toEqual({ type: 'error', code: 'turn-unavailable' });

    s1.receive({ type: 'host.handover', epoch: 1 });
    expect(s2.sent.at(-1)).toMatchObject({ type: 'room.state', hostId: joined2.deviceId, epoch: 2 });

    s1.receive({ type: 'host.missing', epoch: 2 });
    expect(s1.sent.at(-1)).toMatchObject({ type: 'room.state', hostId: joined1.deviceId, epoch: 3 });

    s2.emitClose();
    expect(s1.sent.at(-1)).toMatchObject({
      type: 'room.state',
      devices: [{ id: joined1.deviceId, online: true }, { id: joined2.deviceId, online: false }],
    });

    const s2Rejoin = transport.connect();
    s2Rejoin.receive({
      type: 'room.rejoin',
      version: 1,
      code: joined1.code,
      deviceId: joined2.deviceId,
      token: joined2.token,
      reloaded: false,
    });
    await settle();
    expect(s2Rejoin.sent[0]).toMatchObject({ type: 'room.joined', deviceId: joined2.deviceId });

    s2Rejoin.receive({ type: 'room.leave' });
    expect(s2Rejoin.closed).toEqual({ code: 1000, reason: 'left' });
    s2Rejoin.receive({ type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 });
    s2Rejoin.emitClose();
    expect(s1.sent.at(-1)).toMatchObject({
      type: 'room.state',
      devices: [{ id: joined1.deviceId, online: true }],
    });
  });

  it('should hold the seat of a page that closes so a reload can take it back', async () => {
    const host = transport.connect();
    host.receive({ type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 });
    await settle();
    const { code } = host.sent[0] as Extract<ServerMessage, { type: 'room.joined' }>;
    const guest = transport.connect();
    guest.receive({ type: 'room.join', version: 1, code, seats: 1 });
    await settle();
    const { deviceId, token } = guest.sent[0] as Extract<ServerMessage, { type: 'room.joined' }>;

    guest.receive({ type: 'page.closing' });
    guest.emitClose();
    expect(guest.closed).toEqual({ code: 1000, reason: 'page closed' });
    expect(host.sent.at(-1)).toMatchObject({ devices: [{ online: true }, { id: deviceId, online: false }] });

    transport.connect().receive({ type: 'room.rejoin', version: 1, code, deviceId, token, reloaded: true });
    await settle();
    expect(host.sent.at(-1)).toMatchObject({ devices: [{ page: 1 }, { id: deviceId, online: true, page: 2 }] });
  });

  it('should send the open rooms to a watcher for as long as it stays, and take no room message from it', () => {
    rs.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const watcher = transport.connect();
    watcher.receive({ type: 'rooms.watch' });
    expect(watcher.sent).toEqual([{ type: 'rooms.list', rooms: [] }]);
    rs.advanceTimersByTime(10_000);
    expect(watcher.closed).toBeUndefined();

    watcher.receive({ type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 });
    expect(watcher.closed).toEqual({ code: 1008, reason: 'already in use' });
    expect(moduleRef.get(RoomRegistryService).roomCount()).toBe(0);
  });

  it('should handle close, pre-join messages, double joins, and failed retries while waiting for a version refresh', async () => {
    const registry = moduleRef.get(RoomRegistryService);
    publishedGame.current = 53;

    // 1. Socket closes while refresh is in flight.
    let resolveFirst!: (v: number) => void;
    publishedGame.onRefresh = () => new Promise<number>((resolve) => {
      resolveFirst = resolve;
    });
    const closing = transport.connect();
    closing.receive({ type: 'room.create', karts: 6, isPublic: true, version: 54, seats: 1 });
    closing.emitClose();
    resolveFirst(54);
    await rs.waitFor(() => expect(publishedGame.current).toBe(54));
    expect(registry.roomCount()).toBe(0);
    expect(closing.sent).toEqual([]);

    // 2. Socket sends a room message while refresh is in flight -> rejected with not in room.
    publishedGame.current = 53;
    let resolveSecond!: (v: number) => void;
    publishedGame.onRefresh = () => new Promise<number>((resolve) => {
      resolveSecond = resolve;
    });
    const earlyMsg = transport.connect();
    earlyMsg.receive({ type: 'room.create', karts: 6, isPublic: true, version: 54, seats: 1 });
    earlyMsg.receive({ type: 'room.leave' });
    expect(earlyMsg.closed).toEqual({ code: 1008, reason: 'not in room' });
    resolveSecond(54);
    await rs.waitFor(() => expect(publishedGame.current).toBe(54));
    expect(registry.roomCount()).toBe(0);

    // 3. Socket sends a second join/create while refresh is in flight -> rejected with already in use.
    publishedGame.current = 53;
    let resolveThird!: (v: number) => void;
    publishedGame.onRefresh = () => new Promise<number>((resolve) => {
      resolveThird = resolve;
    });
    const doubleJoin = transport.connect();
    doubleJoin.receive({ type: 'room.create', karts: 6, isPublic: true, version: 54, seats: 1 });
    doubleJoin.receive({ type: 'room.create', karts: 6, isPublic: true, version: 54, seats: 1 });
    expect(doubleJoin.closed).toEqual({ code: 1008, reason: 'already in use' });
    resolveThird(54);
    await rs.waitFor(() => expect(publishedGame.current).toBe(54));
    expect(registry.roomCount()).toBe(0);

    // 4. Failed version check returns socket to 'new' so a valid message succeeds next.
    publishedGame.current = 53;
    publishedGame.onRefresh = () => 53;
    const retrying = transport.connect();
    retrying.receive({ type: 'room.create', karts: 6, isPublic: true, version: 54, seats: 1 });
    await rs.waitFor(() => expect(retrying.sent).toEqual([{ type: 'error', code: 'version-mismatch' }]));
    retrying.receive({ type: 'room.create', karts: 6, isPublic: true, version: 53, seats: 1 });
    await rs.waitFor(() => expect(retrying.sent[1]).toMatchObject({ type: 'room.joined' }));
    expect(registry.roomCount()).toBe(1);
  });

  it('should free the seat of a device that is closed for a message out of place', async () => {
    const host = transport.connect();
    host.receive({ type: 'room.create', karts: 6, isPublic: true, version: 1, seats: 1 });
    await settle();
    const { code } = host.sent[0] as Extract<ServerMessage, { type: 'room.joined' }>;
    const guest = transport.connect();
    guest.receive({ type: 'room.join', version: 1, code, seats: 1 });
    await settle();

    guest.receive({ type: 'nonsense' });
    guest.emitClose();
    expect(host.sent.at(-1)).toMatchObject({ devices: [{ online: true }, { online: false }] });
  });
});
