import { Injectable } from '@nestjs/common';

import type { IRoomSocket } from '../ports/room-transport.port.js';
import { RoomRegistryService } from '../services/room-registry.service.js';


@Injectable()
export class LeaveRoomUseCase {
  constructor(private readonly registry: RoomRegistryService) {}

  execute(socket: IRoomSocket): void {
    const membership = this.registry.membership(socket);
    if (!membership) {
      return;
    }
    const room = this.registry.room(membership.code);
    if (!room) {
      return;
    }
    this.registry.removeDevice(room, membership.deviceId);
  }
}
