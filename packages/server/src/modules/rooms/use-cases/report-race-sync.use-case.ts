import { Injectable } from '@nestjs/common';

import type { IRoomSocket } from '../ports/room-transport.port.js';
import { RoomRegistryService } from '../services/room-registry.service.js';


@Injectable()
export class ReportRaceSyncUseCase {
  constructor(private readonly registry: RoomRegistryService) {}

  execute(socket: IRoomSocket, synced: boolean): void {
    const membership = this.registry.membership(socket);
    if (!membership) {
      return;
    }
    const device = this.registry.room(membership.code)?.devices.find(candidate => candidate.id === membership.deviceId);
    if (device) {
      device.synced = synced;
    }
  }
}
