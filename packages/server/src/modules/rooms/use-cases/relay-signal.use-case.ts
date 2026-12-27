import { Injectable } from '@nestjs/common';

import type { ClientMessage } from '../models/room-message.model.js';
import type { IRoomSocket } from '../ports/room-transport.port.js';
import { RoomRegistryService } from '../services/room-registry.service.js';


type RelaySignalMessage = Extract<ClientMessage, { type: 'signal.send' }>;

@Injectable()
export class RelaySignalUseCase {
  constructor(private readonly registry: RoomRegistryService) {}

  execute(socket: IRoomSocket, message: RelaySignalMessage): void {
    const membership = this.registry.membership(socket);
    if (!membership) {
      return;
    }
    const room = this.registry.room(membership.code);
    const target = room?.devices.find(device => device.id === message.to);
    if (!target || target.id === membership.deviceId || !target.socket) {
      socket.send({ type: 'error', code: 'peer-unavailable' });
      return;
    }
    if (target.page !== message.page) {
      // Meant for a page that has reloaded since, whose peer connection no longer exists.
      return;
    }
    target.socket.send({
      type: 'signal.received',
      from: membership.deviceId,
      signal: message.signal,
    });
  }
}
