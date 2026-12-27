import { Injectable } from '@nestjs/common';

import type { IRoomSocket } from '../ports/room-transport.port.js';
import { HostElectionService } from '../services/host-election.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';


@Injectable()
export class DisconnectDeviceUseCase {
  constructor(
    private readonly registry: RoomRegistryService,
    private readonly hostElection: HostElectionService,
  ) {}

  execute(socket: IRoomSocket, pageClosed = false): void {
    const membership = this.registry.detachSocket(socket);
    if (!membership) {
      return;
    }
    const room = this.registry.room(membership.code);
    const device = room?.devices.find(candidate => candidate.id === membership.deviceId);
    if (!room || !device) {
      return;
    }
    device.socket = null;
    this.registry.scheduleDisconnect(room, device, pageClosed);

    if (device.id === room.hostId && this.hostElection.shouldReplaceHostOnMissing(room)) {
      const nextHost = this.hostElection.selectNextHost(room);
      if (nextHost) {
        this.registry.appointHost(room, nextHost.id);
      }
    }

    this.registry.broadcastState(room);
  }
}
