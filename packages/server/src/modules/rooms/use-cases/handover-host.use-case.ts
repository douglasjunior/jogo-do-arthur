import { Injectable } from '@nestjs/common';

import type { ClientMessage } from '../models/room-message.model.js';
import type { IRoomSocket } from '../ports/room-transport.port.js';
import { HostElectionService } from '../services/host-election.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';


type HostHandoverMessage = Extract<ClientMessage, { type: 'host.handover' }>;

@Injectable()
export class HandoverHostUseCase {
  constructor(
    private readonly registry: RoomRegistryService,
    private readonly hostElection: HostElectionService,
  ) {}

  execute(socket: IRoomSocket, message: HostHandoverMessage): void {
    const membership = this.registry.membership(socket);
    if (!membership) {
      return;
    }
    const room = this.registry.room(membership.code);
    if (!room || message.epoch !== room.epoch || membership.deviceId !== room.hostId) {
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
