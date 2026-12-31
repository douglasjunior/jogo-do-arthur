import { Module } from '@nestjs/common';

import { DashboardEventsClient } from './adapters/dashboard-events.client.js';
import { HttpHandshakeReporterAdapter } from './adapters/http-handshake-reporter.adapter.js';
import { HttpPublishedGameAdapter } from './adapters/http-published-game.adapter.js';
import { HttpRoomsReporterAdapter } from './adapters/http-rooms-reporter.adapter.js';
import { SqliteRoomStoreAdapter } from './adapters/sqlite-room-store.adapter.js';
import { WsRoomTransportAdapter } from './adapters/ws-room-transport.adapter.js';
import { RoomConnectionHandler } from './handlers/room-connection.handler.js';
import { IHandshakeReporterPort } from './ports/handshake-reporter.port.js';
import { IPublishedGamePort } from './ports/published-game.port.js';
import { IRoomStorePort } from './ports/room-store.port.js';
import { IRoomTransportPort } from './ports/room-transport.port.js';
import { IRoomsReporterPort } from './ports/rooms-reporter.port.js';
import { HostElectionService } from './services/host-election.service.js';
import { IceServersService } from './services/ice-servers.service.js';
import { RoomListService } from './services/room-list.service.js';
import { RoomRegistryService } from './services/room-registry.service.js';
import { RoomsReportingService } from './services/rooms-reporting.service.js';
import { CreateRoomUseCase } from './use-cases/create-room.use-case.js';
import { DisconnectDeviceUseCase } from './use-cases/disconnect-device.use-case.js';
import { HandoverHostUseCase } from './use-cases/handover-host.use-case.js';
import { JoinRoomUseCase } from './use-cases/join-room.use-case.js';
import { LeaveRoomUseCase } from './use-cases/leave-room.use-case.js';
import { RejoinRoomUseCase } from './use-cases/rejoin-room.use-case.js';
import { RelaySignalUseCase } from './use-cases/relay-signal.use-case.js';
import { ReportHostMissingUseCase } from './use-cases/report-host-missing.use-case.js';
import { ReportPeersUseCase } from './use-cases/report-peers.use-case.js';
import { ReportRaceSyncUseCase } from './use-cases/report-race-sync.use-case.js';
import { RequestTurnUseCase } from './use-cases/request-turn.use-case.js';
import { WatchRoomsUseCase } from './use-cases/watch-rooms.use-case.js';


@Module({
  providers: [
    { provide: IRoomTransportPort, useClass: WsRoomTransportAdapter },
    { provide: IRoomStorePort, useClass: SqliteRoomStoreAdapter },
    { provide: IHandshakeReporterPort, useClass: HttpHandshakeReporterAdapter },
    { provide: IRoomsReporterPort, useClass: HttpRoomsReporterAdapter },
    DashboardEventsClient,
    { provide: IPublishedGamePort, useClass: HttpPublishedGameAdapter },
    IceServersService,
    HostElectionService,
    RoomRegistryService,
    RoomListService,
    RoomsReportingService,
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
})
export class RoomsModule {}
