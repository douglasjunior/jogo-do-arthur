import { Logger } from '@nestjs/common';
import type { TestingModule } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';

import { createTestingModule } from '../../../../test/testing-module.js';
import { IRoomStorePort } from '../ports/room-store.port.js';
import { IRoomsReporterPort } from '../ports/rooms-reporter.port.js';
import { FakePublishedGame } from '../testing/fake-published-game.js';
import { FakeRoomStore } from '../testing/fake-room-store.js';
import { FakeRoomSocket } from '../testing/fake-room-transport.js';
import { CreateRoomUseCase } from '../use-cases/create-room.use-case.js';
import { DisconnectDeviceUseCase } from '../use-cases/disconnect-device.use-case.js';
import { JoinRoomUseCase } from '../use-cases/join-room.use-case.js';
import { LeaveRoomUseCase } from '../use-cases/leave-room.use-case.js';
import { RejoinRoomUseCase } from '../use-cases/rejoin-room.use-case.js';

import { HostElectionService } from './host-election.service.js';
import { IceServersService } from './ice-servers.service.js';
import { RoomRegistryService } from './room-registry.service.js';
import { RoomsReportingService } from './rooms-reporting.service.js';


class FakeRoomsReporter implements IRoomsReporterPort {
  enabled = true;
  readonly counts: number[] = [];
  answer = (): Promise<void> => Promise.resolve();

  hold(): () => void {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.answer = () => pending;
    return release;
  }

  async report(active: number): Promise<void> {
    this.counts.push(active);
    await this.answer();
  }
}

describe('RoomsReportingService', () => {
  let moduleRef: TestingModule;
  let registry: RoomRegistryService;
  let reporter: FakeRoomsReporter;
  let create: CreateRoomUseCase;
  let join: JoinRoomUseCase;
  let rejoin: RejoinRoomUseCase;
  let disconnect: DisconnectDeviceUseCase;
  let leave: LeaveRoomUseCase;

  beforeEach(async () => {
    rs.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    reporter = new FakeRoomsReporter();
    moduleRef = await createTestingModule({
      providers: [
        { provide: IRoomsReporterPort, useValue: reporter },
        { provide: IRoomStorePort, useValue: new FakeRoomStore() },
        RoomRegistryService,
        RoomsReportingService,
        HostElectionService,
      ],
    }).compile();
    registry = moduleRef.get(RoomRegistryService);
    const hostElection = moduleRef.get(HostElectionService);
    const ice = new IceServersService();
    const published = new FakePublishedGame();
    create = new CreateRoomUseCase(registry, ice, published);
    join = new JoinRoomUseCase(registry, ice, published);
    rejoin = new RejoinRoomUseCase(registry, ice, published);
    disconnect = new DisconnectDeviceUseCase(registry, hostElection);
    leave = new LeaveRoomUseCase(registry);
  });

  afterEach(async () => {
    await moduleRef.close();
    rs.restoreAllMocks();
    rs.useRealTimers();
  });

  async function openRoom(isPublic = true) {
    const socket = new FakeRoomSocket();
    await create.execute(socket, { type: 'room.create', version: 1, karts: 6, seats: 1, isPublic });
    const joined = socket.sent[0];
    if (joined?.type !== 'room.joined') {
      throw new Error('Expected a room to open');
    }
    return { socket, code: joined.code, deviceId: joined.deviceId, token: joined.token };
  }

  it('should report zero at startup and each minute even without a change', async () => {
    await moduleRef.init();
    expect(reporter.counts).toEqual([0]);

    await rs.advanceTimersByTimeAsync(59_999);
    expect(reporter.counts).toEqual([0]);
    await rs.advanceTimersByTimeAsync(60_001);
    expect(reporter.counts).toEqual([0, 0, 0]);
  });

  it('should count public and private rooms with a connected device across the room lifecycle', async () => {
    await moduleRef.init();
    const publicRoom = await openRoom();
    await rs.advanceTimersByTimeAsync(5_000);
    const privateRoom = await openRoom(false);
    await rs.advanceTimersByTimeAsync(5_000);
    expect(registry.activeRoomCount()).toBe(2);
    expect(registry.openRooms().map(room => room.code)).toEqual([publicRoom.code]);

    disconnect.execute(publicRoom.socket, true);
    await rs.advanceTimersByTimeAsync(5_000);
    expect(registry.activeRoomCount()).toBe(1);
    expect(registry.openRooms()).toEqual([]);

    const returning = new FakeRoomSocket();
    await rejoin.execute(returning, {
      type: 'room.rejoin', code: publicRoom.code, deviceId: publicRoom.deviceId, token: publicRoom.token,
      version: 1, reloaded: false,
    });
    await rs.advanceTimersByTimeAsync(5_000);
    disconnect.execute(returning, true);
    await rs.advanceTimersByTimeAsync(5_000);

    const guest = new FakeRoomSocket();
    await join.execute(guest, { type: 'room.join', code: publicRoom.code, version: 1, seats: 1 });
    await rs.advanceTimersByTimeAsync(5_000);

    const listener = rs.fn();
    const unsubscribe = registry.onRoomsChange(listener);
    await rs.advanceTimersByTimeAsync(20_000);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(registry.room(publicRoom.code)?.devices).toHaveLength(1);
    unsubscribe();
    expect(reporter.counts).toEqual([0, 1, 2, 1, 2, 1, 2]);

    leave.execute(guest);
    leave.execute(privateRoom.socket);
    await rs.advanceTimersByTimeAsync(5_000);
    expect(reporter.counts).toEqual([0, 1, 2, 1, 2, 1, 2, 1, 0]);
  });

  it('should coalesce churn into the latest changed count with five seconds between sends', async () => {
    await moduleRef.init();
    const first = await openRoom();
    const second = await openRoom(false);
    leave.execute(first.socket);
    await rs.advanceTimersByTimeAsync(4_999);
    expect(reporter.counts).toEqual([0]);

    await rs.advanceTimersByTimeAsync(1);
    expect(reporter.counts).toEqual([0, 1]);
    const third = await openRoom();
    leave.execute(third.socket);
    await rs.advanceTimersByTimeAsync(5_000);
    expect(reporter.counts).toEqual([0, 1]);

    leave.execute(second.socket);
    expect(reporter.counts).toEqual([0, 1, 0]);
  });

  it('should send the minute reading after the spacing limit when a change was just sent', async () => {
    await moduleRef.init();
    await rs.advanceTimersByTimeAsync(59_000);
    await openRoom();
    await rs.advanceTimersByTimeAsync(4_999);
    expect(reporter.counts).toEqual([0, 1]);

    await rs.advanceTimersByTimeAsync(1);
    expect(reporter.counts).toEqual([0, 1, 1]);
  });

  it('should finish a slow request before sending the current count', async () => {
    const release = reporter.hold();
    await moduleRef.init();
    const first = await openRoom();
    await openRoom(false);
    await rs.advanceTimersByTimeAsync(60_000);
    leave.execute(first.socket);
    expect(reporter.counts).toEqual([0]);

    release();
    await rs.advanceTimersByTimeAsync(0);
    expect(reporter.counts).toEqual([0, 1]);
  });

  it('should wait for the next minute after failure and warn once per outage', async () => {
    const warn = rs.spyOn(Logger.prototype, 'warn');
    reporter.answer = () => Promise.reject(new Error('dashboard down'));
    await moduleRef.init();
    await rs.advanceTimersByTimeAsync(59_999);
    expect(reporter.counts).toEqual([0]);
    await rs.advanceTimersByTimeAsync(60_001);
    expect(reporter.counts).toEqual([0, 0, 0]);
    expect(warn).toHaveBeenCalledTimes(1);

    reporter.answer = () => Promise.resolve();
    await rs.advanceTimersByTimeAsync(60_000);
    expect(reporter.counts).toEqual([0, 0, 0, 0]);
    expect(warn).toHaveBeenCalledTimes(1);

    reporter.answer = () => Promise.reject(new Error('dashboard down again'));
    await rs.advanceTimersByTimeAsync(60_000);
    expect(warn.mock.calls).toEqual([['dashboard down'], ['dashboard down again']]);
  });

  it('should start no timer when disabled', async () => {
    reporter.enabled = false;
    const interval = rs.spyOn(globalThis, 'setInterval');
    const timeout = rs.spyOn(globalThis, 'setTimeout');
    await moduleRef.init();
    await openRoom();

    expect(interval).not.toHaveBeenCalled();
    expect(timeout).not.toHaveBeenCalled();
    expect(reporter.counts).toEqual([]);
  });

  it('should clear the heartbeat and delayed send on shutdown', async () => {
    const clearHeartbeat = rs.spyOn(globalThis, 'clearInterval');
    const clearSend = rs.spyOn(globalThis, 'clearTimeout');
    await moduleRef.init();
    await openRoom();
    const service = moduleRef.get(RoomsReportingService);
    service.onModuleDestroy();
    expect(clearHeartbeat).toHaveBeenCalledWith(expect.anything());
    expect(clearSend).toHaveBeenCalledWith(expect.anything());

    await openRoom();
    await rs.advanceTimersByTimeAsync(60_000);
    expect(reporter.counts).toEqual([0]);
  });

  it('should send nothing after an in-flight request ends during shutdown', async () => {
    const release = reporter.hold();
    await moduleRef.init();
    await openRoom();
    moduleRef.get(RoomsReportingService).onModuleDestroy();

    release();
    await rs.advanceTimersByTimeAsync(60_000);
    expect(reporter.counts).toEqual([0]);
  });
});
