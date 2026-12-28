import { Injectable } from '@nestjs/common';

import type { ClientMessage } from '../models/room-message.model.js';
import type { IRoomSocket } from '../ports/room-transport.port.js';
import { IceServersService } from '../services/ice-servers.service.js';
import { RoomRegistryService } from '../services/room-registry.service.js';


type CreateRoomMessage = Extract<ClientMessage, { type: 'room.create' }>;

@Injectable()
export class CreateRoomUseCase {
  constructor(
    private readonly registry: RoomRegistryService,
    private readonly iceServers: IceServersService,
  ) {}

  execute(socket: IRoomSocket, message: CreateRoomMessage): boolean {
    if (this.registry.isServerFull()) {
      socket.send({ type: 'error', code: 'server-full' });
      return false;
    }
    if (!this.registry.takeRoomCreation(socket.address)) {
      socket.send({ type: 'error', code: 'too-many-attempts' });
      return false;
    }
    const { room, device, token } = this.registry.createRoom(message.version, message.karts, message.seats, socket);
    socket.send({
      type: 'room.joined',
      code: room.code,
      deviceId: device.id,
      token,
      iceServers: this.iceServers.stunOnly(),
    });
    this.registry.broadcastState(room);
    return true;
  }
}
