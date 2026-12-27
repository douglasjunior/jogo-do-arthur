import { Injectable } from '@nestjs/common';

import type { IRoomSocket } from '../ports/room-transport.port.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';


@Injectable()
export class RequestTurnUseCase {
  constructor(
    private readonly registry: RoomRegistryService,
    private readonly iceServers: IceServersService,
  ) {}

  execute(socket: IRoomSocket): void {
    const membership = this.registry.membership(socket);
    if (!membership) {
      return;
    }
    const room = this.registry.room(membership.code);
    if (!room || this.registry.onlineDevices(room).length < 2) {
      socket.send({ type: 'error', code: 'turn-unavailable' });
      return;
    }
    const servers = this.iceServers.forTurn(membership.deviceId);
    if (!servers) {
      socket.send({ type: 'error', code: 'turn-unavailable' });
      return;
    }
    socket.send({ type: 'turn.credentials', iceServers: servers });
  }
}
