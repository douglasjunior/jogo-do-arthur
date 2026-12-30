import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';

import { parseClientMessage } from '../models/room-message.model.js';
import { type IRoomSocket, IRoomTransportPort } from '../ports/room-transport.port.js';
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


const FIRST_MESSAGE_TIMEOUT_MS = 10_000;
const NORMAL_CLOSURE = 1000;
const POLICY_VIOLATION = 1008;

@Injectable()
export class RoomConnectionHandler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RoomConnectionHandler.name);
  private readonly pendingTimers = new Set<ReturnType<typeof setTimeout>>();
  private unsubscribe?: () => void;

  constructor(
    @Inject(IRoomTransportPort) private readonly transport: IRoomTransportPort,
    private readonly createRoom: CreateRoomUseCase,
    private readonly joinRoom: JoinRoomUseCase,
    private readonly rejoinRoom: RejoinRoomUseCase,
    private readonly leaveRoom: LeaveRoomUseCase,
    private readonly disconnectDevice: DisconnectDeviceUseCase,
    private readonly relaySignal: RelaySignalUseCase,
    private readonly reportPeers: ReportPeersUseCase,
    private readonly reportRaceSync: ReportRaceSyncUseCase,
    private readonly reportHostMissing: ReportHostMissingUseCase,
    private readonly handoverHost: HandoverHostUseCase,
    private readonly requestTurn: RequestTurnUseCase,
    private readonly watchRooms: WatchRoomsUseCase,
  ) {}

  onModuleInit(): void {
    this.unsubscribe = this.transport.onConnection(socket => this.handleConnection(socket));
  }

  onModuleDestroy(): void {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    for (const timer of this.pendingTimers) {
      clearTimeout(timer);
    }
    this.pendingTimers.clear();
  }

  private handleConnection(socket: IRoomSocket): void {
    let state: 'new' | 'watching' | 'joined' | 'closed' = 'new';
    const timer = setTimeout(() => {
      this.pendingTimers.delete(timer);
      state = 'closed';
      this.reject(socket, 'no join');
    }, FIRST_MESSAGE_TIMEOUT_MS);
    this.pendingTimers.add(timer);
    const clearTimer = () => {
      clearTimeout(timer);
      this.pendingTimers.delete(timer);
    };

    socket.onMessage((data) => {
      if (state === 'closed') {
        return;
      }
      const parsed = parseClientMessage(data);
      if (!parsed.ok) {
        state = 'closed';
        clearTimer();
        this.reject(socket, 'invalid message');
        return;
      }
      const message = parsed.value;
      if (
        message.type === 'rooms.watch'
        || message.type === 'room.create'
        || message.type === 'room.join'
        || message.type === 'room.rejoin'
      ) {
        if (state !== 'new') {
          state = 'closed';
          this.reject(socket, 'already in use');
          return;
        }
        if (message.type === 'rooms.watch') {
          state = 'watching';
          clearTimer();
          this.watchRooms.execute(socket);
          return;
        }
        const ok = message.type === 'room.create'
          ? this.createRoom.execute(socket, message)
          : message.type === 'room.join'
            ? this.joinRoom.execute(socket, message)
            : this.rejoinRoom.execute(socket, message);
        if (ok) {
          state = 'joined';
          clearTimer();
        }
        return;
      }
      if (state !== 'joined') {
        state = 'closed';
        clearTimer();
        this.reject(socket, 'not in room');
        return;
      }
      switch (message.type) {
        case 'room.leave':
          state = 'closed';
          this.leaveRoom.execute(socket);
          socket.close(NORMAL_CLOSURE, 'left');
          return;
        case 'page.closing':
          state = 'closed';
          this.disconnectDevice.execute(socket, true);
          socket.close(NORMAL_CLOSURE, 'page closed');
          return;
        case 'signal.send':
          this.relaySignal.execute(socket, message);
          return;
        case 'peers.report':
          this.reportPeers.execute(socket, message);
          return;
        case 'race.sync':
          this.reportRaceSync.execute(socket, message.synced);
          return;
        case 'host.missing':
          this.reportHostMissing.execute(socket, message);
          return;
        case 'host.handover':
          this.handoverHost.execute(socket, message);
          return;
        case 'turn.request':
          this.requestTurn.execute(socket);
          return;
      }
    });

    socket.onClose(() => {
      clearTimer();
      state = 'closed';
      this.disconnectDevice.execute(socket);
    });
  }

  private reject(socket: IRoomSocket, reason: string): void {
    this.logger.warn(`room_message_rejected: socket=${socket.id} reason=${reason}`);
    socket.close(POLICY_VIOLATION, reason);
  }
}
