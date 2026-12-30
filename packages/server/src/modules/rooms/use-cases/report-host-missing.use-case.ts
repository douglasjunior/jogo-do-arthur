import { Injectable } from '@nestjs/common';

import type { ClientMessage } from '../models/room-message.model.js';
import type { IRoomSocket } from '../ports/room-transport.port.js';
import { HostElectionService } from '../services/host-election.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';


type HostMissingMessage = Extract<ClientMessage, { type: 'host.missing' }>;

@Injectable()
export class ReportHostMissingUseCase {
  constructor(
    private readonly registry: RoomRegistryService,
    private readonly hostElection: HostElectionService,
  ) {}

  execute(socket: IRoomSocket, message: HostMissingMessage): void {
    const membership = this.registry.membership(socket);
    if (!membership) {
      return;
    }
    const room = this.registry.room(membership.code);
    if (!room || message.epoch !== room.epoch || membership.deviceId === room.hostId) {
      return;
    }
    room.hostMissingReports.set(membership.deviceId, Date.now());
    if (!this.hostElection.shouldReplaceHostOnMissing(room)) {
      return;
    }
    const nextHost = this.hostElection.selectNextHost(room);
    if (!nextHost) {
      return;
    }
    this.registry.appointHost(room, nextHost.id);
    this.registry.broadcastState(room);
  }
}
